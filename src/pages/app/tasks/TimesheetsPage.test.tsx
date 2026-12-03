import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen } from "@testing-library/react"
import { renderWithProviders } from "@/test/testUtils"
import TimesheetsPage from "./TimesheetsPage"
import * as timeHooks from "@/features/timetracking/hooks/useTimeTrackingQuery"
import * as projectHooks from "@/features/projects/hooks/useProjectsQuery"
import * as taskHooks from "@/features/tasks/hooks/useTasksQuery"
import * as csvExport from "@/lib/csvExport"

vi.mock("@/features/timetracking/hooks/useTimeTrackingQuery", () => ({
  useTimesheetQuery: vi.fn(),
  useDeleteTimeEntryMutation: vi.fn(),
  useLogManualTimeMutation: vi.fn(),
  useUpdateTimeEntryMutation: vi.fn(),
}))

vi.mock("@/features/projects/hooks/useProjectsQuery", () => ({
  useProjectsQuery: vi.fn(),
}))

vi.mock("@/features/tasks/hooks/useTasksQuery", () => ({
  useTasksQuery: vi.fn(),
}))

vi.mock("@/lib/csvExport", () => ({
  downloadCsv: vi.fn(),
}))

describe("TimesheetsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(projectHooks.useProjectsQuery).mockReturnValue({
      data: {
        content: [{ id: "proj-1", name: "Core Platform" }],
      },
    } as unknown as ReturnType<typeof projectHooks.useProjectsQuery>)

    vi.mocked(taskHooks.useTasksQuery).mockReturnValue({
      data: {
        content: [
          {
            id: "task-1",
            title: "Build Timesheets",
            project: { id: "proj-1", name: "Core Platform" },
          },
        ],
      },
    } as unknown as ReturnType<typeof taskHooks.useTasksQuery>)

    vi.mocked(timeHooks.useDeleteTimeEntryMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useDeleteTimeEntryMutation>)

    vi.mocked(timeHooks.useLogManualTimeMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useLogManualTimeMutation>)

    vi.mocked(timeHooks.useUpdateTimeEntryMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useUpdateTimeEntryMutation>)

    vi.mocked(timeHooks.useTimesheetQuery).mockReturnValue({
      data: {
        weekStart: "2026-11-30",
        weekEnd: "2026-12-06",
        userId: "u-1",
        userFullName: "Alice Dev",
        totalMinutes: 180,
        billableMinutes: 120,
        totalHours: 3,
        billableAmount: 240,
        dailyMinutes: {
          "2026-11-30": 120,
          "2026-12-01": 60,
        },
        entries: [
          {
            id: "entry-1",
            taskId: "task-1",
            taskTitle: "Build Timesheets",
            projectId: "proj-1",
            projectName: "Core Platform",
            userId: "u-1",
            userFullName: "Alice Dev",
            userEmail: "alice@example.com",
            description: "Weekly matrix layout",
            startedAt: "2026-11-30T09:00:00Z",
            endedAt: "2026-11-30T11:00:00Z",
            durationMinutes: 120,
            billable: true,
            hourlyRateSnapshot: 120,
            billableAmount: 240,
            running: false,
            createdAt: "2026-11-30T11:00:00Z",
            updatedAt: "2026-11-30T11:00:00Z",
          },
          {
            id: "entry-2",
            taskId: "task-1",
            taskTitle: "Build Timesheets",
            projectId: "proj-1",
            projectName: "Core Platform",
            userId: "u-1",
            userFullName: "Alice Dev",
            userEmail: "alice@example.com",
            description: "Internal sync",
            startedAt: "2026-12-01T14:00:00Z",
            endedAt: "2026-12-01T15:00:00Z",
            durationMinutes: 60,
            billable: false,
            hourlyRateSnapshot: 120,
            billableAmount: 0,
            running: false,
            createdAt: "2026-12-01T15:00:00Z",
            updatedAt: "2026-12-01T15:00:00Z",
          },
        ],
      },
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof timeHooks.useTimesheetQuery>)
  })

  it("renders weekly KPIs, matrix totals, and exports CSV", () => {
    renderWithProviders(<TimesheetsPage />)

    expect(screen.getByText("Weekly Timesheets")).toBeInTheDocument()
    expect(screen.getAllByText("3h").length).toBeGreaterThan(0)
    expect(screen.getByText("$240.00")).toBeInTheDocument()
    expect(screen.getAllByText("Build Timesheets").length).toBeGreaterThan(0)
    expect(screen.getByText("Weekly matrix layout")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Export CSV/i }))
    expect(csvExport.downloadCsv).toHaveBeenCalledTimes(1)
  })
})
