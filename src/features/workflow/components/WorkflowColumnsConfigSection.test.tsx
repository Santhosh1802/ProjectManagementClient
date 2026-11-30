import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import WorkflowColumnsConfigSection from "./WorkflowColumnsConfigSection"
import * as columnHooks from "../hooks/useWorkflowColumnsQuery"
import type { WorkflowColumn } from "../types/workflowColumn.types"

vi.mock("../hooks/useWorkflowColumnsQuery", () => ({
  useProjectWorkflowColumnsQuery: vi.fn(),
  useCreateWorkflowColumnMutation: vi.fn(),
  useUpdateWorkflowColumnMutation: vi.fn(),
  useReorderWorkflowColumnsMutation: vi.fn(),
  useApplyWorkflowTemplateMutation: vi.fn(),
  useDeleteWorkflowColumnMutation: vi.fn(),
}))

const sampleColumns: WorkflowColumn[] = [
  {
    id: "col-1",
    projectId: "proj-1",
    name: "Backlog",
    description: "Triaged work",
    statusCategory: "TODO",
    color: "#64748b",
    wipLimit: null,
    enforceWipLimit: false,
    archived: false,
    systemDefault: true,
    sortOrder: 0,
    taskCount: 4,
    atWipLimit: false,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "col-2",
    projectId: "proj-1",
    name: "Code Review",
    description: "PR awaiting peer review",
    statusCategory: "IN_PROGRESS",
    color: "#8b5cf6",
    wipLimit: 3,
    enforceWipLimit: true,
    archived: false,
    systemDefault: false,
    sortOrder: 1,
    taskCount: 2,
    atWipLimit: false,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "col-archived",
    projectId: "proj-1",
    name: "Legacy QA",
    description: null,
    statusCategory: "IN_PROGRESS",
    color: "#f59e0b",
    wipLimit: null,
    enforceWipLimit: false,
    archived: true,
    systemDefault: false,
    sortOrder: 2,
    taskCount: 0,
    atWipLimit: false,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
]

describe("WorkflowColumnsConfigSection", () => {
  const reorderMutateAsync = vi.fn().mockResolvedValue([])
  const applyTemplateMutateAsync = vi.fn().mockResolvedValue([])

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(columnHooks.useProjectWorkflowColumnsQuery).mockReturnValue({
      data: sampleColumns,
      isLoading: false,
    } as unknown as ReturnType<typeof columnHooks.useProjectWorkflowColumnsQuery>)

    vi.mocked(columnHooks.useCreateWorkflowColumnMutation).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    } as unknown as ReturnType<typeof columnHooks.useCreateWorkflowColumnMutation>)

    vi.mocked(columnHooks.useUpdateWorkflowColumnMutation).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue({}),
      isPending: false,
    } as unknown as ReturnType<typeof columnHooks.useUpdateWorkflowColumnMutation>)

    vi.mocked(columnHooks.useReorderWorkflowColumnsMutation).mockReturnValue({
      mutateAsync: reorderMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof columnHooks.useReorderWorkflowColumnsMutation>)

    vi.mocked(columnHooks.useApplyWorkflowTemplateMutation).mockReturnValue({
      mutateAsync: applyTemplateMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof columnHooks.useApplyWorkflowTemplateMutation>)

    vi.mocked(columnHooks.useDeleteWorkflowColumnMutation).mockReturnValue({
      mutateAsync: vi.fn().mockResolvedValue(true),
      isPending: false,
    } as unknown as ReturnType<typeof columnHooks.useDeleteWorkflowColumnMutation>)
  })

  it("renders active stages, WIP governance badges, reorders stages, and toggles archived stages", () => {
    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <WorkflowColumnsConfigSection projectId="proj-1" canManage={true} />
      </QueryClientProvider>
    )

    expect(
      screen.getByText("Kanban Workflow & WIP Governance")
    ).toBeInTheDocument()
    expect(screen.getByText("Backlog")).toBeInTheDocument()
    expect(screen.getByText("Code Review")).toBeInTheDocument()
    expect(screen.getByText("Strict WIP: 2/3")).toBeInTheDocument()

    // Reorder Code Review earlier
    fireEvent.click(screen.getByRole("button", { name: 'Move "Code Review" left' }))
    expect(reorderMutateAsync).toHaveBeenCalledWith(["col-2", "col-1"])

    // Reveal archived columns
    fireEvent.click(screen.getByRole("button", { name: /Show Archived Columns \(1\)/i }))
    expect(screen.getByText("Legacy QA")).toBeInTheDocument()
  })
})
