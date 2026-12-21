import type { MatchExplanation, ThresholdPoint } from '@shared/matcher';
import type { DrillScenario, MatchResult } from '@shared/types';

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
  commentProjectKeys?: string[];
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
  explanations?: MatchExplanation[];
  isIncident: boolean;
}

export interface SimulateMatchResponse {
  matches: MatchExplanation[];
  memoryCount: number;
  isSampleOnly: boolean;
  corpusDistribution: ThresholdPoint[];
  evaluatedAt: string;
}

export interface LoadDemoCounts {
  drills: number;
  incidents: number;
}

export type DraftOutcome =
  | { ok: true; drillId: string; title: string; serviceName: string }
  | { ok: false; errors: string[] };

export type FeedbackTargetKind = 'drill' | 'match';
export type FeedbackReason = 'helpful' | 'realistic' | 'outdated' | 'wrong_match' | 'too_easy' | 'too_hard';

export interface FeedbackSummary {
  targetKind: FeedbackTargetKind;
  targetId: string;
  upvotes: number;
  downvotes: number;
  outdatedCount: number;
  wrongMatchCount: number;
  avgConfidence: number | null;
  needsReview: boolean;
}

export interface ProjectBootstrapResponse {
  settings: FireDrillSettings;
  drills: DrillScenario[];
}

export interface IssuePanelDataResponse {
  settings: FireDrillSettings;
  match: IssueMatchResponse;
  linkedPages: Record<string, string>;
}
