"""Real-time FastAPI AI & Computer Vision Microservice for ROADGUARD 360 (Zero sample data)."""
import json
import math
import os
import time
from pathlib import Path
from typing import Any, Dict, List, Tuple

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

try:
    import cv2
except ImportError:
    cv2 = None

from calibration.camera_calibration import (
    compensate_lean_angle,
    estimate_ground_distance_m,
    undistort_frame,
)
from detection.yolo_detector import YoloPerceptionDetector
from perception.multi_camera_fusion import deduplicate_overlapping_cameras
from tracking.bytetrack_wrapper import SimpleByteTrackAssociate

app = FastAPI(title="ROADGUARD 360 Python AI Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_PATH = os.getenv("YOLO_MODEL_PATH", "./models/yolov8n.pt")
CONF_THRESHOLD = float(os.getenv("CONFIDENCE_THRESHOLD", "0.40"))
CAMERA_CONFIG_PATH = Path(os.getenv("CAMERA_CONFIG_JSON", "./calibration/cameras.json"))

detector = YoloPerceptionDetector(model_path=MODEL_PATH, conf_threshold=CONF_THRESHOLD)
tracker = SimpleByteTrackAssociate()


def load_camera_config() -> Dict[str, Any]:
    if CAMERA_CONFIG_PATH.exists():
        return json.loads(CAMERA_CONFIG_PATH.read_text(encoding="utf-8"))
    return {"cameras": []}


def open_live_captures() -> List[Tuple[Dict[str, Any], Any]]:
    if cv2 is None:
        return []
    caps = []
    for cam in load_camera_config().get("cameras", []):
        if not cam.get("enabled"):
            continue
        src = str(cam.get("source", ""))
        cap_target: Any = int(src.replace("usb://", "")) if src.startswith("usb://") else src
        cap = cv2.VideoCapture(cap_target)
        if cap is not None and cap.isOpened():
            caps.append((cam, cap))
        elif cap is not None:
            cap.release()
    return caps


def run_live_perception_step(lean_angle_deg: float = 0.0) -> Dict[str, Any]:
    """
    Captures live frames from configured physical USB/RTSP cameras, applies
    distortion/lean compensation + YOLO + multi-camera fusion + ByteTrack.
    Returns empty objects and camera_available=False when no live camera is open.
    """
    captures = open_live_captures()
    if not captures or not detector.is_ready:
        for _, c in captures:
            c.release()
        return {"camera_available": False, "objects": []}

    raw_ego_observations: List[Tuple[str, float, float, float]] = []
    try:
        for cam, cap in captures:
            ok, frame = cap.read()
            if not ok or frame is None:
                continue
            frame = undistort_frame(frame)
            h, w = frame.shape[:2]
            yaw_rad = math.radians(float(cam.get("mounting_yaw_deg", 0.0)))
            fov_h = float(cam.get("fov_horizontal_deg", 100.0))
            cam_height = float(cam.get("mounting_height_m", 1.05))

            for det in detector.detect_frame(frame, channel=cam.get("channel", "front")):
                x1, y1, x2, y2 = det.bbox_xyxy
                cx_px = (x1 + x2) / 2.0
                _, bottom_y = compensate_lean_angle(cx_px, y2, w, h, lean_angle_deg)
                dist_m = estimate_ground_distance_m(bottom_y, h, camera_height_m=cam_height)
                horiz_angle = math.radians(((cx_px - w / 2.0) / (w / 2.0)) * (fov_h / 2.0))
                total_bearing = yaw_rad + horiz_angle
                fwd_m = dist_m * math.cos(total_bearing)
                right_m = dist_m * math.sin(total_bearing)
                raw_ego_observations.append((det.label, fwd_m, right_m, det.confidence))
    finally:
        for _, cap in captures:
            cap.release()

    fused = deduplicate_overlapping_cameras(raw_ego_observations)
    tracks = tracker.update(fused)

    now_ms = int(time.time() * 1000)
    objects: List[Dict[str, Any]] = []
    for tr in tracks:
        dist = round((tr.forward_m**2 + tr.right_m**2) ** 0.5, 2)
        bearing = (math.degrees(math.atan2(tr.right_m, tr.forward_m)) + 360.0) % 360.0
        objects.append(
            {
                "id": tr.tracking_id,
                "trackingId": tr.tracking_id,
                "type": tr.object_type,
                "sector": "FRONT",
                "relativePosition": {
                    "forwardM": round(tr.forward_m, 2),
                    "rightM": round(tr.right_m, 2),
                },
                "worldLocalPosition": {"eastM": 0.0, "northM": 0.0},
                "distanceM": dist,
                "bearingDeg": round(bearing, 1),
                "relativeVelocity": {
                    "vForwardMs": round(tr.v_forward_ms, 2),
                    "vRightMs": round(tr.v_right_ms, 2),
                    "closingSpeedMs": round(-tr.v_forward_ms, 2),
                },
                "absoluteSpeedMs": 0.0,
                "headingDeg": 0.0,
                "accelerationMs2": 0.0,
                "confidence": round(tr.confidence, 2),
                "predictedTrajectory": [],
                "riskLevel": "LOW",
                "ttcSec": None,
                "cpaDistanceM": None,
                "tcpaSec": None,
                "conflictPoint": None,
                "source": "python_ai",
                "timestamp": now_ms,
            }
        )

    return {"camera_available": True, "objects": objects}


@app.get("/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "service": "roadguard-360-ai-service",
        "model_loaded": detector.is_ready,
        "tracker": "ByteTrack-Associate",
        "timestamp": time.time(),
    }


@app.get("/config/cameras")
def camera_config() -> Dict[str, Any]:
    return load_camera_config()


@app.get("/detections/live")
def live_detections() -> Dict[str, Any]:
    return run_live_perception_step()


@app.websocket("/ws/detections")
async def detections_ws(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            payload = run_live_perception_step()
            await websocket.send_json(payload)
            await websocket.receive_text()
    except WebSocketDisconnect:
        return
