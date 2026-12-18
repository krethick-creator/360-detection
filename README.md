<<<<<<< HEAD
# ROADGUARD 360

**Predict the danger before it reaches you.**

ROADGUARD 360 is an experimental, software-first motorcycle collision prediction prototype, personalized TFT digital instrument cluster, and **Intelligent Speed Advisory (ISA)** system.

> **Safety Disclaimer:** ROADGUARD 360 is an experimental software prototype and is **not** a certified motorcycle safety device. All collision and speed advisory thresholds are experimental parameters, not validated automotive safety standards. The system is strictly advisory and never automatically controls motorcycle braking, throttle, or steering.

---

## Architecture & Monorepo Structure

```text
ROADGUARD-360/
  frontend/        # React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, Canvas, Three.js, Leaflet
  backend/         # Node.js, Express, TypeScript, Socket.IO, SQLite (node:sqlite), Zod
    src/
      motorcycleProfiles/       # Persistent motorcycle garage CRUD & switching
      motorcycleValidation/     # Zod input validation & spec provenance
      motorcycleImageStorage/   # Verified image upload storage (JPEG/PNG/WEBP magic-byte check)
      roadIntelligence/         # OSM-compatible map matching, curves, intersections, legal limits
      trafficIntelligence/      # Surround vehicle density & congestion estimation
      roadConditionAssessment/  # Combined road, traffic, collision & GNSS accuracy evaluation
      speedAdvisoryEngine/      # Mathematical Intelligent Speed Advisory (ISA) constraints engine
      speedAdvisory/            # ISA orchestration & hysteresis-stabilized warnings
      prediction/               # Phase 1 TTC, CPA, TCPA & blind-turn engines
      simulation/               # 23-scenario real-time kinematic simulator, data processing & ObjectTrackManager
      alerts/                   # Directional collision alert prioritization & hysteresis
      sensors/                  # Modular simulated adapters (5 cameras, GNSS, IMU, speed) + hardware stubs
  ai-service/      # Optional Python FastAPI microservice (OpenCV, YOLO, ByteTrack, camera calibration)
  shared/          # Shared TypeScript types, Zod schemas, catalog, offline route, thresholds
  tests/           # Vitest unit/integration tests & Playwright end-to-end tests
  docs/            # Technical architecture & mathematical notes
```

---

## Prerequisites

- **Node.js** `>= 22.0.0` (uses built-in `node:sqlite` for zero-compilation local persistence)
- **npm** `>= 10`
- **Python 3.10+** *(Optional — only needed if running the optional AI computer vision microservice)*

---

## Quick Start (Windows, macOS, Linux)

```bash
# 1. Install workspace dependencies
npm install

# 2. (Optional) Copy environment template
cp .env.example .env

# 3. Start both Node.js backend (port 4000) and React frontend (port 5173)
npm run dev
```

Open `http://localhost:5173` in your browser.

### Root Scripts

```bash
npm run build      # Build shared, backend, and frontend production bundles
npm run test       # Run Vitest unit & integration test suite
npm run test:e2e   # Run Playwright end-to-end browser verification
npm run typecheck  # Typecheck all TypeScript workspaces
```

---

## Phase 2: Intelligent Speed Advisory (ISA)

The cockpit and backend separate three distinct speed concepts:
1. **Actual Speed**: Current motorcycle speed from GNSS or simulation (`speed:actual:update`).
2. **Legal Speed Limit**: Map-matched road limit when reliable road data is available (`speed:limit:update`).
3. **Recommended Road Speed**: Mathematically constrained conservative advisory (`speed:advisory:update`) evaluated across separate constraints for legal speed limit, curve geometry, intersections, traffic density, active collision risk, and GNSS/sensor reliability.

- **Never exceeds legal limit:** `recommendedSpeedKmh <= legalSpeedLimitKmh`.
- **Safe fallback:** Returns `UNKNOWN` (`null`) when road data is unavailable, telemetry is stale, or GNSS horizontal accuracy exceeds `±15m`.

---

## Socket.IO Events

- Phase 1: `telemetry:update`, `gnss:update`, `objects:update`, `collision:update`, `alert:trigger`, `sensor:status`, `simulation:update`, `v2v:update`, `profile:update`
- Phase 2: `motorcycle:profile:update`, `speed:actual:update`, `speed:limit:update`, `speed:advisory:update`, `road:condition:update`, `traffic:condition:update`
- Phase 3: `simulation:status` (plus Zod validation on inbound socket/REST sensor messages and `startTransition` decoupled React rendering)
- Phase 4: `collision:prediction:update`, `collision:risk:update`, `collision:trajectory:update`, `collision:object:update`, `collision:prediction:reset`

---

## Phase 4: Mathematical Collision Prediction Engine

1. **Consistent SI Cartesian Frame**: `X` = Forward (m), `Y` = Left (m), `Z` = Up (m), bridging ENU coordinates `(eastM, northM)` and display `{ forwardM, rightM }` (`Y = -rightM`).
2. **Kinematics & CPA**: $\vec{r} = \vec{p}_{\text{obj}} - \vec{p}_{\text{ego}}$, $\vec{v} = \vec{v}_{\text{obj}} - \vec{v}_{\text{ego}}$, $v_{\text{closing}} = -(\vec{r}\cdot\vec{v})/\|\vec{r}\|$, $t_{\text{CPA}} = -(\vec{r}\cdot\vec{v})/(\vec{v}\cdot\vec{v})$, $d_{\text{CPA}} = \|\vec{r} + \vec{v} t_{\text{CPA}}\|$.
3. **Trajectory & Uncertainty Growth**: Short-term curved/damped-acceleration predictions carry growing $1\sigma$ positional uncertainty corridors $\sigma(t)$ over the configurable horizon (`4.5s`).
4. **Conflict Distinction**: Explicitly distinguishes `TIME_ALIGNED_CONFLICT`, `PROXIMITY_CONFLICT`, `SPATIAL_PATH_INTERSECTION` (crossing same coordinates separated in time -> `LOW` risk), `PARALLEL_MOVEMENT`, and `SAFE_PASSING`.
5. **Risk Hysteresis & Experimental Thresholds**: `CollisionRiskAssessmentService` prevents rapid flickering at threshold boundaries. All thresholds (`criticalTtcSec = 1.6s`, `highTtcSec = 2.8s`, `moderateTtcSec = 4.2s`, `cpaDangerRadiusM = 2.2m`) are experimental prototype values, **not certified automotive safety standards**.

---

## Implemented vs. Simulated vs. Future Hardware Features

| Subsystem | Current Status | Notes |
| --- | --- | --- |
| Motorcycle Registration & Profiles | **Implemented (SQLite)** | Multi-bike CRUD, switching, persistent photo uploads with signature check, no invented specs |
| Personalized Digital Cockpit | **Implemented** | Motorcycle photo/silhouette backdrop, dynamic accent colours, TFT gauges, 3 ISA speed displays, All-Side Accident Meter |
| Mathematical Collision & ISA Engines | **Implemented (SI Units)** | Cartesian XY vectors, quadratic/1D TTC, CPA/TCPA, time-aligned vs spatial path conflict, risk hysteresis, ISA multi-constraint advisory |
| 27-Scenario Simulation & Tracking | **Implemented (Simulated Sensors)** | Opt-in Simulation Lab; elapsed-time `dt` kinematics, stable `ObjectTrackManager` IDs, Start/Pause/Resume/Reset |
| 360° Environmental Monitoring | **Implemented (Canvas + 3D)** | 8-direction geometric classification, distinct non-color glyphs for 8 object classes, range 25m/50m/80m |
| 8 Simulated Sensor Adapters | **Implemented (Simulated)** | Front/Rear/Left/Right/360° cameras, GNSS, 6-axis IMU, Speed Sensor (`SIMULATED` vs `OFFLINE`) |
| Road & Traffic Intelligence | **Implemented (Offline Route + Sim/Cam)** | Map-matched offline OSM corridor; external live traffic/OSM Overpass APIs remain optional |
| Browser Geolocation GNSS | **Implemented (`GPS_SINGLE`)** | Opt-in `navigator.geolocation`; never mislabeled as RTK Fixed |
| CAN Bus / RTK-GNSS Serial / NTRIP | **Modular Hardware Adapters** | Read-only CAN stub, NMEA `$GNGGA` SerialPort adapter, RTCM adapter awaiting physical hardware |
| Python OpenCV / YOLO / ByteTrack | **Optional Microservice** | Lean-angle horizon compensation, pinhole depth estimation, overlap deduplication |
=======
# 360-detection
>>>>>>> 597a73a8b5c09d7eed57e66dae97a29c9f0a2518
