import { versions } from '../shared/lifecycle';
import { getAppContext } from '@forge/api';
import sql, { migrationRunner, type UpdateQueryResponse } from '@forge/sql';
import type {
  Band,
  DrillAttempt,
  DrillScenario,
  IncidentMemory,
} from '../shared/types';
import { installationKey } from './installation';

export interface SettingsMap {
  demoMode: boolean;
  automaticComments: boolean;
  commentProjectKeys?: string[];
  matchThreshold: number;
  incidentIssueType: string;
  incidentLabel: string;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: SettingsMap = {
  demoMode: false,
  automaticComments: false,
  commentProjectKeys: [],
  matchThreshold: 60,
  incidentIssueType: 'Incident',
  incidentLabel: 'incident',
  onboarded: false,
};

// Each installation has its own database, so each one needs its own migration run.
const migrationsByInstallation = new Map<string, Promise<boolean>>();

const REQUIRED_MIGRATIONS = [
  'v001_create_drills',
  'v002_create_attempts',
  'v003_create_incidents',
  'v004_create_live_comments',
  'v006_ensure_settings',
  'v007a_idx_drills_source',
  'v007b_idx_drills_status_service',
  'v007c_idx_attempts_drill_completed',
  'v007d_idx_attempts_account',
  'v007e_idx_incidents_service',
  'v008_create_telemetry_events',
  'v008b_idx_telemetry_kind_created',
  'v009_create_feedback',
  'v009b_idx_feedback_target',
] as const;

// Returns the installation's historical default for automatic comments.
export async function runMigrations(): Promise<boolean> {
  const key = installationKey();
  let migrations = migrationsByInstallation.get(key);
  if (!migrations) {
    migrations = (async () => {
      // Fast path on cold starts of already-migrated sites: one lightweight read on
      // /api/v1/execute skips 3 sequential TiDB DDL RPCs (CREATE TABLE IF NOT EXISTS + 2x list).
      try {
        const existing = await sql.prepare<{ name: string }>('SELECT name FROM __migrations').execute();
        if (existing.rows.length >= REQUIRED_MIGRATIONS.length) {
          const applied = new Set(existing.rows.map((r) => r.name));
          if (REQUIRED_MIGRATIONS.every((name) => applied.has(name))) {
            return applied.has('v005_create_settings');
          }
        }
      } catch {
        // Fresh installation (table absent) or test mock: fall through to migrationRunner.
      }
      migrationRunner
        .enqueue(
          'v001_create_drills',
          `CREATE TABLE IF NOT EXISTS drills (
            drill_id      VARCHAR(16)  PRIMARY KEY,
            title         VARCHAR(200) NOT NULL,
            service       VARCHAR(100) NOT NULL,
            source_id     VARCHAR(32)  NOT NULL,
            status        VARCHAR(16)  NOT NULL,
            created_by    VARCHAR(16)  NOT NULL,
            json          LONGTEXT     NOT NULL,
            updated_at    VARCHAR(32)  NOT NULL
          )`,
        )
        .enqueue(
          'v002_create_attempts',
          `CREATE TABLE IF NOT EXISTS attempts (
            attempt_id    VARCHAR(40)  PRIMARY KEY,
            drill_id      VARCHAR(16)  NOT NULL,
            account_id    VARCHAR(128) NOT NULL,
            path          TEXT         NOT NULL,
            mttr          INT          NOT NULL,
            score         INT          NOT NULL,
            band          VARCHAR(16)  NOT NULL,
            mistakes      TEXT         NOT NULL,
            completed_at  VARCHAR(32)  NOT NULL
          )`,
        )
        .enqueue(
          'v003_create_incidents',
          `CREATE TABLE IF NOT EXISTS incidents (
            id            VARCHAR(32)  PRIMARY KEY,
            jira_key      VARCHAR(32),
            service       VARCHAR(100) NOT NULL,
            title         VARCHAR(300) NOT NULL,
            symptoms      TEXT         NOT NULL,
            trap          TEXT         NOT NULL,
            fix           TEXT         NOT NULL,
            postmortem    LONGTEXT,
            runbook_ref   VARCHAR(200),
            drill_id      VARCHAR(16),
            resolved_by   TEXT         NOT NULL,
            occurred_at   VARCHAR(32)  NOT NULL,
            is_demo       BOOLEAN      NOT NULL
          )`,
        )
        .enqueue(
          'v004_create_live_comments',
          `CREATE TABLE IF NOT EXISTS live_comments (
            issue_key     VARCHAR(32)  PRIMARY KEY,
            incident_id   VARCHAR(32)  NOT NULL,
            posted_at     VARCHAR(32)  NOT NULL
          )`,
        )
        .enqueue(
          // Same idempotent DDL, new checkpoint. Only pre-switch sites have v005
          // in their history. Never enqueue v005 again, even after a cold start.
          'v006_ensure_settings',
          `CREATE TABLE IF NOT EXISTS settings (
            k             VARCHAR(64)  PRIMARY KEY,
            v             TEXT         NOT NULL
          )`,
        )
        .enqueue(
          'v007a_idx_drills_source',
          'CREATE INDEX idx_drills_source_id ON drills (source_id)',
        )
        .enqueue(
          'v007b_idx_drills_status_service',
          'CREATE INDEX idx_drills_status_service ON drills (status, service)',
        )
        .enqueue(
          'v007c_idx_attempts_drill_completed',
          'CREATE INDEX idx_attempts_drill_completed ON attempts (drill_id, completed_at)',
        )
        .enqueue(
          'v007d_idx_attempts_account',
          'CREATE INDEX idx_attempts_account ON attempts (account_id)',
        )
        .enqueue(
          'v007e_idx_incidents_service',
          'CREATE INDEX idx_incidents_service_occurred ON incidents (service, occurred_at)',
        )
        .enqueue(
          'v008_create_telemetry_events',
          `CREATE TABLE IF NOT EXISTS telemetry_events (
            event_id      VARCHAR(40)  PRIMARY KEY,
            kind          VARCHAR(32)  NOT NULL,
            action        VARCHAR(64)  NOT NULL,
            outcome       VARCHAR(24)  NOT NULL,
            actor_hash    VARCHAR(16),
            target_ref    VARCHAR(64),
            reason_code   VARCHAR(64),
            score         INT,
            duration_ms   INT,
            meta_json     TEXT,
            created_at    VARCHAR(32)  NOT NULL
          )`,
        )
        .enqueue(
          'v008b_idx_telemetry_kind_created',
          'CREATE INDEX idx_telemetry_kind_created ON telemetry_events (kind, created_at)',
        )
        .enqueue(
          'v009_create_feedback',
          `CREATE TABLE IF NOT EXISTS feedback (
            feedback_id   VARCHAR(40)  PRIMARY KEY,
            target_kind   VARCHAR(16)  NOT NULL,
            target_id     VARCHAR(64)  NOT NULL,
            vote          INT          NOT NULL,
            reason        VARCHAR(32)  NOT NULL,
            confidence    INT,
            actor_hash    VARCHAR(16)  NOT NULL,
            created_at    VARCHAR(32)  NOT NULL
          )`,
        )
        .enqueue(
          'v009b_idx_feedback_target',
          'CREATE INDEX idx_feedback_target ON feedback (target_kind, target_id)',
        );
      await migrationRunner.run();
      // A failed initialization can be retried without ever opting in a new site.
      // No setting is written here, so simultaneous admin changes always win.
      const history = await migrationRunner.list();
      return history.some(m => m.name === 'v005_create_settings');
    })().catch((err) => {
      migrationsByInstallation.delete(key);
      throw err;
    });
    migrationsByInstallation.set(key, migrations);
  }
  return migrations;
}

interface DrillRow {
  drill_id: string;
  json: string;
}

interface AttemptRow {
  attempt_id: string;
  drill_id: string;
  account_id: string;
  path: string;
  mttr: number;
  score: number;
  band: string;
  mistakes: string;
  completed_at: string;
}

interface IncidentRow {
  id: string;
  jira_key: string | null;
  service: string;
  title: string;
  symptoms: string;
  trap: string;
  fix: string;
  postmortem: string | null;
  runbook_ref: string | null;
  drill_id: string | null;
  resolved_by: string;
  occurred_at: string;
  is_demo: number | boolean;
}

interface SettingRow {
  k: string;
  v: string;
}

function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// Forge SQL documents the cause as `debug.code`; @forge/sql 4 exposes it as `context.debug.code`.
function isDuplicateKey(err: unknown): boolean {
  const e = err as { debug?: { code?: string }; context?: { debug?: { code?: string } } } | null;
  return (e?.debug ?? e?.context?.debug)?.code === 'ER_DUP_ENTRY';
}

// Runs a plain INSERT. The primary key decides between simultaneous callers: only one gets true.
async function insertNew(query: string, params: unknown[]): Promise<boolean> {
  try {
    await sql.prepare(query).bindParams(...params).execute();
    return true;
  } catch (err) {
    if (isDuplicateKey(err)) return false;
    throw err;
  }
}

export async function getDrill(id: string): Promise<DrillScenario | null> {
  await runMigrations();
  // Resolve the whole source lineage, even when newer versions changed service.
  const res = await sql.prepare<DrillRow>(
    'SELECT drill_id, json FROM drills WHERE source_id = (SELECT source_id FROM drills WHERE drill_id = ?)',
  ).bindParams(id).execute();
  return versions(res.rows.flatMap(row => parseDrillRow(row) ?? [])).find(d => d.drillId === id) ?? null;
}

// One unreadable row must not take down the Library, Readiness and MCP answers with it.
function parseDrillRow(row: DrillRow): DrillScenario | null {
  const drill = safeJsonParse<DrillScenario | null>(row.json, null);
  if (!drill || typeof drill !== 'object' || drill.drillId !== row.drill_id ||
      typeof drill.sourceIncidentId !== 'string' || typeof drill.serviceName !== 'string' ||
      !['published', 'draft', 'retired'].includes(drill.status)) {
    console.warn(`Skipping drill ${row.drill_id}: its stored JSON cannot be read.`);
    return null;
  }
  return drill;
}

// Per-invocation in-flight Promise caches (strictly keyed by installationKey + invocationId).
// Parallel calls inside Promise.all coalesce onto a single SQL round-trip; writes invalidate immediately;
// missing invocationId disables caching so separate callers or tests never share rows.
const drillsCache = new Map<string, { invocationId: string; promise: Promise<DrillScenario[]> }>();
const settingsCache = new Map<string, { invocationId: string; promise: Promise<SettingsMap> }>();
const incidentsCache = new Map<string, { invocationId: string; promise: Promise<IncidentMemory[]> }>();
const attemptsCache = new Map<string, { invocationId: string; entries: Map<string, Promise<DrillAttempt[]>> }>();

function currentInvocationId(): string | undefined {
  try {
    return getAppContext()?.invocationId;
  } catch {
    return undefined;
  }
}

function invalidateDrillsCache(): void {
  drillsCache.delete(installationKey());
}

function invalidateSettingsCache(): void {
  settingsCache.delete(installationKey());
}

function invalidateIncidentsCache(): void {
  incidentsCache.delete(installationKey());
}

function invalidateAttemptsCache(): void {
  attemptsCache.delete(installationKey());
}

export async function listDrills(filter?: {
  status?: DrillScenario['status'];
  service?: string;
  includeRetired?: boolean;
}): Promise<DrillScenario[]> {
  await runMigrations();
  const invId = currentInvocationId();
  const site = installationKey();
  const cached = invId ? drillsCache.get(site) : undefined;
  let rowsPromise: Promise<DrillScenario[]>;
  if (invId && cached?.invocationId === invId) {
    rowsPromise = cached.promise;
  } else {
    // Apply the service and status filters after version selection. Otherwise a
    // service rename or a retirement could bring back an obsolete publication.
    rowsPromise = sql
      .prepare<DrillRow>('SELECT drill_id, json FROM drills ORDER BY drill_id ASC')
      .execute()
      .then((res) => versions(res.rows.flatMap((row) => parseDrillRow(row) ?? [])));
    if (invId) {
      drillsCache.set(site, { invocationId: invId, promise: rowsPromise });
      rowsPromise.catch(() => {
        if (drillsCache.get(site)?.promise === rowsPromise) drillsCache.delete(site);
      });
    }
  }
  const rows = await rowsPromise;
  return rows.filter(d =>
    (!filter?.service || d.serviceName.toLowerCase() === filter.service.toLowerCase()) &&
    (d.status === 'retired'
      ? filter?.status === 'retired' || !!filter?.includeRetired
      : !filter?.status || d.status === filter.status));
}

const INSERT_DRILL = `INSERT INTO drills (drill_id, title, service, source_id, status, created_by, json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;

function drillParams(s: DrillScenario): unknown[] {
  return [
    s.drillId,
    s.title.slice(0, 200),
    s.serviceName.slice(0, 100),
    s.sourceIncidentId.slice(0, 32),
    s.status,
    s.createdBy,
    JSON.stringify(s),
    new Date().toISOString(),
  ];
}

/** Saves a new drill. Returns false, and changes nothing, if its ID is already taken. */
export async function insertDrill(s: DrillScenario): Promise<boolean> {
  await runMigrations();
  const inserted = await insertNew(INSERT_DRILL, drillParams(s));
  if (inserted) invalidateDrillsCache();
  return inserted;
}

export async function upsertDrill(s: DrillScenario): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `${INSERT_DRILL}
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         service = VALUES(service),
         source_id = VALUES(source_id),
         status = VALUES(status),
         created_by = VALUES(created_by),
         json = VALUES(json),
         updated_at = VALUES(updated_at)`,
    )
    .bindParams(...drillParams(s))
    .execute();
  invalidateDrillsCache();
}

export async function upsertDrillsBatch(drills: readonly DrillScenario[]): Promise<void> {
  if (drills.length === 0) return;
  await runMigrations();
  const placeholders = drills.map(() => '(?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  const params: unknown[] = [];
  for (const s of drills) params.push(...drillParams(s));
  await sql
    .prepare(
      `INSERT INTO drills (drill_id, title, service, source_id, status, created_by, json, updated_at)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE
         title = VALUES(title),
         service = VALUES(service),
         source_id = VALUES(source_id),
         status = VALUES(status),
         created_by = VALUES(created_by),
         json = VALUES(json),
         updated_at = VALUES(updated_at)`,
    )
    .bindParams(...params)
    .execute();
  invalidateDrillsCache();
}

// A single conditional write prevents stale Publish requests from reviving a
// withdrawn drill. Keep attempts and the reviewed scenario intact for audit.
export async function changeDrillStatus(drill: DrillScenario, action: 'publish' | 'retire'): Promise<boolean> {
  await runMigrations();
  const from = action === 'publish' ? 'draft' : 'published';
  if (drill.status !== from || drill.createdBy === 'demo') return false;
  const now = new Date().toISOString();
  const status = action === 'publish' ? 'published' : 'retired';
  const next = { ...drill, status, ...(status === 'retired' ? { retiredAt: now } : {}) };
  const result = await sql.prepare<UpdateQueryResponse>(
    'UPDATE drills SET status = ?, json = ?, updated_at = ? WHERE drill_id = ? AND status = ?',
  ).bindParams(status, JSON.stringify(next), now, drill.drillId, from).execute();
  if (result.rows.affectedRows === 1) {
    invalidateDrillsCache();
    return true;
  }
  return false;
}

// The sample drills use the lowest IDs (BLUEPRINT section 21). New drafts start above them, so loading
// the sample drills later never takes the ID of a team's own drill.
const LAST_RESERVED_DRILL_NUMBER = 103;

export async function nextDrillId(): Promise<string> {
  await runMigrations();
  const res = await sql
    .prepare<{ drill_id: string }>('SELECT drill_id FROM drills')
    .execute();
  let maxNum = LAST_RESERVED_DRILL_NUMBER;
  for (const row of res.rows) {
    const match = /^DRILL-(\d+)$/.exec(row.drill_id);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) maxNum = n;
    }
  }
  return `DRILL-${maxNum + 1}`;
}

function attemptParams(a: DrillAttempt): unknown[] {
  return [
    a.attemptId.slice(0, 40),
    a.drillId.slice(0, 16),
    a.accountId.slice(0, 128),
    JSON.stringify(a.path),
    a.simulatedMttrMinutes,
    a.score,
    a.band,
    JSON.stringify(a.mistakesMade),
    a.completedAt,
  ];
}

export async function insertAttempt(a: DrillAttempt): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `INSERT INTO attempts (attempt_id, drill_id, account_id, path, mttr, score, band, mistakes, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         path = VALUES(path),
         mttr = VALUES(mttr),
         score = VALUES(score),
         band = VALUES(band),
         mistakes = VALUES(mistakes),
         completed_at = VALUES(completed_at)`,
    )
    .bindParams(...attemptParams(a))
    .execute();
  invalidateAttemptsCache();
}

export async function insertAttemptsBatch(attempts: readonly DrillAttempt[]): Promise<void> {
  if (attempts.length === 0) return;
  await runMigrations();
  const placeholders = attempts.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  const params: unknown[] = [];
  for (const a of attempts) params.push(...attemptParams(a));
  await sql
    .prepare(
      `INSERT INTO attempts (attempt_id, drill_id, account_id, path, mttr, score, band, mistakes, completed_at)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE
         path = VALUES(path),
         mttr = VALUES(mttr),
         score = VALUES(score),
         band = VALUES(band),
         mistakes = VALUES(mistakes),
         completed_at = VALUES(completed_at)`,
    )
    .bindParams(...params)
    .execute();
  invalidateAttemptsCache();
}

/** Inserts an attempt once. Retries with the same attemptId keep the original row untouched. */
export async function insertAttemptOnce(a: DrillAttempt): Promise<boolean> {
  await runMigrations();
  const inserted = await insertNew(
    `INSERT INTO attempts (attempt_id, drill_id, account_id, path, mttr, score, band, mistakes, completed_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    attemptParams(a),
  );
  if (inserted) invalidateAttemptsCache();
  return inserted;
}

/** Attempts one account stored at or after `sinceIso` (uses idx_attempts_account). */
export async function countAttemptsSince(accountId: string, sinceIso: string): Promise<number> {
  await runMigrations();
  const res = await sql
    .prepare<{ n: number | string }>(
      'SELECT COUNT(*) AS n FROM attempts WHERE account_id = ? AND completed_at >= ?',
    )
    .bindParams(accountId.slice(0, 128), sinceIso)
    .execute();
  return Number(res.rows[0]?.n ?? 0);
}

/** Lightweight rows for one account and drill, newest first, for retention pruning. */
export async function listAttemptRefs(
  accountId: string,
  drillId: string,
  limit = 500,
): Promise<{ attemptId: string; drillId: string; score: number; completedAt: string }[]> {
  await runMigrations();
  const capped = Math.max(1, Math.min(MAX_ATTEMPTS_LIMIT, Math.floor(limit)));
  const res = await sql
    .prepare<{ attempt_id: string; drill_id: string; score: number | string; completed_at: string }>(
      `SELECT attempt_id, drill_id, score, completed_at FROM attempts
       WHERE account_id = ? AND drill_id = ? ORDER BY completed_at DESC LIMIT ${capped}`,
    )
    .bindParams(accountId.slice(0, 128), drillId.slice(0, 16))
    .execute();
  return res.rows.map((r) => ({
    attemptId: r.attempt_id,
    drillId: r.drill_id,
    score: Number(r.score),
    completedAt: r.completed_at,
  }));
}

/** Deletes attempts by ID, in parallel batches of 100. Sample-data rows are never touched. */
export async function deleteAttemptsByIds(attemptIds: string[]): Promise<void> {
  const ids = attemptIds.filter((id) => typeof id === 'string' && !id.startsWith('demo-'));
  if (ids.length === 0) return;
  await runMigrations();
  const batches: string[][] = [];
  for (let i = 0; i < ids.length; i += 100) {
    batches.push(ids.slice(i, i + 100));
  }
  await Promise.all(
    batches.map((batch) =>
      sql
        .prepare(`DELETE FROM attempts WHERE attempt_id IN (${batch.map(() => '?').join(', ')})`)
        .bindParams(...batch)
        .execute(),
    ),
  );
  invalidateAttemptsCache();
}

/** Site-wide retention sweep: deletes real attempts older than `cutoffIso`. */
export async function pruneAttemptsBefore(cutoffIso: string): Promise<void> {
  await runMigrations();
  await sql
    .prepare("DELETE FROM attempts WHERE completed_at < ? AND attempt_id NOT LIKE 'demo-%'")
    .bindParams(cutoffIso)
    .execute();
  invalidateAttemptsCache();
}

const MAX_ATTEMPTS_LIMIT = 2000;

export async function listAttempts(filter?: {
  drillIds?: string[];
  limit?: number;
}): Promise<DrillAttempt[]> {
  await runMigrations();
  if (filter?.drillIds && filter.drillIds.length === 0) {
    return [];
  }

  const capped =
    typeof filter?.limit === 'number' && Number.isFinite(filter.limit)
      ? Math.max(1, Math.min(MAX_ATTEMPTS_LIMIT, Math.floor(filter.limit)))
      : undefined;

  const invId = currentInvocationId();
  const site = installationKey();
  const idsKey = filter?.drillIds ? [...new Set(filter.drillIds)].sort().join(',') : '*';
  const exactKey = `${idsKey}|${capped ?? 'all'}`;
  const unboundedKey = `${idsKey}|all`;

  if (invId) {
    const siteCache = attemptsCache.get(site);
    if (siteCache?.invocationId === invId) {
      const exact = siteCache.entries.get(exactKey);
      if (exact) return exact;
      if (capped !== undefined) {
        const unbounded = siteCache.entries.get(unboundedKey);
        if (unbounded) return unbounded.then((rows) => rows.slice(0, capped));
      }
    }
  }

  let query =
    'SELECT attempt_id, drill_id, account_id, path, mttr, score, band, mistakes, completed_at FROM attempts';
  const params: unknown[] = [];

  if (filter?.drillIds && filter.drillIds.length > 0) {
    const placeholders = filter.drillIds.map(() => '?').join(', ');
    query += ` WHERE drill_id IN (${placeholders})`;
    params.push(...filter.drillIds);
  }
  query += ' ORDER BY completed_at DESC';
  if (capped !== undefined) {
    query += ` LIMIT ${capped}`;
  }

  const stmt = sql.prepare<AttemptRow>(query);
  if (params.length > 0) stmt.bindParams(...params);
  const promise = stmt.execute().then((res) => {
    if (capped !== undefined && res.rows.length >= capped) {
      console.warn(`listAttempts truncated at ${capped} rows.`);
    }
    return res.rows.map((r) => ({
      attemptId: r.attempt_id,
      drillId: r.drill_id,
      accountId: r.account_id,
      path: safeJsonParse<string[]>(r.path, []),
      simulatedMttrMinutes: Number(r.mttr),
      score: Number(r.score),
      band: r.band as Band,
      mistakesMade: safeJsonParse<string[]>(r.mistakes, []),
      completedAt: r.completed_at,
    }));
  });

  if (invId) {
    let siteCache = attemptsCache.get(site);
    if (!siteCache || siteCache.invocationId !== invId) {
      siteCache = { invocationId: invId, entries: new Map() };
      attemptsCache.set(site, siteCache);
    }
    siteCache.entries.set(exactKey, promise);
    promise.catch(() => {
      const curr = attemptsCache.get(site);
      if (curr?.entries.get(exactKey) === promise) curr.entries.delete(exactKey);
    });
  }

  return promise;
}

/** Every real person with stored attempts, dated from their oldest one. Demo players are invented. */
export async function listPlayerAccounts(): Promise<{ accountId: string; updatedAt: string }[]> {
  await runMigrations();
  const res = await sql
    .prepare<{ account_id: string; since: string }>(
      `SELECT account_id, MIN(completed_at) AS since FROM attempts
       WHERE attempt_id NOT LIKE 'demo-%' AND account_id <> 'unknown'
       GROUP BY account_id`,
    )
    .execute();
  return res.rows.map((r) => ({ accountId: r.account_id, updatedAt: r.since }));
}

export async function deleteAttemptsByAccounts(accountIds: string[]): Promise<void> {
  if (accountIds.length === 0) return;
  await runMigrations();
  await sql
    .prepare(`DELETE FROM attempts WHERE account_id IN (${accountIds.map(() => '?').join(', ')})`)
    .bindParams(...accountIds)
    .execute();
  invalidateAttemptsCache();
}

/** Versions before 13 Dec 2026 saved the assignee of a real incident. Nothing reads that copy. */
export async function eraseSavedAssignees(): Promise<void> {
  await runMigrations();
  await sql
    .prepare("UPDATE incidents SET resolved_by = '[]' WHERE is_demo = 0 AND resolved_by <> '[]'")
    .execute();
  invalidateIncidentsCache();
}

function mapIncidentRow(r: IncidentRow): IncidentMemory {
  return {
    id: r.id,
    ...(r.jira_key ? { jiraIssueKey: r.jira_key } : {}),
    service: r.service,
    title: r.title,
    symptoms: r.symptoms,
    trap: r.trap,
    verifiedFix: r.fix,
    ...(r.postmortem ? { postmortem: r.postmortem } : {}),
    ...(r.runbook_ref ? { runbookRef: r.runbook_ref } : {}),
    ...(r.drill_id ? { drillId: r.drill_id } : {}),
    resolvedBy: safeJsonParse<{ accountId: string; displayName: string }[]>(
      r.resolved_by,
      [],
    ),
    occurredAt: r.occurred_at,
    isDemo: Boolean(r.is_demo),
  };
}

export async function getIncident(id: string): Promise<IncidentMemory | null> {
  await runMigrations();
  const res = await sql
    .prepare<IncidentRow>(
      'SELECT id, jira_key, service, title, symptoms, trap, fix, postmortem, runbook_ref, drill_id, resolved_by, occurred_at, is_demo FROM incidents WHERE id = ? OR jira_key = ? LIMIT 1',
    )
    .bindParams(id, id)
    .execute();
  if (res.rows.length === 0) return null;
  return mapIncidentRow(res.rows[0]);
}

function incidentParams(i: IncidentMemory): unknown[] {
  return [
    i.id.slice(0, 32),
    i.jiraIssueKey ? i.jiraIssueKey.slice(0, 32) : null,
    i.service.slice(0, 100),
    i.title.slice(0, 300),
    i.symptoms,
    i.trap,
    i.verifiedFix,
    i.postmortem ?? null,
    i.runbookRef ? i.runbookRef.slice(0, 200) : null,
    i.drillId ? i.drillId.slice(0, 16) : null,
    JSON.stringify(i.resolvedBy ?? []),
    i.occurredAt,
    i.isDemo ? 1 : 0,
  ];
}

export async function listIncidents(): Promise<IncidentMemory[]> {
  await runMigrations();
  const invId = currentInvocationId();
  const site = installationKey();
  const cached = invId ? incidentsCache.get(site) : undefined;
  if (invId && cached?.invocationId === invId) {
    return cached.promise;
  }
  const promise = sql
    .prepare<IncidentRow>(
      'SELECT id, jira_key, service, title, symptoms, trap, fix, postmortem, runbook_ref, drill_id, resolved_by, occurred_at, is_demo FROM incidents ORDER BY occurred_at DESC',
    )
    .execute()
    .then((res) => res.rows.map(mapIncidentRow));
  if (invId) {
    incidentsCache.set(site, { invocationId: invId, promise });
    promise.catch(() => {
      if (incidentsCache.get(site)?.promise === promise) incidentsCache.delete(site);
    });
  }
  return promise;
}

export async function upsertIncident(i: IncidentMemory): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `INSERT INTO incidents (id, jira_key, service, title, symptoms, trap, fix, postmortem, runbook_ref, drill_id, resolved_by, occurred_at, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         jira_key = VALUES(jira_key),
         service = VALUES(service),
         title = VALUES(title),
         symptoms = VALUES(symptoms),
         trap = VALUES(trap),
         fix = VALUES(fix),
         postmortem = VALUES(postmortem),
         runbook_ref = VALUES(runbook_ref),
         drill_id = VALUES(drill_id),
         resolved_by = VALUES(resolved_by),
         occurred_at = VALUES(occurred_at),
         is_demo = VALUES(is_demo)`,
    )
    .bindParams(...incidentParams(i))
    .execute();
  invalidateIncidentsCache();
}

export async function upsertIncidentsBatch(incidents: readonly IncidentMemory[]): Promise<void> {
  if (incidents.length === 0) return;
  await runMigrations();
  const placeholders = incidents.map(() => '(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').join(', ');
  const params: unknown[] = [];
  for (const i of incidents) params.push(...incidentParams(i));
  await sql
    .prepare(
      `INSERT INTO incidents (id, jira_key, service, title, symptoms, trap, fix, postmortem, runbook_ref, drill_id, resolved_by, occurred_at, is_demo)
       VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE
         jira_key = VALUES(jira_key),
         service = VALUES(service),
         title = VALUES(title),
         symptoms = VALUES(symptoms),
         trap = VALUES(trap),
         fix = VALUES(fix),
         postmortem = VALUES(postmortem),
         runbook_ref = VALUES(runbook_ref),
         drill_id = VALUES(drill_id),
         resolved_by = VALUES(resolved_by),
         occurred_at = VALUES(occurred_at),
         is_demo = VALUES(is_demo)`,
    )
    .bindParams(...params)
    .execute();
  invalidateIncidentsCache();
}

export async function hasLiveComment(issueKey: string): Promise<boolean> {
  await runMigrations();
  const res = await sql
    .prepare<{ issue_key: string }>(
      'SELECT issue_key FROM live_comments WHERE issue_key = ? LIMIT 1',
    )
    .bindParams(issueKey)
    .execute();
  return res.rows.length > 0;
}

/** Reserves the one Live Mode comment for an issue. Returns false if another event already has it. */
export async function claimLiveComment(
  issueKey: string,
  incidentId: string,
): Promise<boolean> {
  await runMigrations();
  return insertNew(
    'INSERT INTO live_comments (issue_key, incident_id, posted_at) VALUES (?, ?, ?)',
    [issueKey.slice(0, 32), incidentId.slice(0, 32), new Date().toISOString()],
  );
}

/** Gives the reservation back when the comment could not be posted. */
export async function releaseLiveComment(issueKey: string): Promise<void> {
  await runMigrations();
  await sql
    .prepare('DELETE FROM live_comments WHERE issue_key = ?')
    .bindParams(issueKey.slice(0, 32))
    .execute();
}

export async function getSetting(k: string): Promise<string | null> {
  await runMigrations();
  const res = await sql
    .prepare<SettingRow>('SELECT k, v FROM settings WHERE k = ? LIMIT 1')
    .bindParams(k)
    .execute();
  return res.rows.length > 0 ? res.rows[0].v : null;
}

export async function setSetting(k: string, v: string): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `INSERT INTO settings (k, v) VALUES (?, ?)
       ON DUPLICATE KEY UPDATE v = VALUES(v)`,
    )
    .bindParams(k.slice(0, 64), v)
    .execute();
  invalidateSettingsCache();
}

export async function setSettingsBatch(entries: readonly [string, string][]): Promise<void> {
  if (entries.length === 0) return;
  if (entries.length === 1) {
    await setSetting(entries[0][0], entries[0][1]);
    return;
  }
  await runMigrations();
  const placeholders = entries.map(() => '(?, ?)').join(', ');
  const params: unknown[] = [];
  for (const [k, v] of entries) params.push(k.slice(0, 64), v);
  await sql
    .prepare(
      `INSERT INTO settings (k, v) VALUES ${placeholders}
       ON DUPLICATE KEY UPDATE v = VALUES(v)`,
    )
    .bindParams(...params)
    .execute();
  invalidateSettingsCache();
}

export async function getAllSettings(): Promise<SettingsMap> {
  const existingSite = await runMigrations();
  const invId = currentInvocationId();
  const site = installationKey();
  const cached = invId ? settingsCache.get(site) : undefined;
  if (invId && cached?.invocationId === invId) {
    return cached.promise;
  }
  const promise = sql
    .prepare<SettingRow>('SELECT k, v FROM settings')
    .execute()
    .then((res) => {
      const map = new Map(res.rows.map((r) => [r.k, r.v]));

      const rawProjects = safeJsonParse<unknown>(map.get('commentProjectKeys') ?? '[]', []);
      const commentProjectKeys = Array.isArray(rawProjects)
        ? Array.from(
            new Set(
              rawProjects
                .filter((k): k is string => typeof k === 'string' && /^[A-Z][A-Z0-9_]*$/i.test(k.trim()))
                .map((k) => k.trim().toUpperCase()),
            ),
          )
        : [];

      const parsedThreshold = Number(map.get('matchThreshold'));
      return {
        demoMode: map.get('demoMode') === 'true',
        automaticComments: map.has('automaticComments') ? map.get('automaticComments') === 'true' : existingSite,
        commentProjectKeys,
        matchThreshold:
          Number.isFinite(parsedThreshold) &&
          parsedThreshold >= 40 &&
          parsedThreshold <= 90
            ? parsedThreshold
            : DEFAULT_SETTINGS.matchThreshold,
        incidentIssueType:
          map.get('incidentIssueType') || DEFAULT_SETTINGS.incidentIssueType,
        incidentLabel: map.get('incidentLabel') || DEFAULT_SETTINGS.incidentLabel,
        onboarded: map.get('onboarded') === 'true',
      };
    });
  if (invId) {
    settingsCache.set(site, { invocationId: invId, promise });
    promise.catch(() => {
      if (settingsCache.get(site)?.promise === promise) settingsCache.delete(site);
    });
  }
  return promise;
}

export async function deleteDemoRows(): Promise<void> {
  await runMigrations();
  await Promise.all([
    sql.prepare("DELETE FROM drills WHERE created_by = 'demo'").execute(),
    sql.prepare('DELETE FROM incidents WHERE is_demo = 1').execute(),
    sql.prepare("DELETE FROM attempts WHERE attempt_id LIKE 'demo-%'").execute(),
  ]);
  invalidateDrillsCache();
  invalidateIncidentsCache();
  invalidateAttemptsCache();
}

export type TelemetryKind = 'audit' | 'live_mode' | 'mcp' | 'feedback' | 'error';
export type TelemetryOutcome = 'ok' | 'hit' | 'miss' | 'skipped' | 'denied' | 'error';

export interface TelemetryEvent {
  eventId: string;
  kind: TelemetryKind;
  action: string;
  outcome: TelemetryOutcome;
  actorHash?: string | null;
  targetRef?: string | null;
  reasonCode?: string | null;
  score?: number | null;
  durationMs?: number | null;
  metaJson?: string | null;
  createdAt: string;
}

interface TelemetryRow {
  event_id: string;
  kind: string;
  action: string;
  outcome: string;
  actor_hash: string | null;
  target_ref: string | null;
  reason_code: string | null;
  score: number | null;
  duration_ms: number | null;
  meta_json: string | null;
  created_at: string;
}

export async function insertTelemetryEvent(e: TelemetryEvent): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `INSERT INTO telemetry_events
       (event_id, kind, action, outcome, actor_hash, target_ref, reason_code, score, duration_ms, meta_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bindParams(
      e.eventId.slice(0, 40),
      e.kind.slice(0, 32),
      e.action.slice(0, 64),
      e.outcome.slice(0, 24),
      e.actorHash ? e.actorHash.slice(0, 16) : null,
      e.targetRef ? e.targetRef.slice(0, 64) : null,
      e.reasonCode ? e.reasonCode.slice(0, 64) : null,
      typeof e.score === 'number' && Number.isFinite(e.score) ? Math.round(e.score) : null,
      typeof e.durationMs === 'number' && Number.isFinite(e.durationMs) ? Math.max(0, Math.round(e.durationMs)) : null,
      e.metaJson ? e.metaJson.slice(0, 1024) : null,
      e.createdAt.slice(0, 32),
    )
    .execute();
}

export async function listTelemetryEvents(filter?: {
  kind?: TelemetryKind;
  sinceIso?: string;
  limit?: number;
}): Promise<TelemetryEvent[]> {
  await runMigrations();
  const clauses: string[] = [];
  const params: unknown[] = [];
  if (filter?.kind) {
    clauses.push('kind = ?');
    params.push(filter.kind);
  }
  if (filter?.sinceIso) {
    clauses.push('created_at >= ?');
    params.push(filter.sinceIso);
  }
  const limit =
    typeof filter?.limit === 'number' && Number.isFinite(filter.limit)
      ? Math.max(1, Math.min(1000, Math.floor(filter.limit)))
      : 200;
  let query =
    'SELECT event_id, kind, action, outcome, actor_hash, target_ref, reason_code, score, duration_ms, meta_json, created_at FROM telemetry_events';
  if (clauses.length > 0) query += ` WHERE ${clauses.join(' AND ')}`;
  query += ` ORDER BY created_at DESC LIMIT ${limit}`;

  const stmt = sql.prepare<TelemetryRow>(query);
  if (params.length > 0) stmt.bindParams(...params);
  const res = await stmt.execute();
  return res.rows.map((r) => ({
    eventId: r.event_id,
    kind: r.kind as TelemetryKind,
    action: r.action,
    outcome: r.outcome as TelemetryOutcome,
    actorHash: r.actor_hash,
    targetRef: r.target_ref,
    reasonCode: r.reason_code,
    score: r.score === null || r.score === undefined ? null : Number(r.score),
    durationMs: r.duration_ms === null || r.duration_ms === undefined ? null : Number(r.duration_ms),
    metaJson: r.meta_json,
    createdAt: r.created_at,
  }));
}

export async function pruneOldTelemetryEvents(
  maxDays = 90,
  maxRows = 5000,
  now: Date = new Date(),
): Promise<void> {
  await runMigrations();
  const cutoff = new Date(now.getTime() - maxDays * 24 * 60 * 60 * 1000).toISOString();
  await sql
    .prepare('DELETE FROM telemetry_events WHERE created_at < ?')
    .bindParams(cutoff)
    .execute();

  const boundary = await sql
    .prepare<{ created_at: string }>(
      `SELECT created_at FROM telemetry_events ORDER BY created_at DESC LIMIT 1 OFFSET ${Math.max(1, Math.floor(maxRows))}`,
    )
    .execute();
  if (boundary.rows.length > 0) {
    await sql
      .prepare('DELETE FROM telemetry_events WHERE created_at <= ?')
      .bindParams(boundary.rows[0].created_at)
      .execute();
  }
}

export type FeedbackTargetKind = 'drill' | 'match';
export type FeedbackReason = 'helpful' | 'realistic' | 'outdated' | 'wrong_match' | 'too_easy' | 'too_hard';

export interface FeedbackRecord {
  feedbackId: string;
  targetKind: FeedbackTargetKind;
  targetId: string;
  vote: 1 | -1;
  reason: FeedbackReason;
  confidence?: number | null;
  actorHash: string;
  createdAt: string;
}

export interface FeedbackTargetSummary {
  targetKind: FeedbackTargetKind;
  targetId: string;
  upvotes: number;
  downvotes: number;
  outdatedCount: number;
  wrongMatchCount: number;
  avgConfidence: number | null;
  needsReview: boolean;
}

interface FeedbackRow {
  target_kind: string;
  target_id: string;
  vote: number;
  reason: string;
  confidence: number | null;
}

export async function upsertFeedback(rec: FeedbackRecord): Promise<void> {
  await runMigrations();
  await sql
    .prepare(
      `INSERT INTO feedback (feedback_id, target_kind, target_id, vote, reason, confidence, actor_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         vote = VALUES(vote),
         reason = VALUES(reason),
         confidence = VALUES(confidence),
         created_at = VALUES(created_at)`,
    )
    .bindParams(
      rec.feedbackId.slice(0, 40),
      rec.targetKind,
      rec.targetId.slice(0, 64),
      rec.vote,
      rec.reason,
      typeof rec.confidence === 'number' && Number.isFinite(rec.confidence) ? Math.round(rec.confidence) : null,
      rec.actorHash.slice(0, 16),
      rec.createdAt.slice(0, 32),
    )
    .execute();
}

interface FeedbackAggRow {
  target_kind: string;
  target_id: string;
  upvotes: number | string;
  downvotes: number | string;
  outdated_count: number | string;
  wrong_match_count: number | string;
  conf_sum: number | string;
  conf_count: number | string;
}

export async function listFeedbackSummaries(
  targetKind?: FeedbackTargetKind,
): Promise<FeedbackTargetSummary[]> {
  await runMigrations();
  const baseSelect = `SELECT target_kind, target_id,
    SUM(CASE WHEN vote > 0 THEN 1 ELSE 0 END) AS upvotes,
    SUM(CASE WHEN vote <= 0 THEN 1 ELSE 0 END) AS downvotes,
    SUM(CASE WHEN reason = 'outdated' THEN 1 ELSE 0 END) AS outdated_count,
    SUM(CASE WHEN reason = 'wrong_match' THEN 1 ELSE 0 END) AS wrong_match_count,
    SUM(CASE WHEN confidence IS NOT NULL THEN confidence ELSE 0 END) AS conf_sum,
    SUM(CASE WHEN confidence IS NOT NULL THEN 1 ELSE 0 END) AS conf_count
    FROM feedback`;
  const query = targetKind
    ? `${baseSelect} WHERE target_kind = ? GROUP BY target_kind, target_id`
    : `${baseSelect} GROUP BY target_kind, target_id`;
  const stmt = sql.prepare<FeedbackAggRow>(query);
  if (targetKind) stmt.bindParams(targetKind);
  const res = await stmt.execute();

  return res.rows.map((r) => {
    const outdatedCount = Number(r.outdated_count ?? 0);
    const confCount = Number(r.conf_count ?? 0);
    const confSum = Number(r.conf_sum ?? 0);
    return {
      targetKind: r.target_kind as FeedbackTargetKind,
      targetId: r.target_id,
      upvotes: Number(r.upvotes ?? 0),
      downvotes: Number(r.downvotes ?? 0),
      outdatedCount,
      wrongMatchCount: Number(r.wrong_match_count ?? 0),
      avgConfidence: confCount > 0 ? Math.round((confSum / confCount) * 10) / 10 : null,
      needsReview: outdatedCount >= 2,
    };
  });
}
