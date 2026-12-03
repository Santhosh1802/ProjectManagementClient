import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen } from "@testing-library/react"
import { renderWithProviders } from "@/test/testUtils"
import ReportsPage from "./ReportsPage"
import * as analyticsHooks from "@/features/analytics/hooks/useAnalyticsQuery"
import * as projectHooks from "@/features/projects/hooks/useProjectsQuery"
import * as reportPrint from "@/features/analytics/utils/reportPrint"
import type { HistoricalAnalytics } from "@/features/analytics/types/analytics.types"

vi.mock("@/features/analytics/hooks/useAnalyticsQuery", () => ({
  useHistoricalAnalyticsQuery: vi.fn(),
  useCaptureSnapshotMutation: vi.fn(),
}))

vi.mock("@/features/projects/hooks/useProjectsQuery", () => ({
  useProjectsQuery: vi.fn(),
}))

vi.mock("@/features/analytics/utils/reportPrint", () => ({
  printExecutiveReport: vi.fn(),
}))

const mockHistorical: HistoricalAnalytics = {
  projectId: null,
  projectName: "All Accessible Projects",
  rangeDays: 30,
  rangeStart: "2026-11-04",
  rangeEnd: "2026-12-03",
  burndown: [
    {
      date: "2026-12-01",
      totalScope: 20,
      remainingTasks: 12,
      completedTasks: 8,
      idealRemaining: 10,
    },
    {
      date: "2026-12-02",
      totalScope: 20,
      remainingTasks: 9,
      completedTasks: 11,
      idealRemaining: 5,
    },
  ],
  velocity: [
    {
      periodLabel: "Nov 30",
      periodStart: "2026-11-30",
      periodEnd: "2026-12-06",
      createdCount: 6,
      completedCount: 5,
      loggedHours: 32.5,
    },
  ],
  cycleTime: {
    avgCycleTimeHours: 14.5,
    medianCycleTimeHours: 11.2,
    avgLeadTimeHours: 28.4,
    sampleSize: 18,
    avgCycleTimeByPriority: {
      URGENT: 6.2,
      HIGH: 12.1,
      MEDIUM: 16.4,
      LOW: 24.0,
    },
    slowestTasks: [
      {
        taskId: "task-stuck-1",
        title: "Refactor Billing Pipeline",
        taskStatus: "IN_PROGRESS",
        taskPriority: "HIGH",
        assignedToName: "Alice Dev",
        ageHours: 96.0,
        overdue: true,
      },
    ],
  },
  timeBudgetReport: [
    {
      projectId: "proj-1",
      projectName: "Enterprise Portal",
      projectStatus: "ACTIVE",
      loggedHours: 80,
      billableHours: 72,
      budgetAmount: 15000,
      budgetCurrency: "USD",
      totalBurn: 9200,
      burnPercent: 61.3,
      healthStatus: "HEALTHY",
    },
  ],
}

describe("ReportsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(projectHooks.useProjectsQuery).mockReturnValue({
      data: {
        content: [{ id: "proj-1", name: "Enterprise Portal" }],
      },
    } as unknown as ReturnType<typeof projectHooks.useProjectsQuery>)

    vi.mocked(analyticsHooks.useHistoricalAnalyticsQuery).mockReturnValue({
      data: mockHistorical,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof analyticsHooks.useHistoricalAnalyticsQuery>)

    vi.mocked(analyticsHooks.useCaptureSnapshotMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof analyticsHooks.useCaptureSnapshotMutation>)
  })

  it("renders cycle time KPIs, bottlenecks, time/budget table, and triggers print PDF export", () => {
    renderWithProviders(<ReportsPage />)

    expect(
      screen.getByText("Historical Analytics & Reports")
    ).toBeInTheDocument()
    expect(screen.getByText("14.5h")).toBeInTheDocument()
    expect(screen.getByText("11.2h")).toBeInTheDocument()
    expect(screen.getByText("28.4h")).toBeInTheDocument()
    expect(screen.getByText("18")).toBeInTheDocument()
    expect(screen.getByText("Refactor Billing Pipeline")).toBeInTheDocument()
    expect(screen.getByText("Enterprise Portal")).toBeInTheDocument()
    expect(screen.getByText("$15,000.00")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /Print \/ PDF/i }))
    expect(reportPrint.printExecutiveReport).toHaveBeenCalledWith(mockHistorical)
  })
})
