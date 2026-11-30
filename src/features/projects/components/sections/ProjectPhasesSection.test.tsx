import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import ProjectPhasesSection from "./ProjectPhasesSection"
import type { ProjectPhase } from "@/features/projects/types/phase.types"

const createPhaseAsync = vi.fn()
const updatePhaseAsync = vi.fn()
const reorderPhasesAsync = vi.fn()
const deletePhaseAsync = vi.fn()

let mockPhases: ProjectPhase[] = []

vi.mock("@/features/projects/hooks/useProjectPhasesQuery", () => ({
  useProjectPhasesQuery: () => ({
    data: mockPhases,
    isLoading: false,
  }),
  useCreateProjectPhaseMutation: () => ({
    mutateAsync: createPhaseAsync,
    isPending: false,
  }),
  useUpdateProjectPhaseMutation: () => ({
    mutateAsync: updatePhaseAsync,
    isPending: false,
  }),
  useReorderProjectPhasesMutation: () => ({
    mutateAsync: reorderPhasesAsync,
    isPending: false,
  }),
  useDeleteProjectPhaseMutation: () => ({
    mutateAsync: deletePhaseAsync,
    isPending: false,
  }),
}))

function renderWithQuery(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>)
}

describe("ProjectPhasesSection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    createPhaseAsync.mockResolvedValue({})
    updatePhaseAsync.mockResolvedValue({})
    reorderPhasesAsync.mockResolvedValue([])
    deletePhaseAsync.mockResolvedValue(true)

    mockPhases = [
      {
        id: "ph-1",
        projectId: "proj-1",
        name: "Phase 1 — Discovery",
        description: "Requirements",
        status: "COMPLETED",
        color: "#10b981",
        startDate: "2026-10-01T00:00:00Z",
        endDate: "2026-10-15T00:00:00Z",
        sortOrder: 0,
        createdById: "u-1",
        taskCount: 4,
        completedTaskCount: 4,
        createdAt: "2026-10-01T00:00:00Z",
        updatedAt: "2026-10-15T00:00:00Z",
      },
      {
        id: "ph-2",
        projectId: "proj-1",
        name: "Sprint 2 — Build",
        description: "Core APIs",
        status: "ACTIVE",
        color: "#6366f1",
        startDate: "2026-10-16T00:00:00Z",
        endDate: "2026-10-31T00:00:00Z",
        sortOrder: 1,
        createdById: "u-1",
        taskCount: 6,
        completedTaskCount: 3,
        createdAt: "2026-10-16T00:00:00Z",
        updatedAt: "2026-10-20T00:00:00Z",
      },
    ]
  })

  it("renders phases with task completion progress", () => {
    renderWithQuery(<ProjectPhasesSection projectId="proj-1" canManage={true} />)

    expect(screen.getByText("Phase 1 — Discovery")).toBeInTheDocument()
    expect(screen.getByText("4 / 4 tasks done (100%)")).toBeInTheDocument()
    expect(screen.getByText("Sprint 2 — Build")).toBeInTheDocument()
    expect(screen.getByText("3 / 6 tasks done (50%)")).toBeInTheDocument()
  })

  it("opens create modal, validates, and creates a new phase", async () => {
    renderWithQuery(<ProjectPhasesSection projectId="proj-1" canManage={true} />)

    fireEvent.click(screen.getByRole("button", { name: /new phase \/ sprint/i }))
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Sprint 3 — Launch" },
    })
    fireEvent.click(screen.getByRole("button", { name: /create phase/i }))

    await waitFor(() => {
      expect(createPhaseAsync).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Sprint 3 — Launch",
          status: "PLANNED",
        })
      )
    })
  })

  it("reorders and deletes a phase", async () => {
    renderWithQuery(<ProjectPhasesSection projectId="proj-1" canManage={true} />)

    fireEvent.click(screen.getByLabelText('Move "Phase 1 — Discovery" down'))
    await waitFor(() => {
      expect(reorderPhasesAsync).toHaveBeenCalledWith(["ph-2", "ph-1"])
    })

    fireEvent.click(screen.getByLabelText('Delete "Sprint 2 — Build"'))
    fireEvent.click(screen.getByRole("button", { name: /^delete phase$/i }))
    await waitFor(() => {
      expect(deletePhaseAsync).toHaveBeenCalledWith("ph-2")
    })
  })
})
