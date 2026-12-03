import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { renderWithProviders } from "@/test/testUtils"
import { ProjectBudgetSection } from "./ProjectBudgetSection"
import * as timeHooks from "../hooks/useTimeTrackingQuery"
import type { ProjectBudgetSummary } from "../types/timetracking.types"

vi.mock("../hooks/useTimeTrackingQuery", () => ({
  useProjectBudgetQuery: vi.fn(),
  useUpdateProjectBudgetMutation: vi.fn(),
  useCreateProjectExpenseMutation: vi.fn(),
  useDeleteProjectExpenseMutation: vi.fn(),
}))

const overBudgetSummary: ProjectBudgetSummary = {
  projectId: "proj-1",
  budgetAmount: 10000,
  budgetCurrency: "USD",
  defaultHourlyRate: 100,
  budgetAlertThreshold: 80,
  totalLoggedMinutes: 4800,
  billableMinutes: 4800,
  totalLoggedHours: 80,
  laborCost: 8000,
  expensesTotal: 3500,
  billableExpensesTotal: 3500,
  totalBurn: 11500,
  remainingBudget: -1500,
  burnPercent: 115,
  healthStatus: "OVER_BUDGET",
  memberUtilizations: [],
  expenses: [
    {
      id: "exp-1",
      projectId: "proj-1",
      title: "AWS Production Cluster",
      category: "INFRASTRUCTURE",
      amount: 3500,
      incurredDate: "2026-12-01",
      notes: "Q4 hosting",
      billable: true,
      createdById: "u-1",
      createdByName: "Alice Owner",
      createdAt: "2026-12-01T10:00:00Z",
    },
  ],
}

describe("ProjectBudgetSection", () => {
  const deleteExpenseAsync = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()
    vi.mocked(timeHooks.useProjectBudgetQuery).mockReturnValue({
      data: overBudgetSummary,
      isLoading: false,
      error: null,
    } as unknown as ReturnType<typeof timeHooks.useProjectBudgetQuery>)

    vi.mocked(timeHooks.useUpdateProjectBudgetMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useUpdateProjectBudgetMutation>)

    vi.mocked(timeHooks.useCreateProjectExpenseMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useCreateProjectExpenseMutation>)

    vi.mocked(timeHooks.useDeleteProjectExpenseMutation).mockReturnValue({
      mutateAsync: deleteExpenseAsync,
      isPending: false,
    } as unknown as ReturnType<typeof timeHooks.useDeleteProjectExpenseMutation>)
  })

  it("displays over-budget alert, burn metrics, and allows authorized managers to delete expenses", async () => {
    deleteExpenseAsync.mockResolvedValueOnce(true)

    renderWithProviders(
      <ProjectBudgetSection projectId="proj-1" canManage={true} />
    )

    expect(screen.getByText("Over Budget")).toBeInTheDocument()
    expect(screen.getByText("Project budget exceeded")).toBeInTheDocument()
    expect(screen.getByText("$10,000.00")).toBeInTheDocument()
    expect(screen.getByText("$11,500.00")).toBeInTheDocument()
    expect(screen.getByText("AWS Production Cluster")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /Configure Budget/i })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /Add Expense/i })
    ).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole("button", {
        name: "Delete expense AWS Production Cluster",
      })
    )
    await waitFor(() => {
      expect(deleteExpenseAsync).toHaveBeenCalledWith("exp-1")
    })
  })

  it("hides budget configuration and expense mutation controls for non-managers", () => {
    renderWithProviders(
      <ProjectBudgetSection projectId="proj-1" canManage={false} />
    )

    expect(
      screen.queryByRole("button", { name: /Configure Budget/i })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Add Expense/i })
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", {
        name: "Delete expense AWS Production Cluster",
      })
    ).not.toBeInTheDocument()
  })
})
