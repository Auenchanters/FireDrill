import { describe, expect, it, vi } from 'vitest';
import { buildDiagnosticsBundle, exportAuditCsv, safeCsvCell } from '../../src/shared/diagnostics';
import { hashActor, logEvent } from '../../src/services/logger';
import { insertTelemetryEvent } from '../../src/services/db';

vi.mock('@forge/api', () => ({
  getAppContext: () => ({ installationAri: 'installation/site-alpha', invocationId: 'inv-1' }),
}));

vi.mock('../../src/services/db', () => ({
  insertTelemetryEvent: vi.fn(),
}));

describe('structured telemetry logger and diagnostics (FX-017..019)', () => {
  it('salts actor hashes per installation and never logs raw secrets', async () => {
    const h1 = await hashActor('acc-12345');
    const h2 = await hashActor('acc-12345');
    expect(h1).toBe(h2);
    expect(h1).toHaveLength(12);
    expect(h1).not.toContain('acc-12345');

    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.mocked(insertTelemetryEvent).mockResolvedValue();
    const ghTok = ['ghp', '1234567890abcdefghij123456'].join('_');
    try {
      await logEvent({
        kind: 'audit',
        action: 'saveSettings',
        outcome: 'ok',
        accountId: 'acc-12345',
        targetRef: `token ${ghTok}`,
      });
      expect(insertTelemetryEvent).toHaveBeenCalledTimes(1);
      const saved = vi.mocked(insertTelemetryEvent).mock.calls[0][0];
      expect(JSON.stringify(saved)).not.toContain(ghTok);
      expect(JSON.stringify(saved)).not.toContain('acc-12345');
    } finally {
      logSpy.mockRestore();
    }
  });

  it('never throws when Forge SQL telemetry insert fails', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    vi.mocked(insertTelemetryEvent).mockRejectedValue(new Error('SQL unavailable'));
    try {
      await expect(
        logEvent({ kind: 'mcp', action: 'match-past-incident', outcome: 'miss', targetRef: 'unmatched' }),
      ).resolves.toBeUndefined();
    } finally {
      logSpy.mockRestore();
    }
  });

  it('aggregates MCP radar, detects blind spots, and neutralizes CSV formula injection', () => {
    const bundle = buildDiagnosticsBundle(
      [
        { eventId: '1', kind: 'mcp', action: 'get-verified-runbook', outcome: 'miss', targetRef: 'payments-v2', durationMs: 40, createdAt: '2026-12-20T10:00:00Z' },
        { eventId: '2', kind: 'mcp', action: 'get-verified-runbook', outcome: 'miss', targetRef: 'payments-v2', durationMs: 80, createdAt: '2026-12-20T10:05:00Z' },
        { eventId: '3', kind: 'mcp', action: 'get-verified-runbook', outcome: 'hit', targetRef: 'checkout-api', durationMs: 120, createdAt: '2026-12-20T10:10:00Z' },
        { eventId: '4', kind: 'live_mode', action: 'comment_skipped', outcome: 'skipped', targetRef: 'OPS', reasonCode: 'below_threshold', score: 42, createdAt: '2026-12-20T10:12:00Z' },
        { eventId: '5', kind: 'audit', action: 'publishDrill', outcome: 'ok', actorHash: 'a1b2c3d4e5f6', targetRef: '=CMD()', createdAt: '2026-12-20T10:15:00Z' },
      ],
      [],
    );
    expect(bundle.totalMcpCalls).toBe(3);
    expect(bundle.zeroHitCalls).toBe(2);
    expect(bundle.mcpRadar[0]).toMatchObject({ tool: 'get-verified-runbook', calls: 3, hits: 1, misses: 2, hitRatePct: 33 });
    expect(bundle.blindSpots).toEqual([{ service: 'payments-v2', missCount: 2, tools: ['get-verified-runbook'] }]);
    expect(bundle.liveModeTrace[0].reasonCode).toBe('below_threshold');

    expect(safeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(safeCsvCell('+cmd')).toBe(`"'+cmd"`);
    expect(safeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    const csv = exportAuditCsv(bundle.auditLog);
    expect(csv).toContain(`"'=CMD()"`);
  });
});
