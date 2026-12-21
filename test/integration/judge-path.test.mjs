import { AsyncLocalStorage } from 'node:async_hooks';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import checkoutDrill from '../../src/demo/drills/DRILL-101.json';
import { handler as getRunbook } from '../../src/actions/getVerifiedRunbook';
import { handler as matchPastIncident } from '../../src/actions/matchPastIncident';
import { handler as resolver } from '../../src/resolvers/index';
import { loadIncidentDetails, saveDraftScenario } from '../../src/services/drafting';
import { claimLiveComment, getIncident, insertDrill, listAttempts, upsertIncident } from '../../src/services/db';
import { isJudgeEdition } from '../../src/services/editionFlags';
import { textToAdf } from '../../src/services/jira';
import { validateScenario } from '../../src/shared/validate';
import { handler as liveMode } from '../../src/triggers/liveMode';
import { handler as privacyReport } from '../../src/triggers/privacyReport';

// The judge walkthrough end to end. Only the platform is simulated: Jira is a map of issues and
// Forge SQL is SQLite. Resolvers, actions, drafting, the trigger and every SQL statement are the real ones.
const world = vi.hoisted(() => ({}));
// Forge binds asUser() to each invocation, including when two people call a resolver at once.
const caller = new AsyncLocalStorage();

vi.mock('@forge/sql', async (importActual) => {
  const { ForgeSQLAPIError } = await importActual();
  const toSqlite = (query) => query
    .replace('ON DUPLICATE KEY UPDATE', 'ON CONFLICT DO UPDATE SET')
    .replace(/ = VALUES\((\w+)\)/g, ' = excluded.$1');
  const migrations = new Map();
  const migrationRunner = {
    enqueue(name, ddl) { migrations.set(name, ddl); return migrationRunner; },
    async run() {
      for (const [name, ddl] of migrations) {
        if (world.history.has(name)) continue;
        world.db.exec(ddl);
        world.history.add(name);
      }
    },
    async list() {
      if (world.failHistory) throw new Error('History unavailable');
      return [...world.history].map(name => ({ name }));
    },
  };
  return {
    migrationRunner,
    default: {
      prepare(query) {
        let params = [];
        const statement = {
          bindParams(...values) { params = values; return statement; },
          async execute() {
            try {
              const statement = world.db.prepare(toSqlite(query));
              if (/^UPDATE drills SET status/.test(query)) {
                return { rows: { affectedRows: statement.run(...params).changes } };
              }
              return { rows: statement.all(...params) };
            } catch (err) {
              if (!/UNIQUE constraint/.test(err.message)) throw err;
              if (err.message.includes('drills.drill_id')) world.drillCollisions += 1;
              throw new ForgeSQLAPIError({ status: 400 }, {
                code: 'SQL_EXECUTION_ERROR', message: err.message, debug: { code: 'ER_DUP_ENTRY', errno: 1062 },
              });
            }
          },
        };
        return statement;
      },
    },
  };
});

vi.mock('@forge/api', () => {
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  async function requestJira(path, init, accountId) {
    function canRead(key) {
      const readers = world.projectReaders.get(key.split('-')[0]);
      // The app has access to both test projects. A user only sees their own search results.
      return accountId === null || !readers || readers.has(accountId);
    }
    if (path === '/rest/api/3/mypermissions?permissions=ADMINISTER') {
      if (accountId === 'unavailable') return { ok: false, status: 503 };
      return ok({ permissions: { ADMINISTER: { havePermission: world.admins.has(accountId) } } });
    }
    if (path === '/rest/api/3/issuetype') return ok([{ name: 'Bug' }, { name: 'Task' }]);
    if (path === '/rest/api/3/search/jql') {
      if (world.searchFailure) return { ok: false, status: world.searchFailure };
      const { jql } = JSON.parse(init.body);
      const keys = /^key in \((.+)\)$/.exec(jql)?.[1].split(',');
      if (keys) return ok({ issues: keys.filter(k => canRead(k) && world.issues.has(k)).map(key => ({ key })) });
      const project = /project = "([^"]+)"/.exec(jql)?.[1];
      const component = /component = "([^"]+)"/.exec(jql)?.[1];
      return ok({ issues: [...world.issues.values()].filter(({ key, fields }) =>
        canRead(key) && (!project || key.startsWith(project + '-'))
        && (!jql.includes('level is EMPTY') || !fields.security) && fields.labels.includes('incident')
        && (!jql.includes('statusCategory = Done') || fields.status.statusCategory.key === 'done')
        && (!component || fields.components.some((c) => c.name === component))
        && (!jql.includes('component is EMPTY') || !fields.components.length)) });
    }
    const [, key, comment] = /^\/rest\/api\/3\/issue\/([^/?]+)(\/comment)?/.exec(path);
    if (!world.issues.has(key) || !canRead(key)) return { ok: false, status: 404 };
    if (path.endsWith('/remotelink')) return ok(world.links.get(key) ?? []);
    if (!comment) {
      const issue = world.issues.get(key);
      world.afterIssueRead?.(key);
      return ok(issue);
    }
    const lines = JSON.parse(init.body).body.content.map((p) => p.content[0].text);
    if (world.commentStatus !== 200) return { ok: false, status: world.commentStatus };
    world.comments.push({ key, text: lines.join('\n') });
    return ok({});
  }
  const unavailable = async () => ({ ok: false, status: 403 });
  const client = (accountId) => ({
    requestJira: (path, init) => requestJira(path, init, accountId),
    requestConfluence: (path) => world.confluence(path, accountId),
    requestTeamworkGraph: unavailable,
  });
  return {
    default: { asUser: () => client(caller.getStore() ?? judge.accountId), asApp: () => client(null) },
    privacy: { reportPersonalData: (accounts) => world.report(accounts) },
    getAppContext: () => ({ appAri: 'app/test', installationAri: `installation/${world.site}` }),
    route: String.raw,
  };
});

const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const example = (pattern) => readme.match(pattern)[1];
const summary = example(/\*\*Search summary\*\* `([^`]+)`/);
const description = example(/\*\*Search description\*\*\s+```text\n([\s\S]+?)\n```/);
const followUp = example(/\*\*Search follow-up\*\* `([^`]+)`/);
const checkout = example(/\*\*Checkout summary\*\* `([^`]+)`/);

const judge = { accountId: 'judge-1', displayName: 'Judge' };
const call = (functionKey, payload = {}, accountId = caller.getStore() ?? judge.accountId) =>
  caller.run(accountId, () =>
    resolver({ call: { functionKey, payload }, context: { cloudId: 'cloud-1' } }, { principal: { accountId } }));

/** Strips the untrusted-data capsule so tests can read the quoted JSON. */
function actionData(output) {
  const body = output
    .replace(/^[^\n]*\n<<<UNTRUSTED incident text [0-9a-f]+>>>\n/, '')
    .replace(/\n<<<END UNTRUSTED incident text [0-9a-f]+>>>(\nWARNING[^\n]*)?$/, '');
  const match = /\n\n```json\n(.+)\n```$/s.exec(body);
  if (!match) throw new Error(`Expected action JSON, received ${output}`);
  return JSON.parse(match[1]);
}

function createBug(id, text, { done = false, body = '', project = 'OPS' } = {}) {
  const key = `${project}-${id}`;
  world.issues.set(key, { id: String(id), key, fields: {
    summary: text, labels: ['incident'], issuetype: { name: 'Bug' }, components: [],
    description: body ? textToAdf(body) : null, assignee: judge, created: '2026-12-13T09:00:00Z',
    status: { statusCategory: { key: done ? 'done' : 'new' } },
  } });
  return key;
}

async function play(drillId, choices, accountId) {
  let state = await call('startAttempt', { drillId });
  for (const choiceId of choices) state = await call('choose', { drillId, state, choiceId });
  expect(state.resolved).toBe(true);
  return call('finishAttempt', { drillId, state }, accountId);
}

describe('judge walkthrough, end to end', () => {
  let site = 0;

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'log').mockImplementation(() => {});
    site += 1;
    Object.assign(world, {
      admins: new Set([judge.accountId, 'judge-2', 'player-2']),
      history: new Set(), failHistory: false, searchFailure: 0,
      site: `s${site}`, db: new DatabaseSync(':memory:'), issues: new Map(), projectReaders: new Map(),
      links: new Map(), confluence: vi.fn(async () => ({ ok: false, status: 403 })),
      afterIssueRead: null, drillCollisions: 0, comments: [], commentStatus: 200, report: null,
    });
  });

  it.each(['regular', 'unavailable'])('denies management when admin status is missing (%s)', async user => {
    expect((await call('getSettings')).canManage).toBe(true);
    expect((await call('getSettings', {}, user)).canManage).toBe(false);
    for (const key of ['saveSettings', 'loadDemoDrills', 'clearDemo', 'publishDrill', 'draftDrillFromIncident']) {
      await expect(call(key, { canManage: true, matchThreshold: 42 }, user)).rejects.toThrow('administrator');
    }
    expect((await call('getSettings')).matchThreshold).toBe(60);
    await call('loadDemoDrills');
    expect(await call('listDrills', {}, user)).toHaveLength(3);
  });

  it('rejects excessive or malformed paths before replay and never persists them', async () => {
    await call('loadDemoDrills');
    for (const path of [Array(101).fill('c1a'), 'c1a', [{}], null]) {
      await expect(call('finishAttempt', { drillId: 'DRILL-101', state: { path } })).rejects.toThrow('Invalid attempt');
    }
    expect((await listAttempts()).every(a => a.attemptId.startsWith('demo-'))).toBe(true);
  });

  it('defaults new installations to off and enforces the site switch on matching events', async () => {
    expect((await call('getSettings')).automaticComments).toBe(false);
    createBug(12, summary, { done: true, body: description });
    const event = { issueKey: createBug(13, followUp) };
    await call('saveSettings', { onboarded: true });
    await liveMode(event);
    expect(world.comments).toEqual([]);
    await expect(call('saveSettings', { automaticComments: true }, 'regular')).rejects.toThrow('administrator');
    await expect(call('saveSettings', { automaticComments: 'false' })).rejects.toThrow('automatic Jira comments');
    await call('saveSettings', { automaticComments: true });
    await liveMode(event);
    expect(world.comments).toHaveLength(1);
    await call('saveSettings', { automaticComments: false });
    await liveMode({ issueKey: createBug(14, followUp) });
    expect(world.comments).toHaveLength(1);
  });

  it('keeps new installations off after interrupted initialization or a cold start', async () => {
    world.failHistory = true;
    await expect(call('getSettings')).rejects.toThrow('History unavailable');
    expect(world.history.has('v006_ensure_settings')).toBe(true);
    world.failHistory = false;
    expect((await call('getSettings')).automaticComments).toBe(false);
    expect(world.history.has('v005_create_settings')).toBe(false);
  });

  it('preserves existing installations until an admin disables comments', async () => {
    world.history.add('v005_create_settings');
    world.db.exec("CREATE TABLE settings (k TEXT PRIMARY KEY, v TEXT NOT NULL)");
    expect((await call('getSettings')).automaticComments).toBe(true);
    await call('saveSettings', { matchThreshold: 80 });
    expect((await call('getSettings')).automaticComments).toBe(true);
    await call('saveSettings', { automaticComments: false });
    expect((await call('getSettings')).automaticComments).toBe(false);
  });

  it('does not post from a security-restricted source in the same project', async () => {
    await call('saveSettings', { automaticComments: true });
    const source = createBug(24, summary, { done: true, body: description });
    world.issues.get(source).fields.security = { id: 'restricted' };
    await liveMode({ issueKey: createBug(25, followUp) });
    expect(world.comments).toEqual([]);
  });

  it('turns the judge’s own incident into a drill, then recalls it, with no demo data', async () => {
    expect(await call('listDrills')).toEqual([]);
    const source = createBug(41, summary, { done: true, body: description });
    expect(await call('listIncidentIssues')).toEqual([{ key: source, summary, resolved: true }]);
    expect((await loadIncidentDetails(source)).postmortem).toContain('restarted search-api twice');

    // No AI: the draft is built from the incident's own "Wrong move:" and "Verified fix:" lines.
    const drafted = await call('draftDrillFromIncident', { issueKey: source });
    expect(drafted).toMatchObject({ ok: true, serviceName: 'search-api' });
    const { drillId } = drafted;
    expect(await call('getDrill', { drillId })).toMatchObject({ status: 'draft', sourceIncidentId: source });

    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    const debrief = await play(drillId, ['c1a', 'c2b', 'c3a']);
    expect(debrief.attempt.score).toBe(100);
    expect(debrief.whoToAsk).toEqual(['Judge']);

    const [row] = await call('getReadiness');
    expect(row).toMatchObject({ service: 'search-api' });
    expect(row.responders).toEqual([expect.objectContaining({ ...judge, drilled: true })]);
    expect(JSON.stringify(row)).toContain(drillId);

    await call('saveSettings', { automaticComments: true });
    const next = createBug(42, followUp);
    await liveMode({ issue: { key: next } });
    await liveMode({ issue: { key: next } });
    expect(world.comments).toHaveLength(1);
    expect(world.comments[0].key).toBe(next);
    for (const text of [source, drillId, 'restarted search-api twice', 'products_v41']) {
      expect(world.comments[0].text).not.toContain(text);
    }

    const panel = await call('getIssueMatch', { issueKey: next });
    expect(panel.matches[0]).toMatchObject({ incidentId: source, drillId });
    expect(await matchPastIncident({ symptom: followUp })).toContain(source);
  });

  it('can still preview and publish a draft saved by the retired agent (FD-059)', async () => {
    const source = createBug(45, checkout, { done: true });
    const legacy = {
      ...checkoutDrill, drillId: 'DRILL-121', sourceIncidentId: source, createdBy: 'rovo', status: 'draft',
    };
    expect(await insertDrill(legacy)).toBe(true);
    const [stored] = await call('listDrills');
    expect(validateScenario(stored)).toEqual({ ok: true, errors: [] });
    expect((await play(stored.drillId, ['c1a', 'c2c', 'c3a'])).attempt.score).toBe(100);
    expect(await call('publishDrill', { drillId: stored.drillId })).toEqual({ ok: true });

    const fresh = createBug(46, summary, { done: true, body: description });
    const result = await call('draftDrillFromIncident', { issueKey: fresh });
    expect(result.ok).toBe(true);
    expect(await call('listDrills')).toMatchObject([
      { ...legacy, status: 'published' },
      { drillId: result.drillId, sourceIncidentId: fresh, createdBy: 'template', status: 'draft' },
    ]);
  });

  it('does not count a draft preview as practice once the draft is published (audit 15 Dec)', async () => {
    const source = createBug(43, summary, { done: true, body: description });
    const { drillId } = await call('draftDrillFromIncident', { issueKey: source });

    // A reviewer previews the draft with a perfect run, then publishes it.
    expect((await play(drillId, ['c1a', 'c2b', 'c3a'])).attempt.score).toBe(100);
    expect(await listAttempts()).toEqual([]);
    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });

    // A separate preview tab submitted the same draft path after publication.
    const late = await call('finishAttempt', { drillId, state: { path: ['c1a','c2b','c3a'] }, preview: true });
    expect(late.attempt.score).toBe(100);
    expect(await listAttempts()).toEqual([]);

    const [before] = await call('getReadiness');
    expect(before.responders).toEqual([expect.objectContaining({ ...judge, drilled: false })]);
    expect(before.lastDrillAt).toBeNull();

    // A play after publication is practice and counts.
    await play(drillId, ['c1a', 'c2b', 'c3a']);
    const [after] = await call('getReadiness');
    expect(after.responders).toEqual([expect.objectContaining({ ...judge, drilled: true })]);
  });

  it('still returns the saved result when the optional contact lookup fails', async () => {
    const source = createBug(43, summary, { done: true, body: description });
    const draft = await call('draftDrillFromIncident', { issueKey: source });
    await call('publishDrill', draft);
    world.db.exec('DROP TABLE settings'); // contact lookup needs settings, direct issue access does not
    const result = await play(draft.drillId, ['c1a', 'c2b', 'c3a']);
    expect(result).toMatchObject({ contactsUnavailable: true, whoToAsk: [], attempt: { score: 100 } });
    expect(await listAttempts()).toHaveLength(1);
  });

  it('refuses to publish a draft that fails validation, whoever calls the resolver (audit 15 Dec)', async () => {
    const source = createBug(44, checkout, { done: true });
    const broken = {
      ...checkoutDrill, drillId: 'DRILL-130', sourceIncidentId: source, createdBy: 'human', status: 'draft',
      targetMttrMinutes: 90,
    };
    expect(await insertDrill(broken)).toBe(true);

    const result = await call('publishDrill', { drillId: 'DRILL-130' });
    expect(result).toMatchObject({ ok: false, errors: [expect.stringContaining('targetMttrMinutes')] });
    expect(await call('getDrill', { drillId: 'DRILL-130' })).toMatchObject({ status: 'draft' });
    expect(await call('publishDrill', { drillId: 'DRILL-999' })).toEqual({ ok: false });
    expect(await call('publishDrill', {})).toEqual({ ok: false });
  });

  it('keeps the Library working when one stored drill cannot be read (audit 15 Dec)', async () => {
    await call('loadDemoDrills');
    world.db.prepare(
      "INSERT INTO drills (drill_id, title, service, source_id, status, created_by, json, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run('DRILL-131', 'Broken', 'checkout-api', 'INC-1', 'published', 'human', '{not json', '2026-12-15T00:00:00Z');

    expect((await call('listDrills')).map((d) => d.drillId)).toEqual(['DRILL-101', 'DRILL-102', 'DRILL-103']);
    await expect(call('getDrill', { drillId: 'DRILL-131' })).rejects.toThrow("Drill 'DRILL-131' not found.");
    expect((await call('getReadiness')).length).toBeGreaterThan(0);
  });

  it.each([
    ['Resolved by: Casey', 'Verified fix:'],
    ['Verified fix: Restart search-api.', 'distinct action'],
  ])('refuses unclear guidance without saving any drill or snapshot (%s)', async (line, reason) => {
    const source = createBug(48, summary, { done: true, body: `Wrong move: Restart search-api.\n${line}` });
    expect(await call('draftDrillFromIncident', { issueKey: source })).toMatchObject({
      ok: false, errors: [expect.stringContaining(reason)],
    });
    expect(await call('listDrills')).toEqual([]);
    expect(await getIncident(source)).toBeNull();

    // The same person can correct the source issue and retry immediately.
    world.issues.get(source).fields.description = textToAdf(
      'Wrong move: Restart search-api.\nResolved by: Casey\nVerified fix: Restore the index.',
    );
    const corrected = await call('draftDrillFromIncident', { issueKey: source });
    expect(corrected.ok).toBe(true);
    expect(await call('listDrills')).toMatchObject([{
      drillId: corrected.drillId, verifiedFixSummary: 'Restore the index.', status: 'draft',
    }]);
  });

  it('uses a linked postmortem in Judge and stays Jira-only in Marketplace (FD-059)', async () => {
    const source = createBug(47, 'Promo cache lag', { done: true });
    const site = 'https://test.atlassian.net';
    world.links.set(source, [{ object: { url: `${site}/wiki/spaces/OPS/pages/875/Review` } }]);
    world.confluence.mockResolvedValue({
      ok: true,
      json: async () => ({
        _links: { base: `${site}/wiki` },
        results: [{
          id: '875', title: 'Postmortem',
          body: { storage: { value: '<p>Wrong move: Clear every cache.</p><p>Verified fix: Restore the index.</p><p>Services: promo-api.</p>' } },
        }],
      }),
    });
    const result = await call('draftDrillFromIncident', { issueKey: source });
    if (!isJudgeEdition()) {
      expect(world.confluence).not.toHaveBeenCalled();
      expect(result).toMatchObject({ ok: false, errors: [expect.stringContaining('Wrong move:'), expect.stringContaining('Verified fix:')] });
      expect(await call('listDrills')).toEqual([]);
      return;
    }
    expect(world.confluence).toHaveBeenCalledWith(expect.stringContaining('id in (875)'), judge.accountId);
    expect(result).toMatchObject({ ok: true, serviceName: 'promo-api' });
    expect(await call('getDrill', { drillId: result.drillId })).toMatchObject({
      sourceIncidentId: source, createdBy: 'template', status: 'draft',
      alert: { text: 'Promo cache lag' },
      verifiedFixSummary: 'Restore the index.', doNotRepeatWarning: expect.stringContaining('Clear every cache.'),
    });
    expect(await call('publishDrill', result)).toEqual({ ok: true });
    const destination = { kind: 'postmortem', drillId: result.drillId };
    expect(await call('resolveSource', destination)).toEqual({ kind: 'page', id: '875' });
    world.confluence.mockResolvedValue({ ok: false, status: 403 });
    expect(await call('resolveSource', destination)).toBeNull();
    expect(await call('listDrills')).toEqual([]);
    await expect(call('getDrill', result)).rejects.toThrow('not found');
    expect(await getRunbook({ serviceName: 'promo-api' })).not.toContain('Restore the index.');
  });

  it('keeps retired Jira guidance out of MCP after linked page access is lost', async () => {
    const key = createBug(110, summary, { done: true, body: description });
    const draft = await call('draftDrillFromIncident', { issueKey: key });
    await call('publishDrill', draft);
    await call('retireDrill', draft);
    const row = world.db.prepare('SELECT json FROM drills WHERE drill_id = ?').get(draft.drillId);
    world.db.prepare('UPDATE drills SET json = ? WHERE drill_id = ?')
      .run(JSON.stringify({ ...JSON.parse(row.json), sourcePageId: '875' }), draft.drillId);
    world.confluence.mockResolvedValue({ ok: false, status: 403 });
    expect(await getRunbook({ serviceName: 'search-api' })).not.toContain('products_v41');
    expect(actionData(await matchPastIncident({ symptom: followUp }))).toEqual([]);
  });

  it('refuses unresolved and unmarked sources even when the caller can administer Jira', async () => {
    const issueKey = createBug(92, summary, { body: description });
    expect(await call('draftDrillFromIncident', { issueKey })).toMatchObject({ ok: false, errors: [expect.stringContaining('Done')] });
    const fields = world.issues.get(issueKey).fields;
    fields.status.statusCategory.key = 'done';
    fields.labels = [];
    expect(await call('draftDrillFromIncident', { issueKey })).toMatchObject({ ok: false });
    expect(await call('listDrills')).toEqual([]);
  });

  it('rechecks publication eligibility after a source reopens or loses its incident label', async () => {
    const issueKey = createBug(93, summary, { done: true, body: description });
    const fields = world.issues.get(issueKey).fields;
    expect(await call('getIssueMatch', { issueKey })).toMatchObject({ isIncident: true, isResolved: true });
    const draft = await call('draftDrillFromIncident', { issueKey });
    expect(draft.ok).toBe(true);
    fields.status.statusCategory.key = 'new';
    expect(await call('getIssueMatch', { issueKey })).toMatchObject({ isResolved: false });
    expect(await call('publishDrill', draft)).toMatchObject({ ok: false });
    fields.status.statusCategory.key = 'done';
    fields.labels = [];
    expect(await call('publishDrill', draft)).toMatchObject({ ok: false });
    expect(await call('getDrill', draft)).toMatchObject({ status: 'draft' });
    fields.labels = ['incident'];
    expect(await call('publishDrill', draft)).toEqual({ ok: true });
  });

  it('keeps a user-authored draft from a sample incident after clearing fixtures', async () => {
    await call('loadDemoDrills');
    const { drillId } = await call('draftDrillFromIncident', { issueKey: 'INC-204' });
    expect(world.confluence).not.toHaveBeenCalled();
    await call('clearDemo');
    expect(await call('listDrills')).toMatchObject([{ drillId, status: 'draft', createdBy: 'template' }]);
    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    expect(await call('getDrill', { drillId })).toMatchObject({ status: 'published' });
  });

  it('filters drafts, published drills and cached Jira sources per user (FD-025 / FD-033)', async () => {
    world.projectReaders.set('PRIVATE', new Set([judge.accountId]));
    const source = createBug(43, summary, { project: 'PRIVATE', done: true, body: description });
    const next = createBug(44, followUp);
    const draft = await call('draftDrillFromIncident', { issueKey: source });
    expect(draft.ok).toBe(true);
    const { drillId } = draft;
    expect(await getIncident(source)).toMatchObject({ id: source, isDemo: false });

    const other = 'player-2';
    expect(await call('listDrills', {}, other)).toEqual([]);
    expect(await call('publishDrill', { drillId }, other)).toEqual({ ok: false });
    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    expect(await call('listIncidentIssues')).toContainEqual(expect.objectContaining({ key: source }));
    expect((await call('getIssueMatch', { issueKey: next })).matches[0]).toMatchObject({ incidentId: source, drillId });
    expect(await matchPastIncident({ symptom: followUp })).toContain(source);
    expect((await call('getReadiness'))[0].responders).toMatchObject([judge]);

    await caller.run(other, async () => {
      expect(await call('listIncidentIssues')).toMatchObject([{ key: next }]);
      expect(await loadIncidentDetails(source)).toBeNull();
      expect(await call('getIssueMatch', { issueKey: next })).toEqual({ isIncident: true, isResolved: false, matches: [] });
      const result = await matchPastIncident({ symptom: followUp });
      expect(result).toContain('No past incident matches');
      for (const hidden of [source, drillId, 'products_v41', judge.displayName]) {
        expect(result).not.toContain(hidden);
      }
      expect(await call('getReadiness')).toEqual([]);
      expect(await call('draftDrillFromIncident', { issueKey: source })).toMatchObject({
        ok: false, errors: [expect.stringContaining('cannot open it in Jira')],
      });
      expect(await call('listDrills')).toEqual([]);
      for (const key of ['getDrill', 'startAttempt', 'choose', 'finishAttempt']) {
        await expect(call(key, { drillId, state: { path: [] } })).rejects.toThrow('not found');
      }
      expect(await getRunbook({ serviceName: 'search-api' })).not.toContain('products_v41');
    });
  });

  it('plays the demo, then clears it without touching the judge’s own drill', async () => {
    await call('loadDemoDrills');
    await call('loadDemoDrills');
    expect(await call('listDrills')).toHaveLength(3);
    expect((await play('DRILL-101', ['c1b', 'c2a', 'c3a'])).attempt.score).toBe(55);
    expect((await play('DRILL-101', ['c1a', 'c2c', 'c3a'])).attempt.score).toBe(100);

    await call('saveSettings', { automaticComments: true });
    const issue = createBug(50, checkout);
    // The incident panel is operational, even when training data is enabled.
    expect((await call('getIssueMatch', { issueKey: issue })).matches).toEqual([]);
    await liveMode({ issue: { key: issue } });
    expect(world.comments).toHaveLength(0);

    const source = createBug(51, summary, { done: true, body: description });
    const { drillId } = await call('draftDrillFromIncident', { issueKey: source });
    await call('clearDemo');
    expect((await call('listDrills')).map((d) => d.drillId)).toEqual([drillId]);
    expect(await matchPastIncident({ symptom: checkout })).not.toContain('INC-204');
  });

  it('caps repeat attempt writes per account and keeps the best and newest rows', async () => {
    await call('loadDemoDrills');
    const before = (await listAttempts({ drillIds: ['DRILL-101'] })).length;
    // 30 stored plays fill the 10-minute window; the 31st still returns a debrief but is not stored.
    for (let i = 0; i < 30; i += 1) await play('DRILL-101', ['c1b', 'c2a', 'c3a'], 'looper');
    const capped = await play('DRILL-101', ['c1a', 'c2c', 'c3a'], 'looper');
    expect(capped.attempt.score).toBe(100);
    const rows = (await listAttempts({ drillIds: ['DRILL-101'] })).filter(a => a.accountId === 'looper');
    expect(rows).toHaveLength(30);
    expect(rows.every(a => a.score === 55)).toBe(true);
    // Another person is not affected by the looper's cap.
    expect((await play('DRILL-101', ['c1a', 'c2c', 'c3a'], 'player-2')).attempt.score).toBe(100);
    expect((await listAttempts({ drillIds: ['DRILL-101'] })).length).toBe(before + 31);
  });

  it('refuses a draft if Jira access is lost between reading the issue and saving (FD-033)', async () => {
    const source = createBug(58, summary, { done: true, body: description });
    const readers = new Set([judge.accountId]);
    world.projectReaders.set('OPS', readers);
    world.afterIssueRead = () => readers.delete(judge.accountId);

    expect(await call('draftDrillFromIncident', { issueKey: source })).toMatchObject({
      ok: false, errors: [expect.stringContaining('cannot open it in Jira')],
    });
    expect(readers.size).toBe(0);
    expect(await call('listDrills')).toEqual([]);
    expect(await getIncident(source)).toBeNull();
  });

  it('returns the correct draft to each person when resolver saves collide (FD-033)', async () => {
    world.projectReaders.set('PRIVATE', new Set([judge.accountId]));
    const first = createBug(59, 'Search A', { project: 'PRIVATE', done: true, body: description });
    const second = createBug(60, 'Search B', { done: true, body: description.replace('products_v41', 'products_v42') });
    const [a, b] = await Promise.all([
      call('draftDrillFromIncident', { issueKey: first }, judge.accountId),
      call('draftDrillFromIncident', { issueKey: second }, 'player-2'),
    ]);
    expect(a).toMatchObject({ ok: true, title: 'Search A' });
    expect(b).toMatchObject({ ok: true, title: 'Search B' });
    // Prove the duplicate-key retry ran, even if two serialized requests would also have passed.
    expect(world.drillCollisions).toBeGreaterThan(0);
    expect(a.drillId).not.toBe(b.drillId);
    const saved = await call('listDrills');
    expect(saved).toHaveLength(2);
    for (const [reply, source, marker] of [[a, first, 'products_v41'], [b, second, 'products_v42']]) {
      expect(saved.find((d) => d.drillId === reply.drillId)).toMatchObject({
        sourceIncidentId: source, title: reply.title, status: 'draft', createdBy: 'template',
        verifiedFixSummary: expect.stringContaining(marker),
      });
    }
  });

  it.each([false, true])('uses each caller’s Jira access on one installation (demo=%s)', async (demo) => {
    if (demo) await call('loadDemoDrills');
    const symptom = 'WarehouseSyncError warehouse-sync';
    const serviceName = 'warehouse-sync';
    const source = createBug(52, symptom, { project: 'WAREHOUSE', done: true, body: 'Fix: Reset the warehouse cursor.' });
    world.projectReaders.set('WAREHOUSE', new Set([judge.accountId]));
    const follow = createBug(53, symptom);
    const draft = {
      ...checkoutDrill, serviceName, services: [...checkoutDrill.services, { name: serviceName, dependsOn: [] }],
      verifiedFixSummary: 'Check the published warehouse manual.',
    };
    const { drillId } = await saveDraftScenario(source, draft, 'template');
    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    expect(await getIncident(source)).toMatchObject({ verifiedFix: 'Reset the warehouse cursor.' });
    expect((await loadIncidentDetails(source)).postmortem).toContain('Reset the warehouse cursor.');
    expect(actionData(await matchPastIncident({ symptom }))[0]).toMatchObject({ incidentId: source, drillId });
    expect((await call('getIssueMatch', { issueKey: follow })).matches[0].incidentId).toBe(source);
    expect(await getRunbook({ serviceName })).toContain('Reset the warehouse cursor.');
    expect((await call('getReadiness', { service: serviceName }))[0].responders).toMatchObject([judge]);

    // Neither a drill nor the SQL snapshot
    // grants the next user access to the issue, its private fix or its assignee.
    await caller.run('judge-2', async () => {
      expect(await call('listIncidentIssues')).toEqual([{ key: follow, summary: symptom, resolved: false }]);
      expect(await loadIncidentDetails(source)).toBeNull();
      expect(await call('draftDrillFromIncident', { issueKey: source })).toMatchObject({
        ok: false, errors: [expect.stringContaining('cannot open')],
      });
      expect(await saveDraftScenario(source, draft, 'template')).toMatchObject({
        ok: false, errors: [expect.stringContaining('cannot open')],
      });
      expect(await call('listDrills', { status: 'draft' })).toEqual([]);
      expect(actionData(await matchPastIncident({ symptom }))).toEqual([]);
      const panel = await call('getIssueMatch', { issueKey: follow });
      expect(panel.isIncident).toBe(true);
      expect(panel.matches.map((m) => m.incidentId)).not.toContain(source);
      const runbook = await getRunbook({ serviceName });
      expect(runbook).not.toContain(draft.verifiedFixSummary);
      expect(runbook).not.toContain('Reset the warehouse cursor.');
      expect((await call('getReadiness', { service: serviceName }))[0].responders).toEqual([]);
    });
    expect((await loadIncidentDetails(source)).incident.drillId).toBe(drillId);
  });

  it.each([429, 503])('reports Jira search failures without falling back to samples (%s)', async status => {
    const key = createBug(80, followUp);
    await call('loadDemoDrills');
    world.searchFailure = status;
    for (const operation of ['listIncidentIssues', 'getIssueMatch', 'getReadiness']) {
      await expect(call(operation, { issueKey: key })).rejects.toThrow('Jira search is unavailable');
    }
    world.searchFailure = 0;
    expect(await call('listIncidentIssues')).toMatchObject([{ key }]);
  });

  it('retires a live version without resurrecting guidance or erasing attempts', async () => {
    const source = createBug(96, summary, { done: true, body: description });
    const first = await call('draftDrillFromIncident', { issueKey: source });
    expect(await call('publishDrill', first)).toEqual({ ok: true });
    await play(first.drillId, ['c1a', 'c2b', 'c3a']);
    const second = await call('draftDrillFromIncident', { issueKey: source });
    expect(await call('retireDrill', second)).toEqual({ ok: false });
    await expect(call('retireDrill', first, 'regular')).rejects.toThrow('administrator');
    expect(await call('publishDrill', second)).toEqual({ ok: true });
    await expect(call('startAttempt', first)).rejects.toThrow('not found');
    expect((await call('listDrills')).map(d => d.drillId)).toEqual([second.drillId]);
    const inProgress = await call('startAttempt', second);
    const results = await Promise.all([call('retireDrill', second), call('retireDrill', second)]);
    expect(results.filter(r => r.ok)).toHaveLength(1);
    expect(await call('publishDrill', second)).toMatchObject({ ok: false });
    await expect(call('finishAttempt', { ...second, state: inProgress })).rejects.toThrow('not found');
    await expect(call('listDrills', { status: 'retired' }, 'regular')).rejects.toThrow('administrator');
    expect(await call('listDrills', { status: 'retired' })).toMatchObject([
      { drillId: first.drillId, superseded: true }, { drillId: second.drillId, retiredAt: expect.any(String) },
    ]);
    expect(await call('listDrills')).toEqual([]);
    expect(await call('getReadiness')).toEqual([]);
    expect(await listAttempts()).toHaveLength(1);
    const issueKey = createBug(97, followUp);
    expect((await call('getIssueMatch', { issueKey })).matches).toEqual([]);
    expect(actionData(await matchPastIncident({ symptom: followUp }))).toEqual([]);
    expect(await getRunbook({ serviceName: 'search-api' })).not.toContain('products_v41');
    await call('saveSettings', { automaticComments: true });
    await liveMode({ issueKey });
    expect(world.comments).toEqual([]);
    const third = await call('draftDrillFromIncident', { issueKey: source });
    expect(await call('publishDrill', third)).toEqual({ ok: true });
    expect((await call('getIssueMatch', { issueKey })).matches[0].drillId).toBe(third.drillId);
  });

  it('links a runbook only to an exact accessible page in the Judge edition', async () => {
    const source = createBug(112, summary, { done: true, body: description });
    const draft = await saveDraftScenario(source, { ...checkoutDrill, runbookRef: 'Database recovery' }, 'template');
    const target = { kind: 'runbook', drillId: draft.drillId };
    const page = title => ({ ok: true, json: async () => ({ results: [{ id: '812', title }] }) });
    world.confluence.mockResolvedValue(page('Database recovery notes'));
    expect(await call('resolveSource', target)).toBeNull();
    world.confluence.mockResolvedValue(page('Database recovery'));
    expect(await call('resolveSource', target)).toEqual(isJudgeEdition() ? { kind: 'page', id: '812' } : null);
    if (!isJudgeEdition()) expect(world.confluence).not.toHaveBeenCalled();
  });

  it('resolves only currently visible incident destinations', async () => {
    const issueKey = createBug(98, summary, { done: true, body: description });
    const request = { kind: 'issue', issueKey };
    expect(await call('resolveSource', request)).toEqual({ kind: 'issue', id: issueKey });
    expect(await call('resolveSource', { ...request, issueKey: '/browse/OPS-1' })).toBeNull();
    world.projectReaders.set('OPS', new Set());
    expect(await call('resolveSource', request)).toBeNull();
  });

  it('switches incident guidance only when a replacement is published (FD-025 / FD-033)', async () => {
    const source = createBug(70, checkout, { done: true });
    const serviceName = checkoutDrill.serviceName;
    async function propose(version) {
      const guidance = {
        verifiedFixSummary: `Use the retry settings from revision ${version}.`,
        doNotRepeatWarning: `Avoid the deprecated configuration ${version}.`,
        runbookRef: `Checkout manual ${version}`,
      };
      const result = await saveDraftScenario(source, { ...checkoutDrill, ...guidance }, 'template');
      expect(result.ok).toBe(true);
      return { drillId: result.drillId, ...guidance };
    }

    await call('saveSettings', { automaticComments: true });
    async function checkGuidance(id, current, pending) {
      const issueKey = createBug(id, checkout);
      const details = await loadIncidentDetails(source);
      const matches = await matchPastIncident({ symptom: checkout });
      const panel = await call('getIssueMatch', { issueKey });
      const runbook = await getRunbook({ serviceName });
      await liveMode({ issue: { key: issueKey } });
      const comments = world.comments.filter((c) => c.key === issueKey);
      expect(comments).toHaveLength(1);
      expect(comments[0].text).not.toContain(source);
      const { incident } = details;
      expect(incident.id).toBe(source);
      for (const item of [incident, actionData(matches)[0], panel.matches[0]]) {
        expect(item.drillId).toBe(current?.drillId);
        expect(item.verifiedFix).toBe(current?.verifiedFixSummary ?? '');
        expect(item.trap).toBe(current?.doNotRepeatWarning ?? '');
        expect(item.runbookRef).toBe(current?.runbookRef);
      }
      if (pending) {
        for (const output of [JSON.stringify(details), matches, JSON.stringify(panel), runbook, comments[0].text]) {
          for (const value of Object.values(pending)) expect(output).not.toContain(value);
        }
      }
      const advice = actionData(runbook);
      if (!current) {
        expect(advice).toEqual({ service: serviceName, verifiedSteps: [], knownTraps: [] });
        return;
      }
      for (const value of Object.values(current)) expect(comments[0].text).not.toContain(value);
      expect(advice.runbookRef).toBe(current.runbookRef);
      expect(advice.verifiedSteps).toEqual([current.verifiedFixSummary]);
      expect(advice.knownTraps).toEqual([current.doNotRepeatWarning]);
    }

    const first = await propose('A');
    await checkGuidance(71, null, first);
    expect(await call('publishDrill', { drillId: first.drillId })).toEqual({ ok: true });
    await checkGuidance(72, first);
    const replacement = await propose('B');
    await checkGuidance(73, first, replacement);
    expect(await call('publishDrill', { drillId: replacement.drillId })).toEqual({ ok: true });
    await checkGuidance(74, replacement);
  });

  it('does not restore withdrawn Jira guidance via the published drill in a runbook', async () => {
    const { serviceName, verifiedFixSummary, doNotRepeatWarning } = checkoutDrill;
    const source = createBug(75, checkout, {
      done: true, body: `Fix: ${verifiedFixSummary}\nTrap: ${doNotRepeatWarning}`,
    });
    const { drillId } = await saveDraftScenario(source, checkoutDrill, 'template');
    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    expect(actionData(await getRunbook({ serviceName }))).toMatchObject({
      verifiedSteps: [verifiedFixSummary], knownTraps: [doNotRepeatWarning],
    });
    world.issues.get(source).fields.description = null;
    expect((await loadIncidentDetails(source)).incident).toMatchObject({
      drillId, verifiedFix: '', trap: '',
    });
    expect(actionData(await getRunbook({ serviceName }))).toMatchObject({ verifiedSteps: [], knownTraps: [] });
  });

  it('rebuilds from the current incident and switches inferred service only after publication', async () => {
    const source = createBug(76, summary, { done: true, body: description });
    const first = await call('draftDrillFromIncident', { issueKey: source });
    expect(first).toMatchObject({ ok: true, serviceName: 'search-api' });
    expect(await call('publishDrill', first)).toEqual({ ok: true });

    world.issues.get(source).fields.description = textToAdf([
      'Services: index-worker depends on product-db.',
      'Mistake: Rebuilt the wrong shard.',
      'Resolution: Resume the worker at the last checkpoint.',
    ].join('\n'));
    const second = await call('draftDrillFromIncident', { issueKey: source });
    expect(second).toMatchObject({ ok: true, serviceName: 'index-worker' });
    expect(await call('getDrill', second)).toMatchObject({
      status: 'draft', createdBy: 'template',
      verifiedFixSummary: 'Resume the worker at the last checkpoint.',
      doNotRepeatWarning: 'Do not repeat this: Rebuilt the wrong shard.',
    });
    const match = async () => actionData(await matchPastIncident({ symptom: summary }))[0];
    expect(await match()).toMatchObject({ service: 'search-api', drillId: first.drillId });
    expect(await call('publishDrill', second)).toEqual({ ok: true });
    expect(await match()).toMatchObject({
      service: 'index-worker', drillId: second.drillId, verifiedFix: 'Resume the worker at the last checkpoint.',
    });
  });

  it('refuses a replacement when the source no longer contains the required guidance', async () => {
    const source = createBug(77, summary, { done: true, body: description });
    const first = await call('draftDrillFromIncident', { issueKey: source });
    expect(await call('publishDrill', first)).toEqual({ ok: true });
    world.issues.get(source).fields.description = null;
    const result = await call('draftDrillFromIncident', { issueKey: source });
    expect(result).toMatchObject({
      ok: false, errors: [expect.stringContaining('Wrong move:'), expect.stringContaining('Verified fix:')],
    });
    expect(await call('listDrills', { status: 'draft' })).toEqual([]);
    expect((await loadIncidentDetails(source)).incident).toMatchObject({ trap: '', verifiedFix: '' });
  });

  it('keeps concurrent Turn into drill requests paired with their own visible source', async () => {
    const first = createBug(78, 'Inventory cursor drift', { project: 'PRIVATE', done: true, body: description });
    const second = createBug(79, 'Missing product index', { done: true, body: description });
    world.projectReaders.set('PRIVATE', new Set([judge.accountId]));
    const [a, denied, b] = await Promise.all([
      call('draftDrillFromIncident', { issueKey: first }),
      call('draftDrillFromIncident', { issueKey: first }, 'judge-2'),
      call('draftDrillFromIncident', { issueKey: second }, 'judge-2'),
    ]);
    expect(denied).toMatchObject({ ok: false, errors: [expect.stringContaining('cannot open')] });
    expect(a).toMatchObject({ ok: true, title: 'Inventory cursor drift' });
    expect(b).toMatchObject({ ok: true, title: 'Missing product index' });
    expect(a.drillId).not.toBe(b.drillId);
    expect(await call('listDrills')).toHaveLength(2);
    for (const [reply, key] of [[a, first], [b, second]]) {
      expect(await call('getDrill', reply)).toMatchObject({ sourceIncidentId: key, title: reply.title, status: 'draft' });
    }
  });

  it('keeps every authorised draft when users save simultaneously', async () => {
    const source = createBug(60, summary, { done: true, body: description });
    const restricted = createBug(59, summary, { project: 'PRIVATE', done: true });
    world.projectReaders.set('PRIVATE', new Set([judge.accountId]));
    const titles = ['Draft A', 'Draft B', 'Draft C'];
    const save = (issueKey, title) => saveDraftScenario(issueKey, { ...checkoutDrill, title }, 'template');
    const [denied, ...replies] = await Promise.all([
      caller.run('judge-2', () => save(restricted, 'Denied')),
      save(source, titles[0]),
      caller.run('judge-2', () => save(source, titles[1])),
      save(source, titles[2]),
    ]);
    expect(denied.ok).toBe(false);
    expect(await getIncident(restricted)).toBeNull();

    const saved = (await call('listDrills')).map((d) => [d.drillId, d.title]);
    expect(saved.map(([, title]) => title).sort()).toEqual(titles);
    // Each reply names the drill that really holds that draft.
    expect(new Map(replies.map((reply, i) => [reply.drillId, titles[i]]))).toEqual(new Map(saved));
  });

  it('posts one comment when Jira delivers the same event twice at once', async () => {
    createBug(60, summary, { done: true, body: description });
    await call('saveSettings', { automaticComments: true });
    const event = { issue: { key: createBug(61, followUp) } };
    await Promise.all([liveMode(event), liveMode(event), liveMode(event)]);
    expect(world.comments).toHaveLength(1);
  });

  it('can still comment later when Jira refuses the first attempt', async () => {
    createBug(60, summary, { done: true, body: description });
    await call('saveSettings', { automaticComments: true });
    const event = { issue: { key: createBug(62, followUp) } };
    world.commentStatus = 503;
    await liveMode(event);
    expect(world.comments).toHaveLength(0);
    world.commentStatus = 200;
    await liveMode(event);
    expect(world.comments).toHaveLength(1);
  });

  it('reports a database failure instead of treating it as a taken ID', async () => {
    await call('listDrills'); // Runs the migrations.
    world.db.exec('DROP TABLE drills; DROP TABLE live_comments');
    await expect(insertDrill(checkoutDrill)).rejects.toThrow('no such table');
    await expect(claimLiveComment('OPS-1', 'INC-204')).rejects.toThrow('no such table');
  });

  it('saves settings within their limits and ignores values it cannot use', async () => {
    expect(await call('getSettings')).toMatchObject({
      demoMode: false, matchThreshold: 60, incidentIssueType: 'Incident', incidentLabel: 'incident',
      onboarded: false, issueTypeExists: false, availableIssueTypes: ['Bug', 'Task'], appId: 'app/test',
    });

    expect(await call('saveSettings', {
      matchThreshold: 12, incidentIssueType: '  bug ', incidentLabel: ' sev ', onboarded: true,
    })).toEqual({ ok: true });
    expect(await call('getSettings')).toMatchObject({
      matchThreshold: 40, incidentIssueType: 'bug', incidentLabel: 'sev', onboarded: true,
      issueTypeExists: true,
    });

    await call('saveSettings', { matchThreshold: 500 });
    expect((await call('getSettings')).matchThreshold).toBe(90);
    await call('saveSettings', { matchThreshold: 66.6 });
    expect((await call('getSettings')).matchThreshold).toBe(67);

    // Blank text, a threshold that is not a number and values of the wrong type change nothing.
    await call('saveSettings', {
      matchThreshold: Number.NaN, incidentIssueType: '   ', incidentLabel: '', demoMode: 'yes', onboarded: 1,
    });
    expect(await call('getSettings')).toMatchObject({
      matchThreshold: 67, incidentIssueType: 'bug', incidentLabel: 'sev', demoMode: false, onboarded: true,
    });
  });

  it('tells the UI where it is running and whether demo mode is on', async () => {
    const context = (extension) => resolver(
      { call: { functionKey: 'getContextInfo', payload: {} },
        context: { cloudId: 'cloud-1', moduleKey: 'firedrill-panel', extension } },
      { principal: { accountId: judge.accountId } });
    expect(await context({ issue: { key: 'OPS-7' }, project: { key: 'OPS' } })).toEqual({
      moduleKey: 'firedrill-panel', issueKey: 'OPS-7', projectKey: 'OPS', appId: 'app/test',
      isJudgeEdition: isJudgeEdition(), demoMode: false,
    });
    await call('saveSettings', { demoMode: true });
    expect((await call('getSettings')).demoMode).toBe(false);
    await call('loadDemoDrills');
    const bare = await context(undefined);
    expect(bare).toMatchObject({ moduleKey: 'firedrill-panel', demoMode: true });
    expect(bare.issueKey ?? null).toBeNull();
    expect(bare.projectKey ?? null).toBeNull();
  });

  it('refuses to play a drill that does not exist or an attempt that has not finished', async () => {
    for (const functionKey of ['getDrill', 'startAttempt', 'choose', 'finishAttempt']) {
      await expect(call(functionKey, { drillId: 'DRILL-404', state: { path: [] }, choiceId: 'c1a' }))
        .rejects.toThrow("Drill 'DRILL-404' not found.");
    }
    await call('loadDemoDrills');
    const seeded = (await listAttempts()).length;
    let state = await call('startAttempt', { drillId: 'DRILL-101' });
    state = await call('choose', { drillId: 'DRILL-101', state, choiceId: 'c1a' });
    await expect(call('finishAttempt', { drillId: 'DRILL-101', state }))
      .rejects.toThrow('Drill attempt is not yet resolved.');
    expect(await listAttempts()).toHaveLength(seeded);
  });

  it('lists demo incidents only while demo mode is on and Jira has none', async () => {
    expect(await call('listIncidentIssues')).toEqual([]);
    await call('loadDemoDrills'); // Saves the demo incidents and turns demo mode on.
    const demo = await call('listIncidentIssues');
    expect(demo.length).toBeGreaterThan(0);
    expect(demo.every((i) => i.resolved === true && typeof i.key === 'string' && i.summary)).toBe(true);

    await call('saveSettings', { demoMode: false });
    expect((await call('getSettings')).demoMode).toBe(true);
    await call('clearDemo');
    expect(await call('listIncidentIssues')).toEqual([]);

    // Real Jira incidents always win over the demo list.
    await call('loadDemoDrills');
    const source = createBug(70, summary, { done: true, body: description });
    expect(await call('listIncidentIssues')).toEqual([{ key: source, summary, resolved: true }]);
  });

  describe('weekly personal data report', () => {
    const DAY = 24 * 60 * 60 * 1000;
    const start = Date.parse('2026-12-14T10:00:00.000Z');
    const at = (days) => vi.setSystemTime(start + days * DAY);
    const winning = ['c1a', 'c2c', 'c3a'];

    beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); at(0); world.report = vi.fn(async () => []); });
    afterEach(() => { vi.useRealTimers(); });

    it('reports each real player once a week, dated from their oldest attempt', async () => {
      await call('loadDemoDrills');
      await play('DRILL-101', winning);
      at(1);
      await play('DRILL-101', winning);
      await play('DRILL-101', winning, 'player-2');
      await play('DRILL-101', winning, 'unknown');

      await privacyReport();
      await privacyReport();
      at(7.9);
      await privacyReport();
      expect(world.report).toHaveBeenCalledTimes(1);
      const [accounts] = world.report.mock.calls[0];
      expect(accounts).toHaveLength(2);
      expect(accounts).toEqual(expect.arrayContaining([
        { accountId: 'judge-1', updatedAt: '2026-12-14T10:00:00.000Z' },
        { accountId: 'player-2', updatedAt: '2026-12-15T10:00:00.000Z' },
      ]));

      at(8);
      await privacyReport();
      expect(world.report).toHaveBeenCalledTimes(2);
    });

    it('erases the attempts of closed accounts only', async () => {
      await call('loadDemoDrills');
      const demo = (await listAttempts()).length;
      await play('DRILL-101', winning);
      await play('DRILL-101', winning, 'player-2');
      world.report = vi.fn(async () => [
        { accountId: 'player-2', status: 'closed' }, { accountId: 'judge-1', status: 'updated' },
      ]);

      await privacyReport();
      const left = await listAttempts();
      expect(left).toHaveLength(demo + 1);
      expect(left.map((a) => a.accountId)).toContain('judge-1');
      expect(left.map((a) => a.accountId)).not.toContain('player-2');
    });

    it('tries again the next day when Atlassian cannot take the report', async () => {
      const log = vi.spyOn(console, 'error').mockImplementation(() => {});
      await call('loadDemoDrills');
      await play('DRILL-101', winning);
      world.report = vi.fn().mockRejectedValueOnce({ status: 503 }).mockResolvedValue([]);
      await privacyReport();
      expect(log).toHaveBeenCalledWith('firedrill-privacy-report failed:', 503);
      at(1);
      await privacyReport();
      expect(world.report).toHaveBeenCalledTimes(2);
      log.mockRestore();
    });

    it('sends nothing without players, and erases names saved by older versions', async () => {
      await call('loadDemoDrills');
      const person = [{ accountId: 'acc-9', displayName: 'Real Person' }];
      await upsertIncident({
        id: 'OPS-1', jiraIssueKey: 'OPS-1', service: 'search-api', title: 'Old', symptoms: 'Old', trap: '',
        verifiedFix: '', resolvedBy: person, occurredAt: '2026-12-01T00:00:00Z', isDemo: false,
      });
      await privacyReport();
      expect(world.report).not.toHaveBeenCalled();
      expect((await getIncident('OPS-1')).resolvedBy).toEqual([]);
      expect((await getIncident('INC-204')).resolvedBy).not.toEqual([]);
    });
  });

  describe('Phase 0 hardening (FX-001, FX-002, FX-003, FX-005, FX-006)', () => {
    it('FX-001: deduplicates retried finishAttempt per caller without cross-user collision', async () => {
      await call('loadDemoDrills');
      const baseCount = (await listAttempts()).length;
      const playResolved = async (accountId, attemptKey) => {
        let state = await call('startAttempt', { drillId: 'DRILL-101' }, accountId);
        for (const choiceId of ['c1a', 'c2c', 'c3a']) {
          state = await call('choose', { drillId: 'DRILL-101', state, choiceId }, accountId);
        }
        return call('finishAttempt', { drillId: 'DRILL-101', state, preview: false, attemptKey }, accountId);
      };

      const key = 'attempt-key-12345678';
      const first = await playResolved('judge-1', key);
      const retry = await playResolved('judge-1', key);
      expect(retry.attempt.attemptId).toBe(first.attempt.attemptId);
      expect((await listAttempts()).length).toBe(baseCount + 1);

      const otherUser = await playResolved('player-2', key);
      expect(otherUser.attempt.attemptId).not.toBe(first.attempt.attemptId);
      expect((await listAttempts()).length).toBe(baseCount + 2);

      // Omitting attemptKey still works cleanly
      await playResolved('judge-1', undefined);
      expect((await listAttempts()).length).toBe(baseCount + 3);
    });

    it('FX-002: enforces draft/retired policy and rejects malformed drillId before SQL', async () => {
      const source = createBug(81, summary, { done: true, body: description });
      const drafted = await call('draftDrillFromIncident', { issueKey: source });
      expect(drafted.ok).toBe(true);

      // Non-admin can list visible drafts/published, never retired
      const member = 'member-only';
      const memberDrafts = await call('listDrills', { status: 'draft' }, member);
      expect(memberDrafts.map((d) => d.drillId)).toContain(drafted.drillId);
      await expect(call('listDrills', { status: 'retired' }, member)).rejects.toThrow('Jira administrator');
      await expect(call('getDrill', { drillId: { bad: true } })).rejects.toThrow('Invalid drill ID');
    });

    it('FX-003: redacts secrets before saving a drafted drill into SQL', async () => {
      const ghTok = ['ghp', '1234567890abcdefghij123456'].join('_');
      const awsKey = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
      const secretBody = [
        `What happened: checkout-api timed out with token ${ghTok}.`,
        `Wrong move: Pasted ${awsKey} and restarted search-api twice.`,
        'Verified fix: Rotate password=superSecretValue1234 and point alias to products_v41.',
        'Services: search-api depends on search-index and product-db.',
      ].join('\n');
      const source = createBug(82, 'Search outage with leaked key', { done: true, body: secretBody });
      const drafted = await call('draftDrillFromIncident', { issueKey: source });
      expect(drafted.ok).toBe(true);
      const saved = await call('getDrill', { drillId: drafted.drillId });
      const raw = JSON.stringify(saved);
      expect(raw).not.toContain(ghTok);
      expect(raw).not.toContain(awsKey);
      expect(raw).not.toContain('superSecretValue1234');
      expect(raw).toContain('[REDACTED:');
    });

    it('FX-005 & FX-006: runs v007 index migrations cleanly and scopes Live Mode by project allowlist', async () => {
      await call('saveSettings', { automaticComments: true, commentProjectKeys: ['ops', 'OPS'] });
      const settings = await call('getSettings');
      expect(settings.commentProjectKeys).toEqual(['OPS']);
      expect(world.history.has('v007a_idx_drills_source')).toBe(true);
      expect(world.history.has('v007e_idx_incidents_service')).toBe(true);
      expect(world.history.has('v005_create_settings')).toBe(false);

      await expect(call('saveSettings', { commentProjectKeys: ['BAD KEY!'] })).rejects.toThrow('Invalid Jira project key');

      const opsSource = createBug(90, summary, { done: true, body: description, project: 'OPS' });
      const hrSource = createBug(90, summary, { done: true, body: description, project: 'HR' });
      expect(opsSource).toBe('OPS-90');
      expect(hrSource).toBe('HR-90');

      await liveMode({ issueKey: createBug(91, followUp, { project: 'HR' }) });
      expect(world.comments).toHaveLength(0);

      await liveMode({ issueKey: createBug(91, followUp, { project: 'OPS' }) });
      expect(world.comments).toHaveLength(1);
      expect(world.comments[0].key).toBe('OPS-91');
    });

    it('FX-008: simulateMatch explains matches, respects caller permissions, and excludes samples unless opted in', async () => {
      await call('loadDemoDrills');
      const noSamples = await call('simulateMatch', {
        symptom: 'RedisTimeoutError checkout-api retries',
        includeSamples: false,
      });
      expect(noSamples.matches).toEqual([]);
      expect(noSamples.memoryCount).toBe(0);

      const withSamples = await call('simulateMatch', {
        symptom: 'RedisTimeoutError checkout-api retries',
        includeSamples: true,
      });
      expect(withSamples.isSampleOnly).toBe(true);
      expect(withSamples.matches[0].result.incidentId).toBe('INC-204');
      expect(withSamples.matches[0].breakdown.serviceBonusPoints).toBe(30);
      expect(withSamples.corpusDistribution.length).toBeGreaterThan(0);

      await expect(call('simulateMatch', { symptom: '   ' })).rejects.toThrow('1 and 4,000');
    });

    it('FX-013: saveCustomDrill requires admin, enforces draft/sampleSource isolation, and stays out of real matching & Live Mode', async () => {
      const forged = {
        ...checkoutDrill,
        drillId: 'DRILL-999',
        status: 'published',
        createdBy: 'template',
        sampleSource: false,
        sourceIncidentId: 'PROD-1',
        title: 'Custom payment-gateway saturation',
        serviceName: 'payment-gateway',
        services: [{ name: 'payment-gateway', dependsOn: ['redis-cache'] }, { name: 'redis-cache', dependsOn: [] }],
        initialDegraded: ['payment-gateway'],
        nodes: {
          n1: {
            nodeId: 'n1',
            prompt: 'Alert fired on payment-gateway. First step?',
            choices: [
              { id: 'c1', label: 'Inspect pool metrics', outcomeType: 'diagnostic', timeCostMinutes: 2, clueOrBlastMessage: 'Pool saturation traced to retry storm without backoff.', affectedServices: [], nextNodeId: 'n2' },
              { id: 'c2', label: 'Restart redis-cache', outcomeType: 'cascade_trap', timeCostMinutes: 15, clueOrBlastMessage: 'Restarting cache knocked out active sessions.', affectedServices: ['redis-cache'], nextNodeId: 'n2' },
            ],
          },
          n2: {
            nodeId: 'n2',
            prompt: 'How do you restore payment-gateway?',
            choices: [
              { id: 'c3', label: 'Enable retry jitter', outcomeType: 'root_fix', timeCostMinutes: 3, clueOrBlastMessage: 'Jitter enabled and payment-gateway recovers cleanly.', affectedServices: [], nextNodeId: null },
              { id: 'c4', label: 'Wait 5 minutes', outcomeType: 'diagnostic', timeCostMinutes: 5, clueOrBlastMessage: 'Error rate stays elevated while waiting for recovery.', affectedServices: [], nextNodeId: 'n2' },
            ],
          },
        },
        verifiedFixSummary: 'Enable retry jitter and cap retries.',
        doNotRepeatWarning: 'Do not restart redis-cache.',
      };

      await expect(call('saveCustomDrill', { scenario: forged }, 'member-only')).rejects.toThrow('Jira administrator');
      const saved = await call('saveCustomDrill', { scenario: forged });
      expect(saved.ok).toBe(true);
      const drill = await call('getDrill', { drillId: saved.drillId });
      expect(drill.status).toBe('draft');
      expect(drill.createdBy).toBe('human');
      expect(drill.sampleSource).toBe(true);
      expect(drill.sourceIncidentId).toMatch(/^CUSTOM-/);

      // Admin can publish and retire the custom drill
      expect(await call('publishDrill', { drillId: saved.drillId })).toEqual({ ok: true });

      // Must NEVER leak into real Jira incident matching or Live Mode
      const realBug = createBug(95, 'payment-gateway pool saturation retry storm', { done: false, body: 'redis-cache timeout' });
      const matchRes = await call('getIssueMatch', { issueKey: realBug });
      expect(matchRes.matches).toEqual([]);
      await call('saveSettings', { automaticComments: true, commentProjectKeys: [] });
      await liveMode({ issueKey: realBug });
      expect(world.comments).toHaveLength(0);

      expect(await call('retireDrill', { drillId: saved.drillId })).toEqual({ ok: true });
    });

    it('FX-017..019: logs Live Mode skip reasons, admin audit events, and restricts getDiagnostics to admins', async () => {
      await expect(call('getDiagnostics', {}, 'member-only')).rejects.toThrow('Jira administrator');

      await call('saveSettings', { automaticComments: true, matchThreshold: 90, commentProjectKeys: [] });
      createBug(98, summary, { done: true, body: description, project: 'OPS' });
      const weak = createBug(99, 'Unrelated CSS typo on marketing page', { done: false, body: 'button padding', project: 'OPS' });
      await liveMode({ issueKey: weak });

      const diag = await call('getDiagnostics');
      expect(diag.auditLog.some((e) => e.action === 'saveSettings' && e.outcome === 'ok')).toBe(true);
      expect(diag.auditLog.some((e) => e.action === 'getDiagnostics' && e.outcome === 'denied')).toBe(true);
      expect(diag.liveModeTrace.some((e) => e.reasonCode === 'below_threshold' && e.targetRef === 'OPS')).toBe(true);
      // Never leak raw symptom text into telemetry_events
      expect(JSON.stringify(diag)).not.toContain('Unrelated CSS typo');
    });

    it('FX-021: submitFeedback deduplicates votes per user and flags drills with >=2 outdated reports', async () => {
      await call('loadDemoDrills');
      const r1 = await call('submitFeedback', {
        targetKind: 'drill', targetId: 'DRILL-101', vote: -1, reason: 'outdated', confidence: 2,
      }, 'judge-1');
      expect(r1.ok).toBe(true);
      expect(r1.summary).toMatchObject({ outdatedCount: 1, needsReview: false });

      // Same user voting again updates rather than inflating count
      const r1Repeat = await call('submitFeedback', {
        targetKind: 'drill', targetId: 'DRILL-101', vote: -1, reason: 'outdated', confidence: 3,
      }, 'judge-1');
      expect(r1Repeat.summary).toMatchObject({ outdatedCount: 1, downvotes: 1, needsReview: false });

      // Second distinct user pushes outdatedCount to 2 -> needsReview = true
      const r2 = await call('submitFeedback', {
        targetKind: 'drill', targetId: 'DRILL-101', vote: -1, reason: 'outdated', confidence: 2,
      }, 'player-2');
      expect(r2.summary).toMatchObject({ outdatedCount: 2, needsReview: true });
      const summaries = await call('getFeedbackSummary', { targetKind: 'drill' });
      expect(summaries.find((s) => s.targetId === 'DRILL-101')?.needsReview).toBe(true);
    });

    it('scopes getFeedbackSummary by caller visibility so restricted issue keys and drills never leak', async () => {
      world.projectReaders.set('PRIVATE', new Set([judge.accountId]));
      const restricted = createBug(101, summary, { project: 'PRIVATE', done: true, body: description });
      const drafted = await call('draftDrillFromIncident', { issueKey: restricted });
      expect(drafted.ok).toBe(true);
      await call('publishDrill', { drillId: drafted.drillId });

      await call('submitFeedback', {
        targetKind: 'drill', targetId: drafted.drillId, vote: -1, reason: 'outdated',
      });
      await call('submitFeedback', {
        targetKind: 'match', targetId: restricted, vote: 1, reason: 'helpful',
      });

      const ownerAll = await call('getFeedbackSummary', {});
      expect(ownerAll.map((s) => s.targetId)).toContain(drafted.drillId);
      expect(ownerAll.map((s) => s.targetId)).toContain(restricted);

      const otherAll = await caller.run('player-2', () => call('getFeedbackSummary', {}, 'player-2'));
      expect(otherAll.map((s) => s.targetId)).not.toContain(drafted.drillId);
      expect(otherAll.map((s) => s.targetId)).not.toContain(restricted);
    });
  });
});
