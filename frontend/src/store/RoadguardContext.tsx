import React, { createContext, startTransition, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import {
  DEFAULT_SIMULATION_PARAMS,
  SIMULATION_SCENARIOS,
  SOCKET_EVENTS,
  collisionPredictionOutputSchema,
  telemetryFrameSchema,
  type AlertStateSnapshot,
  type CollisionAssessmentFrame,
  type CollisionPredictionOutput,
  type CollisionRiskUpdate,
  type CollisionTrajectoryUpdate,
  type GnssPosition,
  type MotorcycleProfile,
  type ObjectsSnapshot,
  type RoadConditionAssessmentSnapshot,
  type RoadIntelligenceSnapshot,
  type SensorDiagnosticsSnapshot,
  type SimulationScenarioMeta,
  type SimulationStateSnapshot,
  type SpeedActualUpdate,
  type SpeedAdvisorySnapshot,
  type SpeedLimitUpdate,
  type TelemetryFrame,
  type TrafficIntelligenceSnapshot,
  type UserSettings,
  type V2VSnapshot,
} from '@roadguard/shared';
import { api } from '../services/api';

interface RoadguardContextValue {
  socketConnected: boolean;
  reconnecting: boolean;
  activeProfile: MotorcycleProfile | null;
  profiles: MotorcycleProfile[];
  refreshProfiles: () => Promise<void>;
  telemetry: TelemetryFrame | null;
  gnss: GnssPosition | null;
  objectsSnapshot: ObjectsSnapshot | null;
  collision: CollisionAssessmentFrame | null;
  collisionRisk: CollisionRiskUpdate | null;
  collisionPredictions: CollisionPredictionOutput[];
  collisionTrajectory: CollisionTrajectoryUpdate | null;
  alerts: AlertStateSnapshot | null;
  diagnostics: SensorDiagnosticsSnapshot | null;
  simulation: SimulationStateSnapshot;
  scenarios: SimulationScenarioMeta[];
  v2v: V2VSnapshot | null;
  speedActual: SpeedActualUpdate | null;
  speedLimit: SpeedLimitUpdate | null;
  speedAdvisory: SpeedAdvisorySnapshot | null;
  roadIntelligence: RoadIntelligenceSnapshot | null;
  roadCondition: RoadConditionAssessmentSnapshot | null;
  trafficIntelligence: TrafficIntelligenceSnapshot | null;
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  demoMode: boolean;
  setDemoMode: (val: boolean) => void;
  fullscreenRiding: boolean;
  setFullscreenRiding: (val: boolean) => void;
  broadcastV2VPeer: boolean;
  setBroadcastV2VPeer: (val: boolean) => void;
  playWarningBeep: (severity: 'CRITICAL' | 'ELEVATED' | 'CAUTION') => void;
  telemetryStaleClientSide: boolean;
}

const DEFAULT_SETTINGS: UserSettings = {
  audioWarningsEnabled: true,
  hapticFeedbackEnabled: true,
  browserGeolocationEnabled: true,
  speedUnit: 'kmh',
  defaultMode: 'cockpit',
  gnssSourcePreference: 'browser_geolocation',
  showPredictedTrajectories: true,
  pythonAiEnabled: true,
  isaEnabled: true,
  isaAudioWarnings: true,
  isaOverspeedToleranceKmh: 5,
  isaShowConstraintBreakdown: true,
  updatedAt: new Date().toISOString(),
};

const DEFAULT_SIM_STATE: SimulationStateSnapshot = {
  mode: 'realtime',
  running: false,
  paused: true,
  elapsedSec: 0,
  tickCount: 0,
  params: DEFAULT_SIMULATION_PARAMS,
  routeProgressM: 0,
  routeLengthM: 0,
};

const RoadguardContext = createContext<RoadguardContextValue | null>(null);

export const RoadguardProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [socketConnected, setSocketConnected] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [profiles, setProfiles] = useState<MotorcycleProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<MotorcycleProfile | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryFrame | null>(null);
  const [gnss, setGnss] = useState<GnssPosition | null>(null);
  const [objectsSnapshot, setObjectsSnapshot] = useState<ObjectsSnapshot | null>(null);
  const [collision, setCollision] = useState<CollisionAssessmentFrame | null>(null);
  const [collisionRisk, setCollisionRisk] = useState<CollisionRiskUpdate | null>(null);
  const [collisionPredictions, setCollisionPredictions] = useState<CollisionPredictionOutput[]>([]);
  const [collisionTrajectory, setCollisionTrajectory] = useState<CollisionTrajectoryUpdate | null>(null);
  const [alerts, setAlerts] = useState<AlertStateSnapshot | null>(null);
  const [diagnostics, setDiagnostics] = useState<SensorDiagnosticsSnapshot | null>(null);
  const [simulation, setSimulation] = useState<SimulationStateSnapshot>(DEFAULT_SIM_STATE);
  const [v2v, setV2V] = useState<V2VSnapshot | null>(null);
  const [speedActual, setSpeedActual] = useState<SpeedActualUpdate | null>(null);
  const [speedLimit, setSpeedLimit] = useState<SpeedLimitUpdate | null>(null);
  const [speedAdvisory, setSpeedAdvisory] = useState<SpeedAdvisorySnapshot | null>(null);
  const [roadIntelligence, setRoadIntelligence] = useState<RoadIntelligenceSnapshot | null>(null);
  const [roadCondition, setRoadCondition] = useState<RoadConditionAssessmentSnapshot | null>(null);
  const [trafficIntelligence, setTrafficIntelligence] = useState<TrafficIntelligenceSnapshot | null>(null);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [demoMode, setDemoMode] = useState(false);
  const [fullscreenRiding, setFullscreenRiding] = useState(false);
  const [broadcastV2VPeer, setBroadcastV2VPeer] = useState(false);
  const [lastReceivedAt, setLastReceivedAt] = useState<number>(Date.now());
  const [nowTick, setNowTick] = useState<number>(Date.now());

  const socketRef = useRef<Socket | null>(null);
  const lastSeqRef = useRef<Record<string, number>>({});
  const lastAudioAtRef = useRef<number>(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const peerIdRef = useRef<string>(`rider-${Math.random().toString(36).slice(2, 7)}`);

  const refreshProfiles = async () => {
    const list = await api.listMotorcycles();
    setProfiles(list);
    const active = list.find((p) => p.isActive) ?? list[0] ?? null;
    setActiveProfile(active);
  };

  useEffect(() => {
    void refreshProfiles();
    void api.getSettings().then((s) => {
      setSettings(s);
      setDemoMode(s.defaultMode === 'demo');
    });
    void api.getSimulation().then((res) => setSimulation(res.state));
  }, []);

  // Update dynamic CSS accent color when active motorcycle changes
  useEffect(() => {
    const hex = activeProfile?.accentHex ?? '#06b6d4';
    document.documentElement.style.setProperty('--rg-accent', hex);
  }, [activeProfile?.accentHex]);

  // Client-side stale monitor
  useEffect(() => {
    const id = setInterval(() => setNowTick(Date.now()), 500);
    return () => clearInterval(id);
  }, []);

  const playWarningBeep = (severity: 'CRITICAL' | 'ELEVATED' | 'CAUTION') => {
    if (!settings.audioWarningsEnabled) return;
    const now = Date.now();
    const minInterval = severity === 'CRITICAL' ? 750 : 1800;
    if (now - lastAudioAtRef.current < minInterval) return;
    lastAudioAtRef.current = now;

    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = severity === 'CRITICAL' ? 'sawtooth' : 'triangle';
      osc.frequency.value =
        severity === 'CRITICAL' ? 880 : severity === 'ELEVATED' ? 660 : 520;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.17);
    } catch {
      // Browser autoplay policy may block until user interaction
    }
  };

  useEffect(() => {
    const socket = io('/', {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 500,
    });
    socketRef.current = socket;

    const acceptSeq = (key: string, seq?: number): boolean => {
      if (typeof seq !== 'number') return true;
      const prev = lastSeqRef.current[key] ?? -1;
      if (seq <= prev && prev - seq < 50) return false;
      lastSeqRef.current[key] = seq;
      return true;
    };

    socket.on('connect', () => {
      setSocketConnected(true);
      setReconnecting(false);
    });
    socket.on('disconnect', () => {
      setSocketConnected(false);
    });
    socket.io.on('reconnect_attempt', () => {
      setReconnecting(true);
    });

    socket.on(SOCKET_EVENTS.PROFILE_UPDATE, (profile: MotorcycleProfile | null) => {
      setActiveProfile(profile);
      void api.listMotorcycles().then(setProfiles).catch(() => undefined);
    });

    socket.on(SOCKET_EVENTS.MOTORCYCLE_PROFILE_UPDATE, (profile: MotorcycleProfile | null) => {
      setActiveProfile(profile);
    });

    socket.on(SOCKET_EVENTS.SPEED_ACTUAL_UPDATE, (upd: SpeedActualUpdate) => {
      if (!acceptSeq('speedActual', upd.sequenceId)) return;
      setSpeedActual(upd);
    });

    socket.on(SOCKET_EVENTS.SPEED_LIMIT_UPDATE, (upd: SpeedLimitUpdate) => {
      if (!acceptSeq('speedLimit', upd.sequenceId)) return;
      setSpeedLimit(upd);
    });

    socket.on(SOCKET_EVENTS.SPEED_ADVISORY_UPDATE, (adv: SpeedAdvisorySnapshot) => {
      if (!acceptSeq('speedAdvisory', adv.sequenceId)) return;
      setSpeedAdvisory(adv);
    });

    socket.on(
      SOCKET_EVENTS.ROAD_CONDITION_UPDATE,
      (payload: { road: RoadIntelligenceSnapshot; condition: RoadConditionAssessmentSnapshot }) => {
        if (payload?.road && !acceptSeq('road', payload.road.sequenceId)) return;
        setRoadIntelligence(payload.road);
        setRoadCondition(payload.condition);
      }
    );

    socket.on(SOCKET_EVENTS.TRAFFIC_CONDITION_UPDATE, (tr: TrafficIntelligenceSnapshot) => {
      if (!acceptSeq('traffic', tr.sequenceId)) return;
      setTrafficIntelligence(tr);
    });

    socket.on(SOCKET_EVENTS.TELEMETRY_UPDATE, (raw: unknown) => {
      const parsed = telemetryFrameSchema.safeParse(raw);
      if (!parsed.success) return;
      const frame = parsed.data as TelemetryFrame;
      if (!acceptSeq('telemetry', frame.sequenceId)) return;
      startTransition(() => {
        setTelemetry(frame);
        setLastReceivedAt(Date.now());
      });
    });

    socket.on(SOCKET_EVENTS.GNSS_UPDATE, (pos: GnssPosition) => {
      if (!pos || typeof pos.sequenceId !== 'number') return;
      if (!acceptSeq('gnss', pos.sequenceId)) return;
      startTransition(() => setGnss(pos));
    });

    socket.on(SOCKET_EVENTS.OBJECTS_UPDATE, (snap: ObjectsSnapshot) => {
      if (!snap || typeof snap.sequenceId !== 'number' || !Array.isArray(snap.objects)) return;
      if (!acceptSeq('objects', snap.sequenceId)) return;
      startTransition(() => setObjectsSnapshot(snap));
    });

    socket.on(SOCKET_EVENTS.COLLISION_UPDATE, (frame: CollisionAssessmentFrame) => {
      if (!frame || typeof frame.sequenceId !== 'number') return;
      if (!acceptSeq('collision', frame.sequenceId)) return;
      startTransition(() => setCollision(frame));
    });

    socket.on(
      SOCKET_EVENTS.COLLISION_PREDICTION_UPDATE,
      (payload: { sequenceId: number; predictions: unknown[] }) => {
        if (!payload || typeof payload.sequenceId !== 'number' || !Array.isArray(payload.predictions)) return;
        if (!acceptSeq('collisionPred', payload.sequenceId)) return;
        const validated = payload.predictions
          .map((item) => collisionPredictionOutputSchema.safeParse(item))
          .filter((res) => res.success)
          .map((res) => res.data as CollisionPredictionOutput);
        startTransition(() => setCollisionPredictions(validated));
      }
    );

    socket.on(SOCKET_EVENTS.COLLISION_RISK_UPDATE, (risk: CollisionRiskUpdate) => {
      if (!risk || typeof risk.sequenceId !== 'number') return;
      if (!acceptSeq('collisionRisk', risk.sequenceId)) return;
      startTransition(() => setCollisionRisk(risk));
    });

    socket.on(SOCKET_EVENTS.COLLISION_TRAJECTORY_UPDATE, (traj: CollisionTrajectoryUpdate) => {
      if (!traj || typeof traj.sequenceId !== 'number') return;
      if (!acceptSeq('collisionTraj', traj.sequenceId)) return;
      startTransition(() => setCollisionTrajectory(traj));
    });

    socket.on(SOCKET_EVENTS.COLLISION_PREDICTION_RESET, () => {
      lastSeqRef.current = {};
      startTransition(() => {
        setCollision(null);
        setCollisionRisk(null);
        setCollisionPredictions([]);
        setCollisionTrajectory(null);
      });
    });

    socket.on(SOCKET_EVENTS.ALERT_TRIGGER, (snap: AlertStateSnapshot) => {
      if (!snap || typeof snap.sequenceId !== 'number') return;
      if (!acceptSeq('alerts', snap.sequenceId)) return;
      setAlerts(snap);
    });

    socket.on(SOCKET_EVENTS.SENSOR_STATUS, (diag: SensorDiagnosticsSnapshot) => {
      if (!diag || typeof diag.sequenceId !== 'number') return;
      if (!acceptSeq('diag', diag.sequenceId)) return;
      setDiagnostics(diag);
    });

    socket.on(SOCKET_EVENTS.SIMULATION_UPDATE, (sim: SimulationStateSnapshot) => {
      if (sim && typeof sim.tickCount === 'number') {
        setSimulation(sim);
      }
    });

    socket.on(SOCKET_EVENTS.SIMULATION_STATUS, (sim: SimulationStateSnapshot) => {
      if (sim && typeof sim.tickCount === 'number') {
        setSimulation(sim);
      }
    });

    socket.on(SOCKET_EVENTS.V2V_UPDATE, (snap: V2VSnapshot) => {
      if (!acceptSeq('v2v', snap.sequenceId)) return;
      setV2V(snap);
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  // Trigger audio + browser vibration on active critical/elevated alert
  useEffect(() => {
    const primary = alerts?.primaryAlert;
    if (!primary) return;
    if (
      primary.severity === 'CRITICAL' ||
      primary.severity === 'ELEVATED'
    ) {
      playWarningBeep(primary.severity);
      if (settings.hapticFeedbackEnabled && 'vibrate' in navigator) {
        try {
          navigator.vibrate(primary.severity === 'CRITICAL' ? [140, 60, 140] : [90]);
        } catch {
          // Ignore unsupported browser vibrate contexts
        }
      }
    }
  }, [alerts?.primaryAlert?.code, alerts?.primaryAlert?.severity, settings.audioWarningsEnabled, settings.hapticFeedbackEnabled]);

  // Browser Geolocation watcher when enabled (real-time GPS position, speed, heading)
  useEffect(() => {
    if (!settings.browserGeolocationEnabled && settings.gnssSourcePreference !== 'browser_geolocation') {
      return;
    }
    if (!('geolocation' in navigator)) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        socketRef.current?.emit(SOCKET_EVENTS.BROWSER_GNSS_PUSH, {
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          altitudeM: pos.coords.altitude,
          speedMs: pos.coords.speed,
          headingDeg: pos.coords.heading,
          horizontalAccuracyM: pos.coords.accuracy,
        });
      },
      () => undefined,
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 8000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [settings.browserGeolocationEnabled, settings.gnssSourcePreference]);

  // Browser DeviceOrientation / DeviceMotion watcher when available on mobile/tablet
  useEffect(() => {
    const onOrientation = (ev: DeviceOrientationEvent) => {
      if (typeof ev.gamma === 'number') {
        socketRef.current?.emit(SOCKET_EVENTS.BROWSER_IMU_PUSH, {
          leanAngleDeg: Math.max(-60, Math.min(60, Number(ev.gamma.toFixed(1)))),
        });
      }
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => window.removeEventListener('deviceorientation', onOrientation);
  }, []);

  // Multi-tab V2V Peer beacon broadcaster (when enabled in Blind-Turn page)
  useEffect(() => {
    if (!broadcastV2VPeer || !gnss?.latitude || !gnss?.longitude) return;
    let seq = 0;
    const interval = setInterval(() => {
      seq += 1;
      socketRef.current?.emit(SOCKET_EVENTS.V2V_PEER_BEACON, {
        vehicleId: peerIdRef.current,
        vehicleLabel: activeProfile
          ? `${activeProfile.manufacturer} ${activeProfile.model} (${peerIdRef.current})`
          : `Peer Moto (${peerIdRef.current})`,
        vehicleType: 'MOTORCYCLE',
        latitude: gnss.latitude! + 0.00035,
        longitude: gnss.longitude! + 0.00025,
        speedMs: 13.0,
        headingDeg: ((gnss.headingDeg ?? 0) + 180) % 360,
        accelerationMs2: 0,
        positionAccuracyM: 0.6,
        laneOffsetM: -1.4,
        timestamp: Date.now(),
        sequenceId: seq,
        source: 'browser_session',
      });
    }, 350);
    return () => clearInterval(interval);
  }, [broadcastV2VPeer, gnss?.latitude, gnss?.longitude, gnss?.headingDeg, activeProfile]);

  const updateSettings = async (patch: Partial<UserSettings>) => {
    const next = await api.updateSettings(patch);
    setSettings(next);
  };

  const telemetryStaleClientSide = nowTick - lastReceivedAt > 2000 || !socketConnected;

  const value = useMemo<RoadguardContextValue>(
    () => ({
      socketConnected,
      reconnecting,
      activeProfile,
      profiles,
      refreshProfiles,
      telemetry,
      gnss,
      objectsSnapshot,
      collision,
      collisionRisk,
      collisionPredictions,
      collisionTrajectory,
      alerts,
      diagnostics,
      simulation,
      scenarios: SIMULATION_SCENARIOS,
      v2v,
      speedActual,
      speedLimit,
      speedAdvisory,
      roadIntelligence,
      roadCondition,
      trafficIntelligence,
      settings,
      updateSettings,
      demoMode,
      setDemoMode,
      fullscreenRiding,
      setFullscreenRiding,
      broadcastV2VPeer,
      setBroadcastV2VPeer,
      playWarningBeep,
      telemetryStaleClientSide,
    }),
    [
      socketConnected,
      reconnecting,
      activeProfile,
      profiles,
      telemetry,
      gnss,
      objectsSnapshot,
      collision,
      collisionRisk,
      collisionPredictions,
      collisionTrajectory,
      alerts,
      diagnostics,
      simulation,
      v2v,
      speedActual,
      speedLimit,
      speedAdvisory,
      roadIntelligence,
      roadCondition,
      trafficIntelligence,
      settings,
      demoMode,
      fullscreenRiding,
      broadcastV2VPeer,
      telemetryStaleClientSide,
    ]
  );

  return (
    <RoadguardContext.Provider value={value}>{children}</RoadguardContext.Provider>
  );
};

export function useRoadguard(): RoadguardContextValue {
  const ctx = useContext(RoadguardContext);
  if (!ctx) {
    throw new Error('useRoadguard must be used within RoadguardProvider');
  }
  return ctx;
}
