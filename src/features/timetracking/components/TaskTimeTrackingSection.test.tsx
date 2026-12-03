import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { renderWithProviders } from "@/test/testUtils"
import { TaskTimeTrackingSection } from "./TaskTimeTrackingSection"
import * as timeHooks from "../hooks/useTimeTrackingQuery"

vi.mock("../hooks/useTimeTrackingQuery", () => ({
  useTaskTimeSummaryQuery: vi.fn(),
  useActiveTimerQuery: vi.fn(),
  useStartTimerMutation: vi.fn(),
  useStopTimerMutation: vi.fn(),
  useLogManualTimeMutation: vi.fn(),
  useUpdateTimeEntryMutation: vi.fn(),
  useDeleteTimeEntryMutation: vi.fn(),
}))

const mockSummary = {
  taskId: "task-1",
  estimatedHours: 2,
  loggedMinutes: 150,
  billableMinutes: 120,
  loggedHours: 2.5,
  progressPercent: 125,
  overrun: true,
  entries: [
    {
      id: "entry-1",
      taskId: "task-1",
      taskTitle: "Implement API",
      projectId: "proj-1",
      projectName: "Core Platform",
      userId: "u-1",
      userFullName: "Alice Dev",
      userEmail: "alice@example.com",
      description: "Built controller endpoints",
      startedAt: "2026-12-01T09:00:00Z",
      endedAt: "2026-12-01T11:30:00Z",
      durationMinutes: 150,
      billable: true,
      hourlyRateSnapshot: 100,
      billableAmount: 250,
      running: false,
      createdAt: "2026-12-01T11:30:00Z",
      updatedAt: "2026-12-01T11:30:00Z",
    },
  ],
}

describe("TaskTimeTrackingSection", () => {
  const startMutateAsync = vi.fn()
  const stopMutateAsync = vi.fn()
  const deleteMutateAsync = vi.fn()
  const logMutateAsync = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(timeHooks.useTaskTimeSummaryQuery).mockReturnValue({
      data: mockSummary,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof timeHooks.useTaskTimeSummaryQuery>)

    vi.mocked(timeHooks.useActiveTimerQuery).mockReturnValue({
      data: null,
    } as unknown as ReturnType<typeof timeHooks.useActiveTimerQuery>)

    vi.mocked(timeHooks.useStartTimerMutation).mockReturnValue({
      mutateAsync: startMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useStartTimerMutation>)

    vi.mocked(timeHooks.useStopTimerMutation).mockReturnValue({
      mutateAsync: stopMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useStopTimerMutation>)

    vi.mocked(timeHooks.useLogManualTimeMutation).mockReturnValue({
      mutateAsync: logMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useLogManualTimeMutation>)

    vi.mocked(timeHooks.useUpdateTimeEntryMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useUpdateTimeEntryMutation>)

    vi.mocked(timeHooks.useDeleteTimeEntryMutation).mockReturnValue({
      mutateAsync: deleteMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useDeleteTimeEntryMutation>)
  })

  it("renders logged vs estimated progress, overrun badge, and starts a live timer", async () => {
    startMutateAsync.mockResolvedValueOnce({
      ...mockSummary.entries[0],
      id: "entry-live",
      running: true,
    })

    renderWithProviders(
      <TaskTimeTrackingSection
        taskId="task-1"
        taskTitle="Implement API"
        projectId="proj-1"
      />,
      {
        preloadedState: {
          auth: {
            user: {
              id: "u-1",
              firstName: "Alice",
              lastName: "Dev",
              email: "alice@example.com",
              user_role: "USER",
            },
            isAuthenticated: true,
            isLoading: false,
          },
        },
      }
    )

    expect(screen.getByText("Over estimate")).toBeInTheDocument()
    expect(screen.getByText("125% of estimate")).toBeInTheDocument()
    expect(screen.getByText("Built controller endpoints")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Start Timer/i }))
    await waitFor(() => {
      expect(startMutateAsync).toHaveBeenCalledWith({
        taskId: "task-1",
        billable: true,
      })
    })
  })

  it("stops an active timer running on this task and deletes an owned time entry", async () => {
    vi.mocked(timeHooks.useActiveTimerQuery).mockReturnValue({
      data: {
        ...mockSummary.entries[0],
        id: "entry-live",
        running: true,
        startedAt: new Date(Date.now() - 125_000).toISOString(),
      },
    } as unknown as ReturnType<typeof timeHooks.useActiveTimerQuery>)

    stopMutateAsync.mockResolvedValueOnce({
      ...mockSummary.entries[0],
      durationMinutes: 2,
    })
    deleteMutateAsync.mockResolvedValueOnce(true)

    renderWithProviders(
      <TaskTimeTrackingSection
        taskId="task-1"
        taskTitle="Implement API"
        projectId="proj-1"
      />,
      {
        preloadedState: {
          auth: {
            user: {
              id: "u-1",
              firstName: "Alice",
              lastName: "Dev",
              email: "alice@example.com",
              user_role: "USER",
            },
            isAuthenticated: true,
            isLoading: false,
          },
        },
      }
    )

    fireEvent.click(screen.getByRole("button", { name: /Stop/i }))
    await waitFor(() => {
      expect(stopMutateAsync).toHaveBeenCalled()
    })

    fireEvent.click(screen.getByRole("button", { name: "Delete time entry" }))
    await waitFor(() => {
      expect(deleteMutateAsync).toHaveBeenCalledWith({
        entryId: "entry-1",
        taskId: "task-1",
        projectId: "proj-1",
      })
    })
  })
})
