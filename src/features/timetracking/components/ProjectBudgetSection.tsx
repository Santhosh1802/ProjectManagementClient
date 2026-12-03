import { useEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Loader2,
  Plus,
  Receipt,
  Settings2,
  Trash2,
  Wallet,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { cn } from "@/lib/utils"
import {
  useCreateProjectExpenseMutation,
  useDeleteProjectExpenseMutation,
  useProjectBudgetQuery,
  useUpdateProjectBudgetMutation,
} from "../hooks/useTimeTrackingQuery"
import {
  BUDGET_CURRENCIES,
  EXPENSE_CATEGORIES,
  createExpenseSchema,
  projectBudgetSettingsSchema,
  type CreateExpenseFormValues,
  type ProjectBudgetSettingsFormValues,
} from "../schemas/timetracking.schema"
import type {
  BudgetHealthStatus,
  ExpenseCategory,
  ProjectBudgetSummary,
} from "../types/timetracking.types"
import { formatCurrency, formatHours } from "../utils/timeFormat"

interface ProjectBudgetSectionProps {
  projectId: string
  canManage?: boolean
}

function getHealthBadgeProps(status: BudgetHealthStatus): {
  label: string
  className: string
} {
  switch (status) {
    case "OVER_BUDGET":
      return {
        label: "Over Budget",
        className: "bg-destructive/15 text-destructive border-destructive/30",
      }
    case "WARNING":
      return {
        label: "Approaching Limit",
        className:
          "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
      }
    case "HEALTHY":
      return {
        label: "Healthy",
        className:
          "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
      }
    default:
      return {
        label: "Unconfigured",
        className: "bg-muted text-muted-foreground border-border",
      }
  }
}

function formatCategoryLabel(cat: ExpenseCategory): string {
  return cat.charAt(0) + cat.slice(1).toLowerCase()
}

/* ============================================================
   Isolated Dialog: Configure Budget Settings
   ============================================================ */
function BudgetSettingsDialog({
  open,
  onOpenChange,
  projectId,
  summary,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  summary: ProjectBudgetSummary
}) {
  const updateMutation = useUpdateProjectBudgetMutation(projectId)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectBudgetSettingsFormValues>({
    resolver: zodResolver(projectBudgetSettingsSchema),
    mode: "onBlur",
    defaultValues: {
      budgetAmount:
        summary.budgetAmount != null ? String(summary.budgetAmount) : "",
      budgetCurrency: (BUDGET_CURRENCIES.includes(
        summary.budgetCurrency as (typeof BUDGET_CURRENCIES)[number]
      )
        ? summary.budgetCurrency
        : "USD") as (typeof BUDGET_CURRENCIES)[number],
      defaultHourlyRate:
        summary.defaultHourlyRate != null
          ? String(summary.defaultHourlyRate)
          : "",
      budgetAlertThreshold: String(summary.budgetAlertThreshold ?? 80),
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      budgetAmount:
        summary.budgetAmount != null ? String(summary.budgetAmount) : "",
      budgetCurrency: (BUDGET_CURRENCIES.includes(
        summary.budgetCurrency as (typeof BUDGET_CURRENCIES)[number]
      )
        ? summary.budgetCurrency
        : "USD") as (typeof BUDGET_CURRENCIES)[number],
      defaultHourlyRate:
        summary.defaultHourlyRate != null
          ? String(summary.defaultHourlyRate)
          : "",
      budgetAlertThreshold: String(summary.budgetAlertThreshold ?? 80),
    })
  }, [open, summary, reset])

  const onSubmit = async (values: ProjectBudgetSettingsFormValues) => {
    const parsedBudget = values.budgetAmount?.trim()
      ? Number(values.budgetAmount.trim())
      : null
    const parsedRate = values.defaultHourlyRate?.trim()
      ? Number(values.defaultHourlyRate.trim())
      : null
    const parsedThreshold = Number(values.budgetAlertThreshold)

    try {
      await updateMutation.mutateAsync({
        budgetAmount: parsedBudget,
        clearBudgetAmount:
          parsedBudget === null && summary.budgetAmount != null,
        budgetCurrency: values.budgetCurrency,
        defaultHourlyRate: parsedRate,
        clearDefaultHourlyRate:
          parsedRate === null && summary.defaultHourlyRate != null,
        budgetAlertThreshold: parsedThreshold,
      })
      toast.add({
        type: "success",
        title: "Budget settings saved",
        description: "Updated project budget, default rate, and alert threshold.",
      })
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to save budget settings",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Settings2 className="size-4 text-primary" />
            <DialogTitle>Configure Project Budget</DialogTitle>
          </div>
          <DialogDescription>
            Set total budget cap, currency, default labor rate, and overspend warning threshold.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 space-y-1.5">
              <label htmlFor="budget-amount" className="text-sm font-medium">
                Total Budget
              </label>
              <Input
                id="budget-amount"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 25000"
                disabled={isBusy}
                {...register("budgetAmount")}
              />
              {errors.budgetAmount && (
                <p className="text-xs text-destructive">
                  {errors.budgetAmount.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="budget-currency" className="text-sm font-medium">
                Currency
              </label>
              <Controller
                name="budgetCurrency"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => val && field.onChange(val)}
                    disabled={isBusy}
                  >
                    <SelectTrigger id="budget-currency" className="w-full">
                      <SelectValue>{field.value}</SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {BUDGET_CURRENCIES.map((cur) => (
                        <SelectItem key={cur} value={cur}>
                          {cur}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="budget-default-rate" className="text-sm font-medium">
                Default Hourly Rate
              </label>
              <Input
                id="budget-default-rate"
                type="number"
                step="0.01"
                min="0"
                placeholder="e.g. 95"
                disabled={isBusy}
                {...register("defaultHourlyRate")}
              />
              {errors.defaultHourlyRate && (
                <p className="text-xs text-destructive">
                  {errors.defaultHourlyRate.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="budget-threshold" className="text-sm font-medium">
                Alert Threshold (%)
              </label>
              <Input
                id="budget-threshold"
                type="number"
                step="1"
                min="1"
                max="100"
                disabled={isBusy}
                {...register("budgetAlertThreshold")}
              />
              {errors.budgetAlertThreshold && (
                <p className="text-xs text-destructive">
                  {errors.budgetAlertThreshold.message}
                </p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy} className="gap-2">
              {isBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Save Budget</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ============================================================
   Isolated Dialog: Add Project Expense
   ============================================================ */
function AddExpenseDialog({
  open,
  onOpenChange,
  projectId,
  currency,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  currency: string
}) {
  const createMutation = useCreateProjectExpenseMutation(projectId)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateExpenseFormValues>({
    resolver: zodResolver(createExpenseSchema),
    mode: "onBlur",
    defaultValues: {
      title: "",
      category: "SOFTWARE",
      amount: "",
      incurredDate: new Date().toISOString().slice(0, 10),
      notes: "",
      billable: true,
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      title: "",
      category: "SOFTWARE",
      amount: "",
      incurredDate: new Date().toISOString().slice(0, 10),
      notes: "",
      billable: true,
    })
  }, [open, reset])

  const onSubmit = async (values: CreateExpenseFormValues) => {
    try {
      await createMutation.mutateAsync({
        title: values.title.trim(),
        category: values.category,
        amount: Number(values.amount),
        incurredDate: values.incurredDate,
        notes: values.notes?.trim() || undefined,
        billable: values.billable,
      })
      toast.add({
        type: "success",
        title: "Expense added",
        description: `Logged "${values.title.trim()}" (${formatCurrency(Number(values.amount), currency)}).`,
      })
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to add expense",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || createMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Receipt className="size-4 text-primary" />
            <DialogTitle>Add Project Expense</DialogTitle>
          </div>
          <DialogDescription>
            Record non-labor project costs (software licenses, cloud infrastructure, contractors, etc.).
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="expense-title" className="text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <Input
              id="expense-title"
              placeholder="e.g. AWS Production Cluster"
              maxLength={150}
              disabled={isBusy}
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="expense-category" className="text-sm font-medium">
                Category
              </label>
              <Controller
                name="category"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => val && field.onChange(val)}
                    disabled={isBusy}
                  >
                    <SelectTrigger id="expense-category" className="w-full">
                      <SelectValue>
                        {formatCategoryLabel(field.value)}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {EXPENSE_CATEGORIES.map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          {formatCategoryLabel(cat)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="expense-amount" className="text-sm font-medium">
                Amount ({currency}) <span className="text-destructive">*</span>
              </label>
              <Input
                id="expense-amount"
                type="number"
                step="0.01"
                min="0.01"
                placeholder="0.00"
                disabled={isBusy}
                {...register("amount")}
              />
              {errors.amount && (
                <p className="text-xs text-destructive">
                  {errors.amount.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="expense-date" className="text-sm font-medium">
              Incurred Date
            </label>
            <Input
              id="expense-date"
              type="date"
              disabled={isBusy}
              {...register("incurredDate")}
            />
            {errors.incurredDate && (
              <p className="text-xs text-destructive">
                {errors.incurredDate.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="expense-notes" className="text-sm font-medium">
              Notes (optional)
            </label>
            <Textarea
              id="expense-notes"
              placeholder="Invoice ID or vendor details..."
              className="min-h-16"
              maxLength={500}
              disabled={isBusy}
              {...register("notes")}
            />
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border bg-muted/20 p-2.5">
            <Controller
              name="billable"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="expense-billable"
                  checked={field.value}
                  disabled={isBusy}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              )}
            />
            <label
              htmlFor="expense-billable"
              className="cursor-pointer text-sm font-medium"
            >
              Client billable expense
            </label>
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy} className="gap-2">
              {isBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Add Expense</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ============================================================
   Main Section Component
   ============================================================ */
export function ProjectBudgetSection({
  projectId,
  canManage = false,
}: ProjectBudgetSectionProps) {
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [expenseOpen, setExpenseOpen] = useState(false)

  const {
    data: summary,
    isLoading,
    error,
  } = useProjectBudgetQuery(projectId, Boolean(projectId))
  const deleteExpenseMutation = useDeleteProjectExpenseMutation(projectId)

  const handleDeleteExpense = async (expenseId: string, title: string) => {
    try {
      await deleteExpenseMutation.mutateAsync(expenseId)
      toast.add({
        type: "success",
        title: "Expense deleted",
        description: `Removed "${title}" from project expenses.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to delete expense",
        description: getApiErrorMessage(err),
      })
    }
  }

  const currency = summary?.budgetCurrency ?? "USD"
  const healthBadge = getHealthBadgeProps(
    summary?.healthStatus ?? "UNCONFIGURED"
  )

  const laborSharePct =
    summary?.budgetAmount && summary.budgetAmount > 0
      ? Math.min(100, (summary.laborCost / summary.budgetAmount) * 100)
      : 0
  const expenseSharePct =
    summary?.budgetAmount && summary.budgetAmount > 0
      ? Math.min(
          Math.max(0, 100 - laborSharePct),
          (summary.expensesTotal / summary.budgetAmount) * 100
        )
      : 0

  return (
    <div className="rounded-xl border bg-card min-w-0">
      <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Wallet className="size-4 shrink-0 text-primary" />
            <h2 className="font-semibold">Project Budget &amp; Expenses</h2>
            {!isLoading && summary && (
              <Badge
                variant="outline"
                className={cn("text-[10px] font-semibold", healthBadge.className)}
              >
                {healthBadge.label}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Track billable labor cost, non-labor expenses, and budget burn in real time.
          </p>
        </div>

        {canManage && summary && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSettingsOpen(true)}
              className="gap-1.5"
            >
              <Settings2 className="size-3.5" />
              <span>Configure Budget</span>
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={() => setExpenseOpen(true)}
              className="gap-1.5"
            >
              <Plus className="size-3.5" />
              <span>Add Expense</span>
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-5 p-5">
        {isLoading ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-20 w-full rounded-lg" />
              ))}
            </div>
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
        ) : error || !summary ? (
          <Alert variant="destructive">
            <AlertTitle>Unable to load project budget</AlertTitle>
            <AlertDescription>
              {getApiErrorMessage(error, "Could not fetch budget metrics.")}
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {summary.healthStatus === "OVER_BUDGET" && (
              <Alert variant="destructive">
                <AlertTriangle className="size-4" />
                <AlertTitle>Project budget exceeded</AlertTitle>
                <AlertDescription>
                  Total burn ({formatCurrency(summary.totalBurn, currency)}) has exceeded the configured budget of{" "}
                  {formatCurrency(summary.budgetAmount, currency)} ({summary.burnPercent}% burned).
                </AlertDescription>
              </Alert>
            )}

            {summary.healthStatus === "WARNING" && (
              <Alert className="border-amber-500/40 bg-amber-500/10 text-amber-900 dark:text-amber-200">
                <AlertTriangle className="size-4 text-amber-600 dark:text-amber-400" />
                <AlertTitle>Approaching budget threshold</AlertTitle>
                <AlertDescription>
                  {summary.burnPercent}% of the project budget has been consumed (warning threshold:{" "}
                  {summary.budgetAlertThreshold}%).
                </AlertDescription>
              </Alert>
            )}

            {/* 4 KPI Cards */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
              <Card className="min-w-0 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Wallet className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-muted-foreground">
                      Total Budget
                    </p>
                    <p className="truncate text-base font-bold">
                      {summary.budgetAmount != null
                        ? formatCurrency(summary.budgetAmount, currency)
                        : "Not set"}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="min-w-0 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <DollarSign className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-muted-foreground">
                      Total Burn
                    </p>
                    <p className="truncate text-base font-bold">
                      {formatCurrency(summary.totalBurn, currency)}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      Labor {formatCurrency(summary.laborCost, currency)} · Exp{" "}
                      {formatCurrency(summary.expensesTotal, currency)}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="min-w-0 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <Receipt className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-muted-foreground">
                      Remaining
                    </p>
                    <p
                      className={cn(
                        "truncate text-base font-bold",
                        summary.remainingBudget != null &&
                          summary.remainingBudget < 0 &&
                          "text-destructive"
                      )}
                    >
                      {summary.remainingBudget != null
                        ? formatCurrency(summary.remainingBudget, currency)
                        : "—"}
                    </p>
                  </div>
                </div>
              </Card>

              <Card className="min-w-0 p-3.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                    <Clock className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[11px] text-muted-foreground">
                      Billable Hours
                    </p>
                    <p className="truncate text-base font-bold">
                      {formatHours(summary.billableMinutes / 60)}
                    </p>
                    <p className="truncate text-[10px] text-muted-foreground">
                      of {formatHours(summary.totalLoggedHours)} total
                    </p>
                  </div>
                </div>
              </Card>
            </div>

            {/* Segmented Burn Progress Bar */}
            {summary.budgetAmount != null && summary.budgetAmount > 0 && (
              <div className="space-y-2 rounded-lg border bg-muted/20 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-foreground">
                    Budget Consumption
                  </span>
                  <span
                    className={cn(
                      "font-semibold",
                      summary.healthStatus === "OVER_BUDGET"
                        ? "text-destructive"
                        : summary.healthStatus === "WARNING"
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-primary"
                    )}
                  >
                    {summary.burnPercent ?? 0}% burned
                  </span>
                </div>
                <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all duration-300",
                      summary.healthStatus === "OVER_BUDGET"
                        ? "bg-destructive"
                        : "bg-primary"
                    )}
                    style={{ width: `${laborSharePct}%` }}
                    title={`Labor: ${formatCurrency(summary.laborCost, currency)}`}
                  />
                  <div
                    className="h-full bg-amber-500 transition-all duration-300"
                    style={{ width: `${expenseSharePct}%` }}
                    title={`Expenses: ${formatCurrency(summary.expensesTotal, currency)}`}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-primary" />
                    Labor ({formatCurrency(summary.laborCost, currency)})
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="size-2 rounded-full bg-amber-500" />
                    Expenses ({formatCurrency(summary.expensesTotal, currency)})
                  </span>
                </div>
              </div>
            )}

            {/* Expenses Ledger */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold">Expenses Ledger</h3>
                <span className="text-xs text-muted-foreground">
                  {summary.expenses.length}{" "}
                  {summary.expenses.length === 1 ? "item" : "items"}
                </span>
              </div>

              {summary.expenses.length === 0 ? (
                <div className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                  No project expenses recorded yet.
                </div>
              ) : (
                <div className="w-full overflow-x-auto rounded-lg border">
                  <table className="w-full min-w-[560px] border-collapse text-xs">
                    <thead>
                      <tr className="border-b bg-muted/40 text-muted-foreground">
                        <th className="px-3 py-2 text-left font-medium">Title</th>
                        <th className="px-3 py-2 text-left font-medium">
                          Category
                        </th>
                        <th className="px-3 py-2 text-left font-medium">Date</th>
                        <th className="px-3 py-2 text-left font-medium">
                          Billable
                        </th>
                        <th className="px-3 py-2 text-right font-medium">
                          Amount
                        </th>
                        {canManage && (
                          <th className="px-3 py-2 text-right font-medium">
                            Action
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {summary.expenses.map((expense) => (
                        <tr
                          key={expense.id}
                          className="border-b last:border-b-0 hover:bg-muted/20"
                        >
                          <td className="max-w-[220px] px-3 py-2.5">
                            <p className="truncate font-medium text-foreground">
                              {expense.title}
                            </p>
                            {expense.notes && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {expense.notes}
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge variant="outline" className="text-[10px]">
                              {formatCategoryLabel(expense.category)}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-muted-foreground">
                            {expense.incurredDate}
                          </td>
                          <td className="px-3 py-2.5">
                            <Badge
                              variant={expense.billable ? "secondary" : "outline"}
                              className="text-[10px]"
                            >
                              {expense.billable ? "Billable" : "Internal"}
                            </Badge>
                          </td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                            {formatCurrency(expense.amount, currency)}
                          </td>
                          {canManage && (
                            <td className="px-3 py-2.5 text-right">
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                disabled={deleteExpenseMutation.isPending}
                                className="size-7 text-muted-foreground hover:text-destructive"
                                onClick={() =>
                                  void handleDeleteExpense(
                                    expense.id,
                                    expense.title
                                  )
                                }
                                aria-label={`Delete expense ${expense.title}`}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {canManage && summary && (
        <>
          <BudgetSettingsDialog
            open={settingsOpen}
            onOpenChange={setSettingsOpen}
            projectId={projectId}
            summary={summary}
          />
          <AddExpenseDialog
            open={expenseOpen}
            onOpenChange={setExpenseOpen}
            projectId={projectId}
            currency={currency}
          />
        </>
      )}
    </div>
  )
}
