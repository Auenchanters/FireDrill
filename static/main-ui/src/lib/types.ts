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
