import type {
  CollisionEventRecord,
  MotorcycleCatalogEntry,
  MotorcycleProfile,
  MotorcycleProfileInput,
  RouteWaypoint,
  SimulationParameters,
  SimulationScenarioMeta,
  SimulationStateSnapshot,
  UserSettings,
} from '@roadguard/shared';

const BASE = '';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${url}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(errBody || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getCatalog: (q = '', manufacturer = '') =>
    requestJson<{ manufacturers: string[]; items: MotorcycleCatalogEntry[] }>(
      `/api/catalog?q=${encodeURIComponent(q)}&manufacturer=${encodeURIComponent(manufacturer)}`
    ),
  listMotorcycles: () => requestJson<MotorcycleProfile[]>('/api/motorcycles'),
  getActiveMotorcycle: () => requestJson<MotorcycleProfile | null>('/api/motorcycles/active'),
  createMotorcycle: (input: MotorcycleProfileInput) =>
    requestJson<MotorcycleProfile>('/api/motorcycles', {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  updateMotorcycle: (id: string, input: Partial<MotorcycleProfileInput>) =>
    requestJson<MotorcycleProfile>(`/api/motorcycles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  activateMotorcycle: (id: string) =>
    requestJson<MotorcycleProfile>(`/api/motorcycles/${id}/activate`, {
      method: 'POST',
    }),
  deleteMotorcycle: (id: string) =>
    requestJson<{ deleted: boolean }>(`/api/motorcycles/${id}`, {
      method: 'DELETE',
    }),
  uploadMotorcyclePhoto: async (file: File): Promise<{ url: string }> => {
    const form = new FormData();
    form.append('photo', file);
    const res = await fetch('/api/motorcycles/upload-photo', {
      method: 'POST',
      body: form,
    });
    if (!res.ok) throw new Error('Photo upload failed');
    return res.json() as Promise<{ url: string }>;
  },
  getSimulation: () =>
    requestJson<{ state: SimulationStateSnapshot; scenarios: SimulationScenarioMeta[] }>(
      '/api/simulation'
    ),
  startSimulation: () =>
    requestJson<SimulationStateSnapshot>('/api/simulation/start', { method: 'POST' }),
  stopSimulation: () =>
    requestJson<SimulationStateSnapshot>('/api/simulation/stop', { method: 'POST' }),
  pauseSimulation: () =>
    requestJson<SimulationStateSnapshot>('/api/simulation/pause', { method: 'POST' }),
  resetSimulation: () =>
    requestJson<SimulationStateSnapshot>('/api/simulation/reset', { method: 'POST' }),
  patchSimulationParams: (patch: Partial<SimulationParameters>) =>
    requestJson<SimulationStateSnapshot>('/api/simulation/params', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
  getRoute: () =>
    requestJson<{
      origin: { latitude: number; longitude: number; altitudeM: number } | null;
      waypoints: RouteWaypoint[];
      mode?: 'realtime' | 'simulation';
    }>('/api/route'),
  listEvents: (limit = 200) =>
    requestJson<CollisionEventRecord[]>(`/api/events?limit=${limit}`),
  clearEvents: () => requestJson<{ cleared: boolean }>('/api/events', { method: 'DELETE' }),
  getSettings: () => requestJson<UserSettings>('/api/settings'),
  updateSettings: (patch: Partial<UserSettings>) =>
    requestJson<UserSettings>('/api/settings', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    }),
};
