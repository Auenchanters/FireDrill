import { versions } from '../shared/lifecycle';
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
  matchThreshold: number;
  incidentIssueType: string;
  incidentLabel: string;
  onboarded: boolean;
}

export const DEFAULT_SETTINGS: SettingsMap = {
  demoMode: false,
  automaticComments: false,
  matchThreshold: 60,
  incidentIssueType: 'Incident',
  incidentLabel: 'incident',
  onboarded: false,
};

// Each installation has its own database, so each one needs its own migration run.
const migrationsByInstallation = new Map<string, Promise<boolean>>();

// Returns the installation's historical default for automatic comments.
export async function runMigrations(): Promise<boolean> {
  const key = installationKey();
  let migrations = migrationsByInstallation.get(key);
  if (!migrations) {
    migrations = (async () => {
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

export async function listDrills(filter?: {
  status?: DrillScenario['status'];
  service?: string;
  includeRetired?: boolean;
}): Promise<DrillScenario[]> {
  await runMigrations();
  // Apply the service and status filters after version selection. Otherwise a
  // service rename or a retirement could bring back an obsolete publication.
  const res = await sql.prepare<DrillRow>('SELECT drill_id, json FROM drills ORDER BY drill_id ASC').execute();
  const rows = versions(res.rows.flatMap(row => parseDrillRow(row) ?? []));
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
  return insertNew(INSERT_DRILL, drillParams(s));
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
}

// A single conditional write prevents stale Publish requests from reviving a
// withdrawn drill. Keep attempts and the reviewed scenario intact for audit.
export async function changeDrillStatus(drill: DrillScenario, action: 'publish' | 'retire'): Promise<boolean> {
  const from = action === 'publish' ? 'draft' : 'published';
  if (drill.status !== from || drill.createdBy === 'demo') return false;
  const now = new Date().toISOString();
  const status = action === 'publish' ? 'published' : 'retired';
  const next = { ...drill, status, ...(status === 'retired' ? { retiredAt: now } : {}) };
  const result = await sql.prepare<UpdateQueryResponse>(
    'UPDATE drills SET status = ?, json = ?, updated_at = ? WHERE drill_id = ? AND status = ?',
  ).bindParams(status, JSON.stringify(next), now, drill.drillId, from).execute();
  return result.rows.affectedRows === 1;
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
    .bindParams(
      a.attemptId.slice(0, 40),
      a.drillId.slice(0, 16),
      a.accountId.slice(0, 128),
      JSON.stringify(a.path),
      a.simulatedMttrMinutes,
      a.score,
      a.band,
      JSON.stringify(a.mistakesMade),
      a.completedAt,
    )
    .execute();
}

export async function listAttempts(filter?: {
  drillIds?: string[];
}): Promise<DrillAttempt[]> {
  await runMigrations();
  if (filter?.drillIds && filter.drillIds.length === 0) {
    return [];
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

  const stmt = sql.prepare<AttemptRow>(query);
  if (params.length > 0) stmt.bindParams(...params);
  const res = await stmt.execute();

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
}

/** Versions before 13 Dec 2026 saved the assignee of a real incident. Nothing reads that copy. */
export async function eraseSavedAssignees(): Promise<void> {
  await runMigrations();
  await sql
    .prepare("UPDATE incidents SET resolved_by = '[]' WHERE is_demo = 0 AND resolved_by <> '[]'")
    .execute();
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

export async function listIncidents(): Promise<IncidentMemory[]> {
  await runMigrations();
  const res = await sql
    .prepare<IncidentRow>(
      'SELECT id, jira_key, service, title, symptoms, trap, fix, postmortem, runbook_ref, drill_id, resolved_by, occurred_at, is_demo FROM incidents ORDER BY occurred_at DESC',
    )
    .execute();
  return res.rows.map(mapIncidentRow);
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
    .bindParams(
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
    )
    .execute();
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
}

export async function getAllSettings(): Promise<SettingsMap> {
  const existingSite = await runMigrations();
  const res = await sql
    .prepare<SettingRow>('SELECT k, v FROM settings')
    .execute();
  const map = new Map(res.rows.map((r) => [r.k, r.v]));

  const parsedThreshold = Number(map.get('matchThreshold'));
  return {
    demoMode: map.get('demoMode') === 'true',
    automaticComments: map.has('automaticComments') ? map.get('automaticComments') === 'true' : existingSite,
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
}

export async function deleteDemoRows(): Promise<void> {
  await runMigrations();
  await sql.prepare("DELETE FROM drills WHERE created_by = 'demo'").execute();
  await sql.prepare('DELETE FROM incidents WHERE is_demo = 1').execute();
  await sql
    .prepare("DELETE FROM attempts WHERE attempt_id LIKE 'demo-%'")
    .execute();
}
