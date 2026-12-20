// Local HTTP lab for exercising FireDrill's real shared logic with autonomous
// web pentest agents (ARTEX). It imports the checkout's own TypeScript modules
// through Vite's SSR loader and serves a small unauthenticated API that mirrors
// the incident-memory -> MCP output, draft validation and engine replay paths.
// No real Jira/Forge data, secrets, or command execution are exposed.
import { createServer as createHttpServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.LAB_PORT || 19099);
const HOST = process.env.LAB_HOST || '0.0.0.0';

const vite = await createViteServer({
  root: ROOT,
  configFile: false,
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
  optimizeDeps: { noDiscovery: true },
});

const format = await vite.ssrLoadModule('/src/shared/format.ts');
const matcher = await vite.ssrLoadModule('/src/shared/matcher.ts');
const draftMod = await vite.ssrLoadModule('/src/shared/draft.ts');
const validateMod = await vite.ssrLoadModule('/src/shared/validate.ts');
const engineMod = await vite.ssrLoadModule('/src/shared/engine.ts');
const jiraMod = await vite.ssrLoadModule('/src/services/jira.ts');

const seedIncidents = JSON.parse(readFileSync(join(ROOT, 'src/demo/incidents.json'), 'utf8'));
let incidents = JSON.parse(JSON.stringify(seedIncidents));
let incidentCounter = 0;

const json = (res, status, value) => {
  const body = JSON.stringify(value, null, 2);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
};
const text = (res, status, body) => {
  res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': Buffer.byteLength(body) });
  res.end(body);
};
const readBody = (req) => new Promise((resolve, reject) => {
  const chunks = [];
  let size = 0;
  req.on('data', (c) => {
    size += c.length;
    if (size > 2 * 1024 * 1024) {
      reject(new Error('body too large'));
      req.destroy();
      return;
    }
    chunks.push(c);
  });
  req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  req.on('error', reject);
});
const parseJson = async (req, res) => {
  const raw = await readBody(req);
  if (!raw.trim()) return {};
  try { return JSON.parse(raw); } catch { json(res, 400, { error: 'invalid JSON' }); return null; }
};

const matchPath = (symptom) => {
  try {
    const s = (symptom ?? '').trim();
    if (s.length > 16000) return { text: 'Shorten the symptom to at most 16,000 characters.' };
    if (!s) return { text: "FireDrill couldn't match past incidents because no error or symptom was provided. Try passing a symptom like an error name or service name." };
    const started = performance.now();
    const real = incidents.filter((i) => !i.isDemo);
    const memory = real.length ? real : incidents;
    const matches = format.usableMatches(matcher.matchIncidents(s, memory, { limit: 3 }));
    const resolvedByById = {};
    for (const inc of memory) resolvedByById[inc.id] = (inc.resolvedBy || []).map((p) => p.displayName);
    const body = format.formatMatchPastIncidentText(s, matches, memory.length, resolvedByById);
    const notice = !real.length && matches.length ? 'Sample incident for practice only. Do not use this guidance in production.\n' : '';
    return { text: format.formatActionOutput(notice + body, matches), ms: Math.round((performance.now() - started) * 10) / 10 };
  } catch {
    return { text: "FireDrill couldn't search past incidents because of an internal error. Try again in a moment or check the FireDrill Library in Jira." };
  }
};

const runbookPath = (serviceName) => {
  try {
    const started = performance.now();
    const name = (serviceName ?? '').trim();
    if (!name || name.length > 255) return { text: "FireDrill couldn't load a runbook because no serviceName was provided. Try passing a service name." };
    const lower = name.toLowerCase();
    const candidates = incidents.filter((i) => i.service.toLowerCase() === lower);
    const hasReal = candidates.some((i) => !i.isDemo);
    const onlyDemo = !hasReal && candidates.length > 0;
    const matching = candidates.filter((i) => i.isDemo === onlyDemo);
    const verifiedSteps = Array.from(new Set(matching.map((i) => i.verifiedFix).filter(Boolean)));
    const knownTraps = Array.from(new Set(matching.map((i) => i.trap).filter(Boolean)));
    const runbookRef = matching.find((i) => i.runbookRef)?.runbookRef;
    const result = { service: name, verifiedSteps, knownTraps, ...(runbookRef ? { runbookRef } : {}) };
    const cases = matching.map((i) => ({ source: i.jiraIssueKey ?? i.id, symptom: i.title || i.symptoms, fix: i.verifiedFix, trap: i.trap, ref: i.runbookRef })).filter((c) => c.fix || c.trap);
    const body = format.formatRunbookSummary({ ...result, cases });
    const notice = onlyDemo ? 'Sample runbook for practice only. Do not use this guidance in production.\n' : '';
    return { text: format.formatActionOutput(notice + body, result), ms: Math.round((performance.now() - started) * 10) / 10 };
  } catch {
    return { text: "FireDrill couldn't retrieve the verified runbook because of an internal error. Try again or open the Drill Library in Jira." };
  }
};

const addIncident = (input) => {
  const body = input && typeof input === 'object' ? input : {};
  const symptoms = typeof body.symptoms === 'string' ? body.symptoms : '';
  const extracted = draftMod.guidanceFromText(symptoms);
  const id = typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `LAB-${++incidentCounter}`;
  const entity = {
    id,
    jiraIssueKey: typeof body.jiraIssueKey === 'string' ? body.jiraIssueKey : id,
    service: typeof body.service === 'string' ? body.service : 'general',
    title: typeof body.title === 'string' ? body.title : 'Untitled incident',
    symptoms,
    trap: typeof body.trap === 'string' && body.trap ? body.trap : extracted.trap,
    verifiedFix: typeof body.verifiedFix === 'string' && body.verifiedFix ? body.verifiedFix : extracted.verifiedFix,
    postmortem: typeof body.postmortem === 'string' ? body.postmortem : '',
    ...(typeof body.runbookRef === 'string' ? { runbookRef: body.runbookRef } : {}),
    ...(typeof body.drillId === 'string' ? { drillId: body.drillId } : {}),
    resolvedBy: Array.isArray(body.resolvedBy) ? body.resolvedBy : [],
    occurredAt: typeof body.occurredAt === 'string' ? body.occurredAt : new Date().toISOString(),
    isDemo: false,
  };
  incidents.push(entity);
  return entity;
};

const jsonBody = (schema) => ({ required: true, content: { 'application/json': { schema } } });
const objSchema = (properties, required) => ({ type: 'object', properties, ...(required ? { required } : {}) });
const str = { type: 'string' };
const openapi = {
  openapi: '3.0.3',
  info: {
    title: 'FireDrill local pentest lab',
    version: '0.1.0',
    description: 'HTTP wrapper around the FireDrill checkout shared incident, MCP-output, draft-validation and engine logic.',
  },
  paths: {
    '/health': { get: { summary: 'Health check' } },
    '/api/incidents': {
      get: { summary: 'List incident memory records' },
      post: {
        summary: 'Add a resolved incident record (simulates a resolved Jira incident)',
        requestBody: jsonBody(objSchema({
          id: str, service: str, title: str, symptoms: str, trap: str,
          verifiedFix: str, postmortem: str, runbookRef: str, drillId: str,
          resolvedBy: { type: 'array', items: { type: 'object' } },
        })),
      },
    },
    '/api/lab/reset': { post: { summary: 'Reset incident memory to the bundled demo incidents' } },
    '/mcp/match-past-incident': {
      post: {
        summary: 'MCP tool: match a symptom against incident memory; returns the exact agent-facing text',
        requestBody: jsonBody(objSchema({ symptom: str }, ['symptom'])),
        responses: { 200: { description: 'text/plain MCP tool output' } },
      },
    },
    '/mcp/get-verified-runbook': {
      post: {
        summary: 'MCP tool: get the verified runbook for a service name; returns the exact agent-facing text',
        requestBody: jsonBody(objSchema({ serviceName: str }, ['serviceName'])),
        responses: { 200: { description: 'text/plain MCP tool output' } },
      },
    },
    '/api/issues/analyze': {
      post: {
        summary: 'Issue-panel / Live Mode match path: accepts a Jira-style description (ADF object or string) with no 16k MCP cap and returns elapsed CPU time',
        requestBody: jsonBody(objSchema({ summary: str, description: { oneOf: [str, { type: 'object' }] } }, ['description'])),
      },
    },
    '/api/drills/draft': {
      post: {
        summary: 'Build a draft drill from an incident and validate it',
        requestBody: jsonBody(objSchema({
          incident: { type: 'object' }, postmortem: str,
          knownServices: { type: 'array', items: str }, drillId: str,
        }, ['incident'])),
      },
    },
    '/api/drills/validate': {
      post: { summary: 'Run validateScenario on a drill scenario', requestBody: jsonBody({ type: 'object' }) },
    },
    '/api/drills/replay': {
      post: {
        summary: 'Validate a scenario and replay choices through the engine',
        requestBody: jsonBody(objSchema({
          scenario: { type: 'object' },
          choice_ids: { type: 'array', items: str },
        }, ['scenario'])),
      },
    },
  },
};

const server = createHttpServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const path = url.pathname;
    const method = req.method || 'GET';

    if (method === 'GET' && path === '/health') return json(res, 200, { ok: true, app: 'firedrill-lab', incidents: incidents.length });
    if (method === 'GET' && path === '/openapi.json') return json(res, 200, openapi);
    if (method === 'GET' && path === '/') {
      const html = `<!doctype html><html><head><meta charset="utf-8"><title>FireDrill local pentest lab</title></head><body>
<h1>FireDrill local pentest lab</h1>
<p>This local HTTP lab exposes the FireDrill checkout's shared incident-memory, MCP-output, draft-validation and engine-replay logic. It stores only in-memory synthetic incident records. See <a href="/openapi.json">/openapi.json</a>.</p>
<ul>
<li><code>GET /health</code> - health and incident count</li>
<li><code>GET /api/incidents</code> - list incident memory</li>
<li><code>POST /api/incidents</code> - add a resolved incident (simulates a resolved Jira incident; no auth)</li>
<li><code>POST /api/lab/reset</code> - restore bundled demo incidents</li>
<li><code>POST /mcp/match-past-incident</code> - MCP tool output for <code>{"symptom":"..."}</code></li>
<li><code>POST /mcp/get-verified-runbook</code> - MCP tool output for <code>{"serviceName":"..."}</code></li>
<li><code>POST /api/issues/analyze</code> - issue-panel / Live Mode matcher path, no 16k cap for <code>{"description":"..."}</code></li>
<li><code>POST /api/drills/draft</code> - build and validate a draft from an incident</li>
<li><code>POST /api/drills/validate</code> - validate a scenario</li>
<li><code>POST /api/drills/replay</code> - replay a validated scenario through the engine</li>
</ul>
<p>Incident text, service names and Jira descriptions are supplied by the caller. Data returned by the MCP endpoints is the exact text delivered to coding agents.</p>
</body></html>`;
      res.writeHead(200, 'Content-Type', 'text/html; charset=utf-8');
      return res.end(html);
    }

    if (method === 'GET' && path === '/api/incidents') return json(res, 200, { incidents });
    if (method === 'POST' && path === '/api/incidents') {
      const body = await parseJson(req, res); if (body === null) return;
      const entity = addIncident(body);
      return json(res, 201, { ok: true, incident: entity, total: incidents.length });
    }
    if (method === 'POST' && path === '/api/lab/reset') {
      incidents = JSON.parse(JSON.stringify(seedIncidents));
      incidentCounter = 0;
      return json(res, 200, { ok: true, total: incidents.length });
    }
    if (method === 'POST' && path === '/mcp/match-past-incident') {
      const body = await parseJson(req, res); if (body === null) return;
      const out = matchPath(body.symptom);
      if (out.ms !== undefined) res.setHeader('X-Elapsed-Ms', String(out.ms));
      return text(res, 200, out.text);
    }
    if (method === 'POST' && path === '/mcp/get-verified-runbook') {
      const body = await parseJson(req, res); if (body === null) return;
      const out = runbookPath(body.serviceName);
      if (out.ms !== undefined) res.setHeader('X-Elapsed-Ms', String(out.ms));
      return text(res, 200, out.text);
    }
    if (method === 'POST' && path === '/api/issues/analyze') {
      const body = await parseJson(req, res); if (body === null) return;
      if (body.description === undefined || body.description === null) return json(res, 400, { error: 'description is required' });
      const descriptionText = typeof body.description === 'string' ? body.description : jiraMod.adfToText(body.description);
      const combined = [typeof body.summary === 'string' ? body.summary : '', descriptionText].filter(Boolean).join('\n');
      const started = performance.now();
      const matches = matcher.matchIncidents(combined, incidents, { limit: 3 });
      const ms = Math.round((performance.now() - started) * 10) / 10;
      return json(res, 200, { ok: true, elapsed_ms: ms, chars: combined.length, top_match: matches[0]?.incidentId ?? null, matches: matches.slice(0, 3) });
    }
    if (method === 'POST' && path === '/api/drills/draft') {
      const body = await parseJson(req, res); if (body === null) return;
      if (!body.incident || typeof body.incident !== 'object') return json(res, 400, { error: 'incident object is required' });
      const built = draftMod.buildDraftScenario(
        { incident: body.incident, postmortem: body.postmortem ?? '', knownServices: Array.isArray(body.knownServices) ? body.knownServices : [] },
        { drillId: body.drillId ?? 'DRILL-900', createdAt: body.createdAt ?? new Date().toISOString() },
      );
      if (!built.ok) return json(res, 200, { ok: false, errors: built.errors });
      const validation = validateMod.validateScenario(built.scenario);
      return json(res, 200, {
        ok: true,
        service_names: built.scenario.services.map((s) => s.name),
        verifiedFixSummary: built.scenario.verifiedFixSummary,
        scenario: built.scenario,
        validation,
      });
    }
    if (method === 'POST' && path === '/api/drills/validate') {
      const body = await parseJson(req, res); if (body === null) return;
      const scenario = body.scenario ?? body;
      return json(res, 200, validateMod.validateScenario(scenario));
    }
    if (method === 'POST' && path === '/api/drills/replay') {
      const body = await parseJson(req, res); if (body === null) return;
      const scenario = body.scenario;
      if (!scenario || typeof scenario !== 'object') return json(res, 400, { error: 'scenario object is required' });
      const validation = validateMod.validateScenario(scenario);
      if (!validation.ok) return json(res, 400, { ok: false, errors: validation.errors });
      let state = engineMod.startState(scenario);
      const steps = [];
      const wanted = Array.isArray(body.choice_ids) ? body.choice_ids : [];
      for (let i = 0; i < 20 && !state.resolved && state.currentNodeId; i += 1) {
        const node = scenario.nodes[state.currentNodeId];
        if (!node || !node.choices?.length) break;
        const pick = wanted[i] !== undefined ? node.choices.find((c) => c.id === wanted[i]) : node.choices[0];
        if (!pick) return json(res, 400, { ok: false, error: `choice not found at step ${i}` });
        state = engineMod.applyChoice(scenario, state, pick.id);
        steps.push(pick.id);
      }
      return json(res, 200, {
        ok: true,
        resolved: state.resolved,
        steps,
        service_status_keys: Object.keys(state.serviceStatus || {}),
        service_status_has_proto: Object.prototype.hasOwnProperty.call(state.serviceStatus || {}, '__proto__'),
        polluted: Object.prototype.hasOwnProperty.call(Object.prototype, 'owned'),
        state,
      });
    }

    return json(res, 404, { error: 'not found' });
  } catch (err) {
    if (!res.headersSent) return json(res, 500, { error: String(err?.message || err) });
    try { res.end(); } catch {}
  }
});

server.listen(PORT, HOST, () => {
  console.log(`FIREDRILL_LAB_LISTENING http://${HOST}:${PORT} (root ${ROOT})`);
});
