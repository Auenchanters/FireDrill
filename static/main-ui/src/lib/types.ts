import type { MatchResult } from '@shared/types';

export interface ContextInfo {
  moduleKey: string;
  issueKey?: string;
  projectKey?: string;
  appId?: string;
  isJudgeEdition: boolean;
  demoMode: boolean;
}

export interface FireDrillSettings {
  demoMode: boolean;
  matchThreshold: number;
  incidentIssueType: string;
  incidentLabel: string;
  onboarded: boolean;
  issueTypeExists: boolean;
  availableIssueTypes?: string[];
  appId?: string;
  /** Only Jira admins may publish, change settings or load/clear demo data. */
  adminOnly?: boolean;
  /** Whether the signed-in user may do those things right now. */
  canManage?: boolean;
}

export interface IncidentIssueOption {
  key: string;
  summary: string;
  resolved: boolean;
}

export interface IssueMatchResponse {
  matches: MatchResult[];
  isIncident: boolean;
}

export interface LoadDemoCounts {
  drills: number;
  incidents: number;
}

export type DraftOutcome =
  | { ok: true; drillId: string; title: string; serviceName: string }
  | { ok: false; errors: string[] };
