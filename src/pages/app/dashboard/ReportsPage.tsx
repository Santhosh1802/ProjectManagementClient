import { useState } from "react"
import {
  Camera,
  CheckCircle2,
  Clock3,
  Download,
  Gauge,
  Loader2,
  Printer,
  Timer,
} from "lucide-react"

import PageContainer from "@/components/common/PageContainer"
import PageHeader from "@/components/common/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { downloadCsv } from "@/lib/csvExport"
import { useProjectsQuery } from "@/features/projects/hooks/useProjectsQuery"
import {
  useCaptureSnapshotMutation,
  useHistoricalAnalyticsQuery,
} from "@/features/analytics/hooks/useAnalyticsQuery"
import { HistoricalAnalyticsCharts } from "@/features/analytics/components/HistoricalAnalyticsCharts"
import { printExecutiveReport } from "@/features/analytics/utils/reportPrint"

const RANGE_OPTIONS = [
  { value: "14", label: "Last 14 Days" },
  { value: "30", label: "Last 30 Days" },
  { value: "60", label: "Last 60 Days" },
  { value: "90", label: "Last 90 Days" },
] as const

export default function ReportsPage() {
  const [selectedProjectId, setSelectedProjectId] = useState<string>("ALL")
  const [rangeDays, setRangeDays] = useState<string>("30")

  const projectIdParam = selectedProjectId !== "ALL" ? selectedProjectId : null
  const numericDays = Number(rangeDays) || 30

  const { data: projectsData } = useProjectsQuery({
    page: 0,
    size: 100,
    sortBy: "name",
    sortOrder: "asc",
  })
  const projects = projectsData?.content ?? []

  const {
    data: historical,
    isLoading,
    error,
  } = useHistoricalAnalyticsQuery(projectIdParam, numericDays)

  const captureMutation = useCaptureSnapshotMutation(projectIdParam)

  const selectedProjectLabel =
    selectedProjectId === "ALL"
      ? "All Accessible Projects"
      : projects.find((p) => p.id === selectedProjectId)?.name ??
        "Selected Project"

  const selectedRangeLabel =
    RANGE_OPTIONS.find((r) => r.value === rangeDays)?.label ?? "Last 30 Days"

  const handleCaptureSnapshot = async () => {
    if (!projectIdParam) return
    try {
      await captureMutation.mutateAsync(projectIdParam)
      toast.add({
        type: "success",
        title: "Snapshot captured",
        description: `Recorded today's daily metric snapshot for ${selectedProjectLabel}.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Unable to capture snapshot",
        description: getApiErrorMessage(err),
      })
    }
  }

  const handleExportBurndownCsv = () => {
    if (!historical) return
    downloadCsv(`burndown-${historical.rangeStart}.csv`, historical.burndown, [
      { header: "Date", accessor: (r) => r.date },
      { header: "Total Scope", accessor: (r) => r.totalScope },
      { header: "Remaining Tasks", accessor: (r) => r.remainingTasks },
      { header: "Completed Tasks", accessor: (r) => r.completedTasks },
      { header: "Ideal Remaining", accessor: (r) => r.idealRemaining },
    ])
    toast.add({
      type: "success",
      title: "Burndown CSV exported",
      description: `Exported ${historical.burndown.length} daily data points.`,
    })
  }

  const handleExportVelocityCsv = () => {
    if (!historical) return
    downloadCsv(`velocity-${historical.rangeStart}.csv`, historical.velocity, [
      { header: "Week", accessor: (r) => r.periodLabel },
      { header: "Start Date", accessor: (r) => r.periodStart },
      { header: "End Date", accessor: (r) => r.periodEnd },
      { header: "Created Tasks", accessor: (r) => r.createdCount },
      { header: "Completed Tasks", accessor: (r) => r.completedCount },
      { header: "Logged Hours", accessor: (r) => r.loggedHours },
    ])
    toast.add({
      type: "success",
      title: "Velocity CSV exported",
      description: `Exported ${historical.velocity.length} weekly velocity rows.`,
    })
  }

  const handleExportBudgetCsv = () => {
    if (!historical) return
    downloadCsv(
      `time-budget-report-${historical.rangeEnd}.csv`,
      historical.timeBudgetReport,
      [
        { header: "Project", accessor: (r) => r.projectName },
        { header: "Status", accessor: (r) => r.projectStatus },
        { header: "Logged Hours", accessor: (r) => r.loggedHours },
        { header: "Billable Hours", accessor: (r) => r.billableHours },
        { header: "Budget", accessor: (r) => r.budgetAmount ?? "" },
        { header: "Currency", accessor: (r) => r.budgetCurrency },
        { header: "Total Burn", accessor: (r) => r.totalBurn },
        { header: "Burn %", accessor: (r) => r.burnPercent ?? "" },
        { header: "Health", accessor: (r) => r.healthStatus },
      ]
    )
    toast.add({
      type: "success",
      title: "Budget & Time CSV exported",
      description: `Exported ${historical.timeBudgetReport.length} project rows.`,
    })
  }

  const handlePrintPdf = () => {
    if (!historical) return
    printExecutiveReport(historical)
  }

  return (
    <PageContainer className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between min-w-0">
        <PageHeader
          title="Historical Analytics & Reports"
          description="Track burndown trends, weekly delivery velocity, cycle time bottlenecks, and export executive reports."
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {projectIdParam && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={captureMutation.isPending}
              onClick={() => void handleCaptureSnapshot()}
              className="gap-1.5"
            >
              {captureMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Camera className="size-3.5" />
              )}
              <span>Capture Snapshot</span>
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!historical}
                  className="gap-1.5"
                >
                  <Download className="size-3.5" />
                  <span>Export CSV</span>
                </Button>
              }
            />
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={handleExportBurndownCsv}>
                Burndown Series (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportVelocityCsv}>
                Weekly Velocity (CSV)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportBudgetCsv}>
                Time &amp; Budget Report (CSV)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            type="button"
            size="sm"
            disabled={!historical}
            onClick={handlePrintPdf}
            className="gap-1.5"
          >
            <Printer className="size-3.5" />
            <span>Print / PDF</span>
          </Button>
        </div>
      </div>

      {/* Scope & Window Controls */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border bg-card p-3.5 min-w-0">
        <div className="w-full sm:w-60">
          <Select
            value={selectedProjectId}
            onValueChange={(val) => val && setSelectedProjectId(val)}
          >
            <SelectTrigger size="sm" className="h-8 text-xs w-full">
              <SelectValue placeholder="All Accessible Projects">
                {selectedProjectLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">All Accessible Projects</SelectItem>
              {projects.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="w-full sm:w-40">
          <Select
            value={rangeDays}
            onValueChange={(val) => val && setRangeDays(val)}
          >
            <SelectTrigger size="sm" className="h-8 text-xs w-full">
              <SelectValue placeholder="Last 30 Days">
                {selectedRangeLabel}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {RANGE_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Cycle Time & Delivery KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Gauge className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Avg Cycle Time
              </p>
              <p className="truncate text-lg font-bold">
                {historical ? `${historical.cycleTime.avgCycleTimeHours}h` : "—"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <Timer className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Median Cycle Time
              </p>
              <p className="truncate text-lg font-bold">
                {historical
                  ? `${historical.cycleTime.medianCycleTimeHours}h`
                  : "—"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <Clock3 className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Avg Lead Time
              </p>
              <p className="truncate text-lg font-bold">
                {historical ? `${historical.cycleTime.avgLeadTimeHours}h` : "—"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Completed Sample
              </p>
              <p className="truncate text-lg font-bold">
                {historical ? `${historical.cycleTime.sampleSize}` : "—"}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load historical analytics</AlertTitle>
          <AlertDescription>{getApiErrorMessage(error)}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl lg:col-span-2" />
        </div>
      ) : (
        historical && <HistoricalAnalyticsCharts data={historical} />
      )}
    </PageContainer>
  )
}
