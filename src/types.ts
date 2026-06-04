/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface MeetingOverview {
  title: string;
  dateTime: string;
  participants: string[];
  purpose: string;
  mainAgenda: string[];
}

export interface SpeakerDiscussion {
  speaker: string;
  role?: string;
  opinions: string[];
  proposals: string[];
  concerns: string[];
  commitments: string[];
}

export interface KeyDiscussionPoint {
  topic: string;
  context: string[];
  importantDetails: string[];
}

export interface Decision {
  no: number;
  content: string;
  context?: string;
  dependencies?: string;
}

export interface ActionItem {
  no: number;
  task: string;
  owner: string;
  deadline: string;
  status: string;
}

export interface RiskAndIssue {
  type: "CONFIRMED_ISSUE" | "POTENTIAL_RISK";
  content: string;
  source?: string;
  riskLevel?: "HIGH" | "MEDIUM" | "LOW" | "uncertain";
}

export interface OpenQuestion {
  question: string;
  followUpRequired?: string;
}

export interface NextStep {
  stepName: string;
  notes?: string;
}

export interface ConfidenceNote {
  topic: string;
  uncertaintyExplanation: string;
}

export interface MeetingMinutesData {
  id: string;
  overview: MeetingOverview;
  executiveSummary: string[];
  currentStatus?: string;
  speakerDiscussions: SpeakerDiscussion[];
  keyDiscussionPoints: KeyDiscussionPoint[];
  decisions: Decision[];
  actionItems: ActionItem[];
  risksAndIssues: RiskAndIssue[];
  openQuestions: string[];
  nextSteps: NextStep[];
  confidenceNotes: ConfidenceNote[];
  createdAt: string;
}

export interface PreservedTerm {
  original: string;
  category: string;
}
