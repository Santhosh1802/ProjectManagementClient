export type ExpenseCategory =
  | "SOFTWARE"
  | "INFRASTRUCTURE"
  | "CONTRACTOR"
  | "TRAVEL"
  | "HARDWARE"
  | "OTHER"

export type BudgetHealthStatus =
  | "UNCONFIGURED"
  | "HEALTHY"
  | "WARNING"
  | "OVER_BUDGET"

export interface TimeEntry {
  id: string
  taskId: string
  taskTitle: string
  projectId: string
  projectName: string
  userId: string
  userFullName: string
  userEmail: string
  description: string | null
  startedAt: string
  endedAt: string | null
  durationMinutes: number | null
  billable: boolean
  hourlyRateSnapshot: number | null
  billableAmount: number
  running: boolean
  createdAt: string
  updatedAt: string
}

export interface TaskTimeSummary {
  taskId: string
  estimatedHours: number | null
  loggedMinutes: number
  billableMinutes: number
  loggedHours: number
  progressPercent: number | null
  overrun: boolean
  entries: TimeEntry[]
}

export interface TimesheetResponse {
  weekStart: string
  weekEnd: string
  userId: string
  userFullName: string
  totalMinutes: number
  billableMinutes: number
  totalHours: number
  billableAmount: number
  dailyMinutes: Record<string, number>
  entries: TimeEntry[]
}

export interface ProjectExpense {
  id: string
  projectId: string
  title: string
  category: ExpenseCategory
  amount: number
  incurredDate: string
  notes: string | null
  billable: boolean
  createdById: string | null
  createdByName: string
  createdAt: string
}

export interface MemberCapacityUtilization {
  userId: string
  fullName: string
  email: string
  projectRole: string
  weeklyCapacityHours: number
  effectiveHourlyRate: number | null
  openTaskCount: number
  estimatedOpenHours: number
  loggedMinutesThisWeek: number
  loggedHoursThisWeek: number
  totalLoggedMinutes: number
  totalLoggedHours: number
  laborCost: number
  weeklyUtilizationPercent: number
  overallocated: boolean
}

export interface ProjectBudgetSummary {
  projectId: string
  budgetAmount: number | null
  budgetCurrency: string
  defaultHourlyRate: number | null
  budgetAlertThreshold: number
  totalLoggedMinutes: number
  billableMinutes: number
  totalLoggedHours: number
  laborCost: number
  expensesTotal: number
  billableExpensesTotal: number
  totalBurn: number
  remainingBudget: number | null
  burnPercent: number | null
  healthStatus: BudgetHealthStatus
  memberUtilizations: MemberCapacityUtilization[]
  expenses: ProjectExpense[]
}

export interface StartTimerRequest {
  taskId: string
  description?: string
  billable?: boolean
}

export interface StopTimerRequest {
  description?: string
  billable?: boolean
}

export interface CreateTimeEntryRequest {
  taskId: string
  durationMinutes: number
  startedAt?: string
  description?: string
  billable?: boolean
}

export interface UpdateTimeEntryRequest {
  durationMinutes?: number
  startedAt?: string
  description?: string
  billable?: boolean
}

export interface GetTimesheetParams {
  weekStart?: string
  userId?: string
  projectId?: string
  billableOnly?: boolean
}

export interface UpdateProjectBudgetRequest {
  budgetAmount?: number | null
  clearBudgetAmount?: boolean
  budgetCurrency?: string
  defaultHourlyRate?: number | null
  clearDefaultHourlyRate?: boolean
  budgetAlertThreshold?: number
}

export interface UpdateMemberCapacityRequest {
  weeklyCapacityHours: number
  hourlyRate?: number | null
  clearHourlyRate?: boolean
}

export interface CreateProjectExpenseRequest {
  title: string
  category: ExpenseCategory
  amount: number
  incurredDate?: string
  notes?: string
  billable?: boolean
}
