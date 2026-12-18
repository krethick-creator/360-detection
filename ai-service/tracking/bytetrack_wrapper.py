"""ByteTrack-compatible multi-object tracker interface for persistent IDs and velocity."""
import math
import time
from dataclasses import dataclass, field
from typing import Dict, List, Tuple


@dataclass
class TrackedEntity:
    tracking_id: str
    object_type: str
    forward_m: float
    right_m: float
    v_forward_ms: float
    v_right_ms: float
    confidence: float
    last_seen: float = field(default_factory=time.time)


class SimpleByteTrackAssociate:
    """
    Lightweight nearest-neighbor + high/low confidence two-stage association
    mirroring ByteTrack principles in metric ego coordinates.
    """

    def __init__(self, max_match_distance_m: float = 4.5, track_ttl_sec: float = 1.5):
        self.max_match_distance_m = max_match_distance_m
        self.track_ttl_sec = track_ttl_sec
        self.tracks: Dict[str, TrackedEntity] = {}
        self._next_id = 1

    def update(
        self, observations: List[Tuple[str, float, float, float]], now: float | None = None
    ) -> List[TrackedEntity]:
        now = now or time.time()
        # High-confidence pass first (>= 0.5), then low-confidence pass (ByteTrack two-stage)
        high = [o for o in observations if o[3] >= 0.5]
        low = [o for o in observations if o[3] < 0.5]

        matched_ids = set()
        for obs_list, allow_new in ((high, True), (low, False)):
            for obj_type, fwd, right, conf in obs_list:
                best_id = None
                best_dist = self.max_match_distance_m
                for tid, tr in self.tracks.items():
                    if tid in matched_ids or tr.object_type != obj_type:
                        continue
                    d = math.hypot(fwd - tr.forward_m, right - tr.right_m)
                    if d < best_dist:
                        best_dist = d
                        best_id = tid

                if best_id is not None:
                    tr = self.tracks[best_id]
                    dt = max(0.05, now - tr.last_seen)
                    tr.v_forward_ms = 0.6 * tr.v_forward_ms + 0.4 * ((fwd - tr.forward_m) / dt)
                    tr.v_right_ms = 0.6 * tr.v_right_ms + 0.4 * ((right - tr.right_m) / dt)
                    tr.forward_m = fwd
                    tr.right_m = right
                    tr.confidence = conf
                    tr.last_seen = now
                    matched_ids.add(best_id)
                elif allow_new:
                    tid = f"AI-{self._next_id:03d}"
                    self._next_id += 1
                    self.tracks[tid] = TrackedEntity(
                        tracking_id=tid,
                        object_type=obj_type,
                        forward_m=fwd,
                        right_m=right,
                        v_forward_ms=0.0,
                        v_right_ms=0.0,
                        confidence=conf,
                        last_seen=now,
                    )
                    matched_ids.add(tid)

        # Prune stale tracks
        stale = [tid for tid, tr in self.tracks.items() if now - tr.last_seen > self.track_ttl_sec]
        for tid in stale:
            del self.tracks[tid]

        return list(self.tracks.values())
