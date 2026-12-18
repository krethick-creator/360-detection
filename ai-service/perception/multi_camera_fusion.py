"""Multi-camera perception fusion & overlap deduplication across Front/Rear/Left/Right FOVs."""
import math
from typing import List, Tuple


def deduplicate_overlapping_cameras(
    ego_detections: List[Tuple[str, float, float, float]],
    merge_radius_m: float = 2.2,
) -> List[Tuple[str, float, float, float]]:
    """
    Prevent double-counting the same vehicle visible in overlapping camera fields of view
    (e.g., Front and Front-Left) by clustering detections within merge_radius_m.
    Each item is (object_type, forward_m, right_m, confidence).
    """
    merged: List[Tuple[str, float, float, float]] = []
    for obj_type, fwd, right, conf in sorted(ego_detections, key=lambda x: x[3], reverse=True):
        duplicate = False
        for m_type, m_fwd, m_right, _ in merged:
            if m_type == obj_type and math.hypot(fwd - m_fwd, right - m_right) <= merge_radius_m:
                duplicate = True
                break
        if not duplicate:
            merged.append((obj_type, fwd, right, conf))
    return merged
