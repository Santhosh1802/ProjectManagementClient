import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { ProjectGitRepositoriesSection } from "./ProjectGitRepositoriesSection"
import { TaskDevelopmentActivitySection } from "./TaskDevelopmentActivitySection"

vi.mock("../hooks/useGitOpsQuery", () => ({
  useProjectGitRepositoriesQuery: () => ({
    data: [
      {
        id: "repo-1",
        projectId: "proj-1",
        provider: "GITHUB",
        repoFullName: "acme/devflow-api",
        repoUrl: "https://github.com/acme/devflow-api",
        defaultBranch: "main",
        isActive: true,
        webhookUrl: "http://localhost:8080/api/webhooks/git/github",
        webhookSecretPreview: "ghwh_a••••••••9z12",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    isLoading: false,
  }),
  useConnectGitRepositoryMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRotateGitSecretMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteGitRepositoryMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useTaskBranchSuggestionQuery: () => ({
    data: {
      taskKey: "TASK-1234ABCD",
      branchName: "feat/task-1234abcd-implement-git-webhooks",
      checkoutCommand:
        "git fetch origin main && git checkout -b feat/task-1234abcd-implement-git-webhooks origin/main",
      defaultBaseBranch: "main",
    },
    isLoading: false,
  }),
  useTaskGitLinksQuery: () => ({
    data: [
      {
        id: "link-1",
        taskId: "task-1",
        projectId: "proj-1",
        provider: "GITHUB",
        linkType: "PULL_REQUEST",
        externalId: "PR-42",
        title: "#42 feat: HMAC webhook ingestion",
        url: "https://github.com/acme/devflow-api/pull/42",
        branchName: "feat/task-1234abcd-implement-git-webhooks",
        status: "MERGED",
        ciStatus: "PASSING",
        prReviewState: "APPROVED",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ],
    isLoading: false,
  }),
  useAddManualGitLinkMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteTaskGitLinkMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

function wrap(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe("Phase 27 Git-Native DevOps Integration UI", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders connected project Git repositories with webhook URL and secret preview", () => {
    wrap(<ProjectGitRepositoriesSection projectId="proj-1" canManage={true} />)

    expect(screen.getByText("Git Repositories & Webhooks")).toBeInTheDocument()
    expect(screen.getByText("acme/devflow-api")).toBeInTheDocument()
    expect(screen.getByText("http://localhost:8080/api/webhooks/git/github")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /connect repo/i })).toBeInTheDocument()
  })

  it("renders task branch generator and linked PR/CI development activity", () => {
    wrap(<TaskDevelopmentActivitySection taskId="task-1" canEdit={true} />)

    expect(screen.getByText("Development Activity")).toBeInTheDocument()
    expect(screen.getByText("TASK-1234ABCD")).toBeInTheDocument()
    expect(screen.getByText("#42 feat: HMAC webhook ingestion")).toBeInTheDocument()
    expect(screen.getByText("MERGED")).toBeInTheDocument()
    expect(screen.getByText("CI Passing")).toBeInTheDocument()
    expect(screen.getByText("Review: APPROVED")).toBeInTheDocument()
  })
})
