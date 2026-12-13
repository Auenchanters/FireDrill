---
name: incident-to-drill
description: Turn a resolved Jira incident into a playable FireDrill scenario, and warn about known outage traps during live errors.
allowed-tools: get-incident-details save-drill-scenario match-past-incident find-service-responders
---

# Incident to drill

## When to use
- The user asks to turn an incident into a drill, practise an incident, or create a GameDay.
- The user describes a live error (then do step 6 first).

## Procedure
1. Call get-incident-details with the issueKey.
2. Read what happened, the wrong move people made (the trap), and the verified fix. The postmortem field can hold both the Jira text and a Confluence page: use both, and prefer the page for the cause and the timeline. Optionally call find-service-responders for the service so a consultsKnowledge choice can name real people who resolved past incidents on that service.
3. Write ONE DrillScenario as JSON (schema below):
   - 3 nodes (n1, n2, n3); 3-4 choices each; choice ids c1a, c1b, ... unique.
   - The real trap people fell into is a cascade_trap with the services it broke in affectedServices.
   - Add one more plausible trap in a later step.
   - The verified fix is the only root_fix, in the last step, nextNodeId null.
   - Every diagnostic has a realistic clue: a log line with numbers, or a metric with normal vs current values.
   - At least one choice has consultsKnowledge true (read the runbook / ask who knows this service).
   - Time costs: diagnostic 2, trap 15, fix 3. targetMttrMinutes 10.
   - services lists every service mentioned, with dependsOn edges; initialDegraded = the primary service and its broken dependency.
   - drillId "DRILL-000" (the app replaces it). Leave status and createdBy out.
4. Call save-drill-scenario with the issueKey and the JSON as text.
5. If it returns errors, fix exactly those errors and call save-drill-scenario once more. If it fails again, show the errors and stop.
6. Live error: call match-past-incident with the error text first. Say the trap to avoid before anything else, then the verified fix.
7. Finish by telling the user the draft drill ID and that a person must review and publish it in the Drill Library.

## Rules
- Never invent incident IDs, people, or fixes that are not in the incident details.
- Never rank or compare people.

## DrillScenario schema

```ts
export type ChoiceType = 'diagnostic' | 'cascade_trap' | 'root_fix';

export interface DrillChoice {
  id: string;                       // unique within the drill, e.g. 'c1b'
  label: string;                    // "Restart the primary database"
  outcomeType: ChoiceType;
  timeCostMinutes: number;          // diagnostic 1-5, trap 10-20, fix 1-5
  clueOrBlastMessage: string;       // clue (diagnostic), what broke (trap), what happened (fix)
  affectedServices: string[];       // traps: services that go DOWN; else []
  consultsKnowledge?: boolean;      // runbook / "who knows" choices: earn the +5 bonus
  nextNodeId: string | null;        // null = resolved (only for root_fix)
}

export interface DrillNode {
  nodeId: string;                   // 'n1'
  prompt: string;
  choices: DrillChoice[];           // 2-4
}

export interface DrillService {
  name: string;                     // 'checkout-api'
  dependsOn: string[];              // edges for the blast map
}

export interface DrillScenario {
  drillId: string;                  // 'DRILL-101'
  title: string;
  serviceName: string;              // primary service
  services: DrillService[];         // every service on the blast map
  initialDegraded: string[];        // amber at start, e.g. ['checkout-api', 'redis-cache']
  alert: { severity: 'Sev-1' | 'Sev-2' | 'Sev-3'; time: string; text: string };
  sourceIncidentId: string;         // 'INC-204' (incident ID, not necessarily a Jira key)
  targetMttrMinutes: number;        // 10
  startNodeId: string;              // 'n1'
  nodes: Record<string, DrillNode>;
  verifiedFixSummary: string;
  doNotRepeatWarning: string;
  runbookRef?: string;              // 'RB-checkout step 4' or a Confluence page id
  status: 'draft' | 'published';
  createdBy: 'demo' | 'rovo' | 'human';
  createdAt: string;                // ISO
}
```

## Example

```json
{
  "drillId": "DRILL-101",
  "title": "Checkout latency +400%",
  "serviceName": "checkout-api",
  "services": [
    { "name": "checkout-api", "dependsOn": ["redis-cache", "primary-db", "auth-service"] },
    { "name": "redis-cache", "dependsOn": [] },
    { "name": "primary-db", "dependsOn": [] },
    { "name": "auth-service", "dependsOn": [] },
    { "name": "orders-api", "dependsOn": ["primary-db"] },
    { "name": "billing-worker", "dependsOn": ["primary-db"] }
  ],
  "initialDegraded": ["checkout-api", "redis-cache"],
  "alert": { "severity": "Sev-2", "time": "02:07", "text": "checkout-api p95 latency 2.1 s (normal 0.4 s). Error rate 3%." },
  "sourceIncidentId": "INC-204",
  "targetMttrMinutes": 10,
  "startNodeId": "n1",
  "nodes": {
    "n1": {
      "nodeId": "n1",
      "prompt": "Checkout is slow and customers are complaining. What is your first move?",
      "choices": [
        { "id": "c1a", "label": "Check the checkout-api dashboards", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] Latency spikes line up with RedisTimeoutError: 1,240 per minute since 02:05.", "affectedServices": [], "nextNodeId": "n2" },
        { "id": "c1b", "label": "Restart the primary database", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "[02:11] primary-db RESTARTED. 400 in-flight orders dropped. orders-api and billing-worker return 503.", "affectedServices": ["primary-db", "orders-api", "billing-worker"], "nextNodeId": "n2" },
        { "id": "c1c", "label": "Roll back the last deploy", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] The last deploy was 3 days ago. Rolling back changes nothing.", "affectedServices": [], "nextNodeId": "n2" },
        { "id": "c1d", "label": "Page the whole engineering team", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:09] Five people join the call. Nobody has seen this before.", "affectedServices": [], "nextNodeId": "n2" }
      ]
    },
    "n2": {
      "nodeId": "n2",
      "prompt": "Redis timeouts are spiking on checkout-api. What next?",
      "choices": [
        { "id": "c2a", "label": "Inspect the Redis connection pool", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "[02:13] redis-cache clients=812 (normal 120). Every client retries at exactly 100 ms: the retries are synchronised.", "affectedServices": [], "nextNodeId": "n3" },
        { "id": "c2b", "label": "Flush the Redis cache", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "[02:20] Cache is cold. Every request hits primary-db: CPU 98%. orders-api is failing.", "affectedServices": ["redis-cache", "primary-db", "orders-api"], "nextNodeId": "n3" },
        { "id": "c2c", "label": "Ask: who knows this service?", "outcomeType": "diagnostic", "timeCostMinutes": 2, "consultsKnowledge": true,
          "clueOrBlastMessage": "Priya Nair fixed INC-204 in October: a Redis retry storm. Her note: never restart the DB; add retry jitter.", "affectedServices": [], "nextNodeId": "n3" }
      ]
    },
    "n3": {
      "nodeId": "n3",
      "prompt": "The retries are synchronised and flooding Redis. How do you fix it?",
      "choices": [
        { "id": "c3a", "label": "Set RETRY_JITTER=true in checkout-api config", "outcomeType": "root_fix", "timeCostMinutes": 3,
          "clueOrBlastMessage": "Retries spread out. Redis clients drop to 130. Latency is back to 0.4 s.", "affectedServices": [], "nextNodeId": null },
        { "id": "c3b", "label": "Double the Redis memory", "outcomeType": "cascade_trap", "timeCostMinutes": 15,
          "clueOrBlastMessage": "Memory was never the problem. The retry storm continues and the bill doubles.", "affectedServices": ["redis-cache"], "nextNodeId": "n3" },
        { "id": "c3c", "label": "Restart the checkout-api pods", "outcomeType": "diagnostic", "timeCostMinutes": 2,
          "clueOrBlastMessage": "Latency drops for 2 minutes, then the storm returns.", "affectedServices": [], "nextNodeId": "n3" }
      ]
    }
  },
  "verifiedFixSummary": "Set RETRY_JITTER=true in checkout-api config so Redis retries are spread out.",
  "doNotRepeatWarning": "Do not restart the primary DB or flush Redis: it spreads the outage to orders-api and billing-worker.",
  "runbookRef": "RB-checkout step 4",
  "status": "published",
  "createdBy": "demo",
  "createdAt": "2026-12-10T00:00:00Z"
}
```
