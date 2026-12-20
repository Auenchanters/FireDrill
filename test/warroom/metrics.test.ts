import { describe, expect, it } from 'vitest';
import {
  extractMetrics,
  metricsForLog,
  stripClueTimestamp,
} from '../../static/main-ui/src/warroom/metrics';

describe('stripClueTimestamp', () => {
  it('removes the drill clock stamp drills write at the front', () => {
    expect(stripClueTimestamp('[02:09] Latency is high.')).toBe('Latency is high.');
    expect(stripClueTimestamp('No stamp here.')).toBe('No stamp here.');
  });
});

describe('extractMetrics', () => {
  it('reads label=value', () => {
    expect(extractMetrics('[02:13] redis-cache clients=812 (normal 120).')[0]).toMatchObject({
      key: 'clients',
      value: 812,
      display: '812',
    });
  });

  it('reads a percentage with its label', () => {
    expect(extractMetrics('Every request hits primary-db: CPU 98%.')).toContainEqual(
      expect.objectContaining({ key: 'cpu', value: 98, unit: '%', display: '98%' }),
    );
  });

  it('reads "N% of <thing>"', () => {
    expect(extractMetrics('93% of worker time is spent waiting.')[0]).toMatchObject({
      key: 'worker time',
      value: 93,
      display: '93%',
    });
  });

  it('reads "Name: value unit"', () => {
    expect(
      extractMetrics('[02:09] Latency spikes line up with RedisTimeoutError: 1,240 per minute since 02:05.'),
    ).toContainEqual(
      expect.objectContaining({ key: 'redistimeouterror', value: 1240, display: '1,240/min' }),
    );
  });

  it('reads a number that follows an ops noun', () => {
    expect(extractMetrics('Redis clients drop to 130. Latency is back to 0.4 s.')).toEqual([
      expect.objectContaining({ key: 'clients', value: 130 }),
      expect.objectContaining({ key: 'latency', value: 0.4, unit: 's', display: '0.4 s' }),
    ]);
  });

  it('reads a number that precedes an ops noun', () => {
    expect(extractMetrics('400 in-flight orders dropped.')[0]).toMatchObject({
      key: 'orders',
      value: 400,
    });
    expect(extractMetrics('48,000 customer webhooks deleted.')[0]).toMatchObject({
      key: 'webhooks',
      value: 48000,
    });
  });

  it('keeps units that sit next to the number', () => {
    expect(extractMetrics('Every client retries at exactly 100 ms.')[0]).toMatchObject({
      key: 'retries',
      value: 100,
      unit: 'ms',
      display: '100 ms',
    });
  });

  it('ignores numbers with nothing to measure', () => {
    expect(extractMetrics('[02:09] The last deploy was 3 days ago.')).toEqual([]);
    expect(extractMetrics('[02:09] Five people join the call.')).toEqual([]);
    expect(extractMetrics('Priya Nair fixed INC-204 in October.')).toEqual([]);
    expect(extractMetrics('Runbook RB-auth step 3: the old key must stay valid.')).toEqual([]);
  });

  it('ignores a number that counts time, people or steps', () => {
    expect(extractMetrics('Latency drops for 2 minutes, then the storm returns.')).toEqual([]);
    expect(extractMetrics('The gateway restarts in 40 s. Errors continue.')).toEqual([]);
  });

  it('ignores a noun that is part of a runbook id', () => {
    expect(
      extractMetrics('Runbook RB-webhooks step 2: drain slow partners to the dead-letter queue.'),
    ).toEqual([]);
  });

  it('does not read an id as a measurement', () => {
    expect(extractMetrics('They are signed with the old key (kid=2026-11).')).toEqual([]);
  });

  it('shows at most two metrics for one line', () => {
    const many = extractMetrics(
      'clients=812, CPU 98%, queue depth passes 70,000 and latency is 0.4 s.',
    );
    expect(many).toHaveLength(2);
    expect(many[0].key).toBe('clients');
  });
});

describe('metricsForLog', () => {
  it('builds a series when the same metric comes back later in the drill', () => {
    const log = [
      '[02:13] redis-cache clients=812 (normal 120).',
      '[02:16] Priya Nair fixed INC-204 in October: never restart the DB.',
      'Retries spread out. Redis clients drop to 130. Latency is back to 0.4 s.',
    ];
    const series = metricsForLog(log);

    expect(series[0][0]).toMatchObject({ points: [812] });
    expect(series[1]).toEqual([]);

    const clients = series[2].find((s) => s.metric.key === 'clients');
    expect(clients?.points).toEqual([812, 130]);
  });

  it('keeps unrelated metrics in separate series', () => {
    const series = metricsForLog(['CPU 98%.', 'Redis clients drop to 130.']);
    expect(series[0][0].points).toEqual([98]);
    expect(series[1][0].points).toEqual([130]);
  });
});

it('normalizes compatible times, separates counts and excludes unrelated numbers', () => {
  const rows = metricsForLog(['latency 200 ms', 'latency 1.5 s', 'latency 10%']);
  expect(rows[1][0].points).toEqual([0.2, 1.5]);
  expect(rows[2][0].points).toEqual([10]);
  expect(extractMetrics('step: 3 and errors: none; port 8080 and 1,,2 orders')).toEqual([]);
  expect(extractMetrics('rate=500 per second')[0].display).toBe('500/s');
});

describe('metric baselines and semantic tone (FX-022)', () => {
  it('parses parenthetical baselines, computes deltaPct, and flags danger/good tones', () => {
    const clients = extractMetrics('[02:13] redis-cache clients=812 (normal 120).')[0];
    expect(clients).toMatchObject({
      key: 'clients',
      value: 812,
      baseline: 120,
      deltaPct: 577,
      deltaDisplay: '+577% vs 120',
      tone: 'danger',
    });

    const latency = extractMetrics('checkout-api latency 2.1 s (baseline 0.4 s).')[0];
    expect(latency).toMatchObject({
      key: 'latency',
      baseline: 0.4,
      deltaPct: 425,
      tone: 'danger',
    });

    const dropped = extractMetrics('400 in-flight orders dropped.')[0];
    expect(dropped.tone).toBe('danger');

    const recovered = extractMetrics('Redis clients drop to 130. Latency is back to 0.4 s.');
    expect(recovered[0].tone).toBe('good');
    expect(recovered[1].tone).toBe('good');
  });
});
