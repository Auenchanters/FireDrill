// FROZEN contract: copied exactly from docs/BLUEPRINT.md section 6. Ask the team before changing anything here.

// ===== Drills =====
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
  status: 'draft' | 'published' | 'retired';
  sourcePageId?: string; // Access-checked Confluence source, separate from the runbook.
  superseded?: boolean; // Computed on read, never a caller-controlled transition.
  retiredAt?: string;
  createdBy: 'demo' | 'template' | 'human' | 'rovo'; // 'rovo': drafts saved before 14 Dec 2026, read only
  createdAt: string;                // ISO
}

// ===== Playing =====
export type ServiceStatus = 'healthy' | 'degraded' | 'down';

export interface PlayState {
  drillId: string;
  currentNodeId: string | null;     // null when resolved
  clockMinutes: number;
  serviceStatus: Record<string, ServiceStatus>;
  path: string[];                   // choice ids in order
  trapsHit: string[];               // choice ids of traps chosen
  consultedBeforeTrapOrFix: boolean;
  log: { choiceId: string; label: string; outcomeType: ChoiceType; message: string; clockAfter: number }[];
  resolved: boolean;
}

export type Band = 'ready' | 'practice' | 'gap';

export interface DrillAttempt {
  attemptId: string;
  drillId: string;
  accountId: string;
  path: string[];
  simulatedMttrMinutes: number;
  score: number;                    // 0-100
  band: Band;
  mistakesMade: string[];           // trap labels
  completedAt: string;
}

export interface Debrief {
  contactsUnavailable?: boolean;
  attempt: DrillAttempt;
  deductions: { points: number; reason: string }[];   // e.g. { points: -25, reason: 'Trap: Restart the primary database' }
  skippedKnowledge: string | null;  // e.g. 'Runbook RB-checkout step 2: check retry pattern before restarting anything'
  whoToAsk: string[];               // display names
  verifiedFixSummary: string;
}

// ===== Incident memory =====
export interface IncidentMemory {
  id: string;                       // 'INC-204'
  jiraIssueKey?: string;            // real Jira key if one exists
  service: string;
  title: string;
  symptoms: string;                 // free text used by the matcher
  trap: string;                     // what made it worse
  verifiedFix: string;
  postmortem?: string;              // free text (demo or Confluence/Jira)
  runbookRef?: string;
  drillId?: string;
  resolvedBy: { accountId: string; displayName: string }[];
  occurredAt: string;               // ISO
  isDemo: boolean;
}

export interface MatchResult {
  incidentId: string;
  title: string;
  score: number;                    // 0-100
  matchedTerms: string[];
  service: string;
  trap: string;
  verifiedFix: string;
  runbookRef?: string;
  drillId?: string;
}

// ===== Readiness =====
export interface Responder { accountId: string; displayName: string; drilled: boolean; isDemo: boolean; }

export interface ServiceReadiness {
  service: string;
  responders: Responder[];
  drilledCount: number;
  responderCount: number;
  lastDrillAt: string | null;
  publishedDrillIds: string[];
}

// ===== Validation =====
export interface ValidationResult { ok: boolean; errors: string[]; }
