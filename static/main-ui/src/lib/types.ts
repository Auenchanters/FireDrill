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
  readonly canManage: boolean;
  automaticComments: boolean;
  demoMode: boolean;
  matchThreshold: number;
  incidentIssueType: string;
  incidentLabel: string;
  onboarded: boolean;
  issueTypeExists: boolean;
  availableIssueTypes?: string[];
  appId?: string;
}

export interface IncidentIssueOption {
  key: string;
  summary: string;
  resolved: boolean;
}

export interface IssueMatchResponse {
  isResolved: boolean;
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
