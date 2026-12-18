# ROADGUARD 360 — Technical Architecture & Mathematical Notes

## 1. Coordinate Frames & SI Units
- **World Local Frame (ENU):** WGS84 coordinates `(latitude, longitude)` are projected into local metric East-North coordinates `(eastM, northM)` via `gnssToLocalEnu()` before any distance or velocity computations.
- **Phase 4 Local Cartesian Frame (`X`, `Y`, `Z`):** Centered on the ego motorcycle in SI units (`m`, `m/s`, `m/s²`, `s`):
  - `+X` (`xM`): longitudinal forward direction ahead of the motorcycle
  - `+Y` (`yM`): lateral direction to the rider's left (`yM = -rightM`)
  - `+Z` (`zM`): vertical up
- **Ego Display Coordinates:** `{ forwardM, rightM }` bridged cleanly via `forwardRightToCartesian()` / `cartesianToForwardRight()` and rotated from ENU via `enuToEgoCartesian()`.
- **Bearing Sectors:** Bearing `0° = Front`, `90° = Right`, `180° = Rear`, `270° = Left` mapped geometrically to 8 directional sectors via `classifySectorFromCartesian()`.

## 2. Mathematical Collision Prediction (`backend/src/prediction/collisionEngine.ts` & `collisionRiskAssessmentService.ts`)
- **Relative Motion:** $\vec{r} = \vec{p}_{\text{obj}} - \vec{p}_{\text{ego}}$, $\vec{v} = \vec{v}_{\text{obj}} - \vec{v}_{\text{ego}}$, $v_{\text{rel}} = \|\vec{v}\|$.
- **Closing Speed:** $v_{\text{closing}} = -\frac{\vec{r} \cdot \vec{v}}{\|\vec{r}\|}$ (positive only when closing). Objects moving apart ($v_{\text{closing}} \le 0$) never trigger false collision TTC alerts.
- **Closest Point of Approach (CPA & TCPA):**
  $$t_{\text{CPA}} = -\frac{\vec{r} \cdot \vec{v}}{\vec{v} \cdot \vec{v}}, \qquad d_{\text{CPA}} = \|\vec{r} + \vec{v} \cdot \operatorname{clamp}(t_{\text{CPA}}, 0, T_{\text{horizon}})\|$$
  Zero relative velocity sets $t_{\text{CPA}} = \text{null}$ and $d_{\text{CPA}} = \|\vec{r}\|$; negative $t_{\text{CPA}}$ indicates receding motion.
- **Uncertainty Growth & Curved Path Prediction:** Ego and object trajectories propagate in `0.25s` increments over `4.5s`, applying road curvature yaw drift on the ego path, damped acceleration on objects, and monotonically growing uncertainty radii $\sigma(t)$.
- **Conflict Distinction:** Separates `TIME_ALIGNED_CONFLICT`, `PROXIMITY_CONFLICT`, `SPATIAL_PATH_INTERSECTION` (crossing the same world road coordinates more than `0.65s` apart -> `LOW` risk), `PARALLEL_MOVEMENT`, and `SAFE_PASSING`.
- **Risk Hysteresis & Freshness Guards:** `CollisionRiskAssessmentService` holds elevated risk classifications across brief noisy dips (`900ms` / `3` calmer frames) to avoid UI flicker, while immediately failing safely to `UNKNOWN` when `dataAgeMs > 1500ms`, camera perception is offline, or confidence `< 0.35`.
- **Experimental Thresholds Disclaimer:** `predictionHorizonSec = 4.5s`, `cpaDangerRadiusM = 2.2m`, `cpaCautionRadiusM = 4.0m`, `criticalTtcSec = 1.6s`, `highTtcSec = 2.8s`, `moderateTtcSec = 4.2s` are experimental prototype parameters, **not validated automotive safety standards**.

## 3. Blind-Turn & Cooperative V2V Limitation
RTK-GNSS positioning alone cannot detect a vehicle occluded by terrain, buildings, or a sharp bend. Hidden-vehicle conflict warnings rely strictly on V2V beacons (`v2v:peer_beacon` or simulated peers). When V2V is offline or no peers are present, the system reports `UNCERTAIN_NO_VISIBILITY_DATA` and issues only a road-curvature caution. Two vehicles approaching the same bend in distinct lanes (`|laneOffsetDiff| >= 2.5m` and `CPA >= 2.4m`) are classified as `V2V_SEPARATE_LANE_PASS`.
