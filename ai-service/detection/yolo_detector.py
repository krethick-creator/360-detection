"""YOLO + OpenCV motorcycle-aware detector with low-light/rain enhancement and clean fallback."""
from dataclasses import dataclass
from typing import List

try:
    import cv2
except ImportError:
    cv2 = None

try:
    from ultralytics import YOLO
except ImportError:
    YOLO = None


CLASS_MAP = {
    0: "PEDESTRIAN",
    1: "BICYCLE",
    2: "CAR",
    3: "MOTORCYCLE",
    5: "BUS",
    7: "TRUCK",
}


@dataclass
class RawDetection:
    label: str
    confidence: float
    bbox_xyxy: tuple[float, float, float, float]
    camera_channel: str


def preprocess_adverse_conditions(frame):
    """Apply CLAHE luminance equalization for low-light / rain glare robustness."""
    if cv2 is None or frame is None:
        return frame
    lab = cv2.cvtColor(frame, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=2.2, tileGridSize=(8, 8))
    cl = clahe.apply(l_ch)
    merged = cv2.merge((cl, a_ch, b_ch))
    return cv2.cvtColor(merged, cv2.COLOR_LAB2BGR)


class YoloPerceptionDetector:
    def __init__(self, model_path: str = "./models/yolov8n.pt", conf_threshold: float = 0.4):
        self.model_path = model_path
        self.conf_threshold = conf_threshold
        self.model = None
        if YOLO is not None:
            try:
                self.model = YOLO(model_path)
            except Exception:
                self.model = None

    @property
    def is_ready(self) -> bool:
        return self.model is not None

    def detect_frame(self, frame, channel: str = "front") -> List[RawDetection]:
        if self.model is None or frame is None:
            return []
        enhanced = preprocess_adverse_conditions(frame)
        results = self.model.predict(enhanced, conf=self.conf_threshold, verbose=False)
        detections: List[RawDetection] = []
        for res in results:
            for box in res.boxes:
                cls_id = int(box.cls[0])
                label = CLASS_MAP.get(cls_id)
                if not label:
                    continue
                x1, y1, x2, y2 = [float(v) for v in box.xyxy[0].tolist()]
                detections.append(
                    RawDetection(
                        label=label,
                        confidence=float(box.conf[0]),
                        bbox_xyxy=(x1, y1, x2, y2),
                        camera_channel=channel,
                    )
                )
        return detections
