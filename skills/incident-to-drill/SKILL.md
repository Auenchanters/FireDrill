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
2. Read what happened, the wrong move people made (the trap), and the verified fix.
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
<paste the DrillChoice, DrillNode, DrillService and DrillScenario interfaces from src/shared/types.ts>

## Example
<paste src/demo/drills/DRILL-101.json>
