export interface CheckResult {
  online: boolean;
  playersOnline: number | null;
  playersMax: number | null;
  latencyMs: number | null;
  version: string | null;
  motd: string | null;
}

export function offlineResult(latencyMs: number | null = null): CheckResult {
  return {
    online: false,
    playersOnline: null,
    playersMax: null,
    latencyMs,
    version: null,
    motd: null,
  };
}
