import type { V2VBeacon } from '@roadguard/shared';

export class V2VRegistry {
  private browserPeers = new Map<string, { beacon: V2VBeacon; receivedAt: number }>();
  private readonly peerTimeoutMs = 5000;

  upsertBrowserPeer(beacon: V2VBeacon): void {
    this.browserPeers.set(beacon.vehicleId, {
      beacon: { ...beacon, source: 'browser_session' },
      receivedAt: Date.now(),
    });
  }

  removeBrowserPeer(vehicleId: string): void {
    this.browserPeers.delete(vehicleId);
  }

  getActiveBrowserPeers(excludeVehicleId?: string): V2VBeacon[] {
    const now = Date.now();
    const active: V2VBeacon[] = [];
    for (const [id, entry] of this.browserPeers.entries()) {
      if (now - entry.receivedAt > this.peerTimeoutMs) {
        this.browserPeers.delete(id);
        continue;
      }
      if (excludeVehicleId && id === excludeVehicleId) continue;
      active.push(entry.beacon);
    }
    return active;
  }
}
