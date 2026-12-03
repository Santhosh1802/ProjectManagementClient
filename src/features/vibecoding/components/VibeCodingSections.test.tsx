import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ProjectVibeCodingSection } from "./ProjectVibeCodingSection"
import { TaskVibeCodingSection } from "./TaskVibeCodingSection"

const mockConfig = {
  id: "cfg-1",
  projectId: "proj-1",
  vibeCodingEnabled: true,
  primaryAgentTool: "ANTIGRAVITY" as const,
  defaultModel: "gemini-2.5-pro",
  requireHumanReviewGate: true,
  requireVerificationPass: true,
  monthlyAiBudgetUsd: 250,
  architectureContext: "React + Spring Boot modular monolith",
  codingConstraints: "Strict TypeScript, zero horizontal overflow",
  verificationCommands: "npx vitest run && npm run build",
}

const mockAnalytics = {
  projectId: "proj-1",
  vibeCodingEnabled: true,
  totalAgentRuns: 12,
  passedRuns: 11,
  verificationPassRate: 91.7,
  totalTokensUsed: 145000,
  totalCostUsd: 18.45,
  monthlyAiBudgetUsd: 250,
  budgetUtilizationPct: 7.4,
  humanVerifiedTasksCount: 8,
  needsReviewTasksCount: 2,
}

const mockSpec = {
  id: "spec-1",
  taskId: "task-1",
  projectId: "proj-1",
  promptBrief: "Build vibe-coding telemetry cards",
  acceptanceCriteria: "All Vitest suites pass",
  targetFiles: "src/features/vibecoding/...",
  reviewGateStatus: "NEEDS_REVIEW" as const,
}

const mockPromptBundle = {
  taskKey: "TASK-ABCD1234",
  recommendedTool: "ANTIGRAVITY" as const,
  recommendedModel: "gemini-2.5-pro",
  markdownPrompt: "# TASK-ABCD1234\nBuild vibe-coding telemetry cards",
}

const mockRuns = [
  {
    id: "run-1",
    taskId: "task-1",
    projectId: "proj-1",
    agentTool: "ANTIGRAVITY" as const,
    modelName: "gemini-2.5-pro",
    promptSummary: "Generated V19 migration and VibeCodingService",
    filesChangedCount: 8,
    tokensUsed: 24000,
    estimatedCostUsd: 0.14,
    verificationStatus: "PASSED" as const,
    linkedPrUrl: "https://github.com/acme/devflow/pull/99",
    createdAt: "2026-12-03T08:00:00Z",
  },
]

const noopMutation = { mutateAsync: vi.fn(), isPending: false }

vi.mock("../hooks/useVibeCodingQuery", () => ({
  useProjectAiConfigQuery: () => ({ data: mockConfig, isLoading: false }),
  useProjectAiAnalyticsQuery: () => ({ data: mockAnalytics }),
  useUpdateProjectAiConfigMutation: () => noopMutation,
  useTaskAiSpecQuery: () => ({ data: mockSpec, isLoading: false }),
  useTaskAgentPromptBundleQuery: () => ({ data: mockPromptBundle }),
  useTaskAgentRunsQuery: () => ({ data: mockRuns, isLoading: false }),
  useUpdateTaskAiSpecMutation: () => noopMutation,
  useUpdateTaskReviewGateMutation: () => noopMutation,
  useLogTaskAgentRunMutation: () => noopMutation,
  useDeleteTaskAgentRunMutation: () => noopMutation,
}))

function wrap(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe("Phase 28 AI-Native & Vibe-Coding Hub UI", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders Project Vibe-Coding Hub with analytics KPIs and context pack form", () => {
    wrap(<ProjectVibeCodingSection projectId="proj-1" canManage={true} />)

    expect(screen.getByText("AI-Native & Vibe-Coding Hub")).toBeInTheDocument()
    expect(screen.getByText("Vibe-Coding Active")).toBeInTheDocument()
    expect(screen.getByText("91.7%")).toBeInTheDocument()
    expect(screen.getByText("$18.45")).toBeInTheDocument()
    expect(
      screen.getByDisplayValue("React + Spring Boot modular monolith")
    ).toBeInTheDocument()
  })

  it("renders Task AI Spec, Human Review Gate, Copy Agent Prompt, and Agent Runs trail", () => {
    wrap(<TaskVibeCodingSection taskId="task-1" canEdit={true} />)

    expect(screen.getByText("AI Vibe-Coding Spec & Agent Runs")).toBeInTheDocument()
    expect(screen.getByText("Needs Human Review")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /copy agent prompt/i })).toBeInTheDocument()
    expect(
      screen.getByText("Generated V19 migration and VibeCodingService")
    ).toBeInTheDocument()
  })
})
