"""Camera calibration, distortion correction, motorcycle lean compensation, and ground-plane depth."""
import math
from typing import Tuple

try:
    import cv2
    import numpy as np
except ImportError:  # Allows module import without heavy CV binaries
    cv2 = None
    np = None


def undistort_frame(frame, camera_matrix=None, dist_coeffs=None):
    """Apply radial/tangential lens distortion correction if calibration matrices are provided."""
    if cv2 is None or camera_matrix is None or dist_coeffs is None:
        return frame
    return cv2.undistort(frame, camera_matrix, dist_coeffs)


def compensate_lean_angle(
    pixel_x: float,
    pixel_y: float,
    image_width: int,
    image_height: int,
    lean_angle_deg: float,
) -> Tuple[float, float]:
    """
    Rotate image coordinates by -lean_angle_deg around optical center to stabilize
    ground-plane projection while the motorcycle leans through corners.
    """
    cx = image_width / 2.0
    cy = image_height / 2.0
    rad = math.radians(-lean_angle_deg)
    dx = pixel_x - cx
    dy = pixel_y - cy
    rx = dx * math.cos(rad) - dy * math.sin(rad) + cx
    ry = dx * math.sin(rad) + dy * math.cos(rad) + cy
    return rx, ry


def estimate_ground_distance_m(
    bottom_y_px: float,
    image_height: int,
    camera_height_m: float = 1.05,
    camera_pitch_deg: float = 4.0,
    vertical_fov_deg: float = 65.0,
) -> float:
    """
    Estimate longitudinal ground distance from bottom contact point of a calibrated
    bounding box using pinhole pitch geometry rather than naive 2D box area alone.
    """
    cy = image_height / 2.0
    focal_px = (image_height / 2.0) / math.tan(math.radians(vertical_fov_deg / 2.0))
    angle_below_optical_rad = math.atan2(bottom_y_px - cy, focal_px)
    total_depression_rad = math.radians(camera_pitch_deg) + angle_below_optical_rad
    if total_depression_rad <= 0.02:
        return 80.0
    dist = camera_height_m / math.tan(total_depression_rad)
    return max(1.0, min(120.0, round(dist, 2)))
