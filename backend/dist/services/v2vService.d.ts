import type { V2VBeacon } from '@roadguard/shared';
export declare class V2VRegistry {
    private browserPeers;
    private readonly peerTimeoutMs;
    upsertBrowserPeer(beacon: V2VBeacon): void;
    removeBrowserPeer(vehicleId: string): void;
    getActiveBrowserPeers(excludeVehicleId?: string): V2VBeacon[];
}
//# sourceMappingURL=v2vService.d.ts.map