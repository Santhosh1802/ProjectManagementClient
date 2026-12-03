export type AiAgentTool =
  | "ANTIGRAVITY"
  | "CURSOR"
  | "CLAUDE_CODE"
  | "GITHUB_COPILOT"
  | "WINDSURF"
  | "CUSTOM"

export type AiReviewGateStatus =
  | "NOT_STARTED"
  | "AI_GENERATED"
  | "NEEDS_REVIEW"
  | "HUMAN_VERIFIED"
  | "CHANGES_REQUESTED"

export type AiVerificationStatus = "PENDING" | "PASSED" | "FAILED" | "SKIPPED"

export interface ProjectAiConfig {
  id?: string | null
  projectId: string
  vibeCodingEnabled: boolean
  primaryAgentTool: AiAgentTool
  defaultModel: string
  requireHumanReviewGate: boolean
  requireVerificationPass: boolean
  monthlyAiBudgetUsd?: number | null
  architectureContext: string
  codingConstraints: string
  verificationCommands: string
  updatedAt?: string | null
}

export interface UpdateProjectAiConfigRequest {
  vibeCodingEnabled: boolean
  primaryAgentTool: AiAgentTool
  defaultModel: string
  requireHumanReviewGate: boolean
  requireVerificationPass: boolean
  monthlyAiBudgetUsd?: number | null
  architectureContext?: string
  codingConstraints?: string
  verificationCommands?: string
}

export interface ProjectAiAnalytics {
  projectId: string
  vibeCodingEnabled: boolean
  totalAgentRuns: number
  passedRuns: number
  verificationPassRate: number
  totalTokensUsed: number
  totalCostUsd: number
  monthlyAiBudgetUsd?: number | null
  budgetUtilizationPct?: number | null
  humanVerifiedTasksCount: number
  needsReviewTasksCount: number
}

export interface TaskAiSpec {
  id?: string | null
  taskId: string
  projectId: string
  promptBrief: string
  acceptanceCriteria: string
  targetFiles: string
  reviewGateStatus: AiReviewGateStatus
  verifiedByName?: string | null
  verifiedAt?: string | null
  updatedAt?: string | null
}

export interface UpdateTaskAiSpecRequest {
  promptBrief?: string
  acceptanceCriteria?: string
  targetFiles?: string
}

export interface GeneratedAgentPromptBundle {
  taskKey: string
  recommendedTool: AiAgentTool
  recommendedModel: string
  markdownPrompt: string
}

export interface AiAgentRun {
  id: string
  taskId: string
  projectId: string
  triggeredByName?: string | null
  agentTool: AiAgentTool
  modelName: string
  promptSummary: string
  filesChangedCount: number
  tokensUsed: number
  estimatedCostUsd: number
  verificationStatus: AiVerificationStatus
  linkedPrUrl?: string | null
  notes?: string | null
  createdAt: string
}

export interface CreateAiAgentRunRequest {
  agentTool: AiAgentTool
  modelName: string
  promptSummary: string
  filesChangedCount: number
  tokensUsed: number
  estimatedCostUsd: number
  verificationStatus: AiVerificationStatus
  linkedPrUrl?: string
  notes?: string
}
