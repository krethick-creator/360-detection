export class V2VRegistry {
    browserPeers = new Map();
    peerTimeoutMs = 5000;
    upsertBrowserPeer(beacon) {
        this.browserPeers.set(beacon.vehicleId, {
            beacon: { ...beacon, source: 'browser_session' },
            receivedAt: Date.now(),
        });
    }
    removeBrowserPeer(vehicleId) {
        this.browserPeers.delete(vehicleId);
    }
    getActiveBrowserPeers(excludeVehicleId) {
        const now = Date.now();
        const active = [];
        for (const [id, entry] of this.browserPeers.entries()) {
            if (now - entry.receivedAt > this.peerTimeoutMs) {
                this.browserPeers.delete(id);
                continue;
            }
            if (excludeVehicleId && id === excludeVehicleId)
                continue;
            active.push(entry.beacon);
        }
        return active;
    }
}
//# sourceMappingURL=v2vService.js.map