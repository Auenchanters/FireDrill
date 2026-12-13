import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import checkoutDrill from '../../src/demo/drills/DRILL-101.json';
import { handler as getIncidentDetails } from '../../src/actions/getIncidentDetails';
import { handler as matchPastIncident } from '../../src/actions/matchPastIncident';
import { handler as saveDrill } from '../../src/actions/saveDrillScenario';
import { handler as resolver } from '../../src/resolvers/index';
import { claimLiveComment, insertDrill } from '../../src/services/db';
import { textToAdf } from '../../src/services/jira';
import { handler as liveMode } from '../../src/triggers/liveMode';

// The judge walkthrough end to end. Only the platform is simulated: Jira is a map of issues and
// Forge SQL is SQLite. Resolvers, actions, the trigger and every SQL statement are the real ones.
const world = vi.hoisted(() => ({ site: '', db: null, issues: new Map(), comments: [], commentStatus: 200 }));

vi.mock('@forge/sql', async (importActual) => {
  const { ForgeSQLAPIError } = await importActual();
  const toSqlite = (query) => query
    .replace('ON DUPLICATE KEY UPDATE', 'ON CONFLICT DO UPDATE SET')
    .replace(/ = VALUES\((\w+)\)/g, ' = excluded.$1');
  const migrations = new Map();
  const migrationRunner = {
    enqueue(name, ddl) { migrations.set(name, ddl); return migrationRunner; },
    async run() { for (const ddl of migrations.values()) world.db.exec(ddl); },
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
              return { rows: world.db.prepare(toSqlite(query)).all(...params) };
            } catch (err) {
              if (!/UNIQUE constraint/.test(err.message)) throw err;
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
  async function requestJira(path, init) {
    if (path === '/rest/api/3/issuetype') return ok([{ name: 'Bug' }, { name: 'Task' }]);
    if (path === '/rest/api/3/search/jql') {
      const { jql } = JSON.parse(init.body);
      const component = /component = "([^"]+)"/.exec(jql)?.[1];
      return ok({ issues: [...world.issues.values()].filter(({ fields }) =>
        fields.labels.includes('incident')
        && (!jql.includes('statusCategory = Done') || fields.status.statusCategory.key === 'done')
        && (!component || fields.components.some((c) => c.name === component))
        && (!jql.includes('component is EMPTY') || !fields.components.length)) });
    }
    const [, key, comment] = /^\/rest\/api\/3\/issue\/([^/?]+)(\/comment)?/.exec(path);
    if (!world.issues.has(key)) return { ok: false, status: 404 };
    if (!comment) return ok(world.issues.get(key));
    const lines = JSON.parse(init.body).body.content.map((p) => p.content[0].text);
    if (world.commentStatus !== 200) return { ok: false, status: world.commentStatus };
    world.comments.push({ key, text: lines.join('\n') });
    return ok({});
  }
  const unavailable = async () => ({ ok: false, status: 403 });
  const client = { requestJira, requestConfluence: unavailable, requestTeamworkGraph: unavailable };
  return {
    default: { asUser: () => client, asApp: () => client },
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
const call = (functionKey, payload = {}) =>
  resolver({ call: { functionKey, payload }, context: { accountId: judge.accountId, cloudId: 'cloud-1' } });

function createBug(id, text, { done = false, body = '' } = {}) {
  const key = `OPS-${id}`;
  world.issues.set(key, { id: String(id), key, fields: {
    summary: text, labels: ['incident'], issuetype: { name: 'Bug' }, components: [],
    description: body ? textToAdf(body) : null, assignee: judge, created: '2026-12-13T09:00:00Z',
    status: { statusCategory: { key: done ? 'done' : 'new' } },
  } });
  return key;
}

async function play(drillId, choices) {
  let state = await call('startAttempt', { drillId });
  for (const choiceId of choices) state = await call('choose', { drillId, state, choiceId });
  expect(state.resolved).toBe(true);
  return call('finishAttempt', { drillId, state });
}

describe('judge walkthrough, end to end', () => {
  let site = 0;

  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    site += 1;
    Object.assign(world, {
      site: `s${site}`, db: new DatabaseSync(':memory:'), issues: new Map(), comments: [], commentStatus: 200,
    });
  });

  it('turns the judge’s own incident into a drill, then recalls it, with no demo data', async () => {
    expect(await call('listDrills')).toEqual([]);
    const source = createBug(41, summary, { done: true, body: description });
    expect(await call('listIncidentIssues')).toEqual([{ key: source, summary, resolved: true }]);
    expect(await getIncidentDetails({ issueKey: source })).toContain('restarted search-api twice');

    // Stands in for the draft Rovo writes from those details.
    const draft = {
      ...checkoutDrill,
      title: summary,
      serviceName: 'search-api',
      services: [...checkoutDrill.services, { name: 'search-api', dependsOn: [] }],
      doNotRepeatWarning: 'Restarting search-api drops the query cache.',
      verifiedFixSummary: 'Point the search alias back to products_v41.',
      runbookRef: undefined,
    };
    const saved = await saveDrill({ issueKey: source, scenarioJson: JSON.stringify(draft) });
    const drillId = /DRILL-\d+/.exec(saved)[0];
    expect(await call('getDrill', { drillId })).toMatchObject({ status: 'draft', sourceIncidentId: source });

    expect(await call('publishDrill', { drillId })).toEqual({ ok: true });
    const debrief = await play(drillId, ['c1a', 'c2c', 'c3a']);
    expect(debrief.attempt.score).toBe(100);
    expect(debrief.whoToAsk).toEqual(['Judge']);

    const [row] = await call('getReadiness');
    expect(row).toMatchObject({ service: 'search-api' });
    expect(row.responders).toHaveLength(1);
    expect(JSON.stringify(row)).toContain(drillId);

    const next = createBug(42, followUp);
    await liveMode({ issue: { key: next } });
    await liveMode({ issue: { key: next } });
    expect(world.comments).toHaveLength(1);
    expect(world.comments[0].key).toBe(next);
    for (const text of [source, drillId, 'restarted search-api twice', 'products_v41']) {
      expect(world.comments[0].text).toContain(text);
    }

    const panel = await call('getIssueMatch', { issueKey: next });
    expect(panel.matches[0]).toMatchObject({ incidentId: source, drillId });
    expect(await matchPastIncident({ symptom: followUp })).toContain(source);
  });

  it('plays the demo, then clears it without touching the judge’s own drill', async () => {
    await call('loadDemoDrills');
    await call('loadDemoDrills');
    expect(await call('listDrills')).toHaveLength(3);
    expect((await play('DRILL-101', ['c1b', 'c2a', 'c3a'])).attempt.score).toBe(55);
    expect((await play('DRILL-101', ['c1a', 'c2c', 'c3a'])).attempt.score).toBe(100);

    const issue = createBug(50, checkout);
    await liveMode({ issue: { key: issue } });
    expect(world.comments[0].text).toContain('RETRY_JITTER=true');

    const source = createBug(51, summary, { done: true, body: description });
    const saved = await saveDrill({ issueKey: source, scenarioJson: JSON.stringify(checkoutDrill) });
    const drillId = /DRILL-\d+/.exec(saved)[0];
    await call('clearDemo');
    expect((await call('listDrills')).map((d) => d.drillId)).toEqual([drillId]);
    expect(await matchPastIncident({ symptom: checkout })).not.toContain('INC-204');
  });

  it('keeps every draft when several are saved at the same moment', async () => {
    const source = createBug(60, summary, { done: true, body: description });
    const titles = ['Draft A', 'Draft B', 'Draft C'];
    const replies = await Promise.all(titles.map((title) =>
      saveDrill({ issueKey: source, scenarioJson: JSON.stringify({ ...checkoutDrill, title }) })));

    const saved = (await call('listDrills')).map((d) => [d.drillId, d.title]);
    expect(saved.map(([, title]) => title).sort()).toEqual(titles);
    // Each reply names the drill that really holds that draft.
    expect(new Map(replies.map((reply, i) => [/DRILL-\d+/.exec(reply)[0], titles[i]]))).toEqual(new Map(saved));
  });

  it('posts one comment when Jira delivers the same event twice at once', async () => {
    await call('loadDemoDrills');
    const event = { issue: { key: createBug(61, checkout) } };
    await Promise.all([liveMode(event), liveMode(event), liveMode(event)]);
    expect(world.comments).toHaveLength(1);
  });

  it('can still comment later when Jira refuses the first attempt', async () => {
    await call('loadDemoDrills');
    const event = { issue: { key: createBug(62, checkout) } };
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
});
