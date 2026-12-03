import { useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  DollarSign,
  Download,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"

import PageContainer from "@/components/common/PageContainer"
import PageHeader from "@/components/common/PageHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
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
import { useTasksQuery } from "@/features/tasks/hooks/useTasksQuery"
import {
  useDeleteTimeEntryMutation,
  useTimesheetQuery,
} from "@/features/timetracking/hooks/useTimeTrackingQuery"
import {
  LogTimeDialog,
  type TaskOption,
} from "@/features/timetracking/components/LogTimeDialog"
import type { TimeEntry } from "@/features/timetracking/types/timetracking.types"
import {
  formatCurrency,
  formatDurationMinutes,
  formatHours,
  formatWeekRangeLabel,
  getWeekDays,
  getWeekStartIso,
  shiftWeekIso,
} from "@/features/timetracking/utils/timeFormat"

interface TaskMatrixRow {
  taskId: string
  taskTitle: string
  projectId: string
  projectName: string
  byDay: Record<string, number>
  totalMinutes: number
}

export default function TimesheetsPage() {
  const [weekStart, setWeekStart] = useState<string>(() => getWeekStartIso())
  const [projectFilter, setProjectFilter] = useState<string>("ALL")
  const [billableOnly, setBillableOnly] = useState<boolean>(false)
  const [logDialogOpen, setLogDialogOpen] = useState<boolean>(false)
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)

  const { data: projectsData } = useProjectsQuery({
    page: 0,
    size: 50,
    scope: "ALL",
  })
  const projects = projectsData?.content ?? []

  const { data: tasksData } = useTasksQuery({ page: 0, size: 100 })
  const taskOptions = useMemo<TaskOption[]>(
    () =>
      (tasksData?.content ?? []).map((t) => ({
        id: t.id,
        title: t.title,
        projectName: t.project?.name,
      })),
    [tasksData]
  )

  const {
    data: timesheet,
    isLoading,
    error,
  } = useTimesheetQuery({
    weekStart,
    projectId: projectFilter !== "ALL" ? projectFilter : undefined,
    billableOnly,
  })

  const deleteMutation = useDeleteTimeEntryMutation()

  const weekDays = useMemo(() => getWeekDays(weekStart), [weekStart])
  const weekRangeLabel = useMemo(
    () => formatWeekRangeLabel(weekStart),
    [weekStart]
  )

  const matrixRows = useMemo<TaskMatrixRow[]>(() => {
    const entries = timesheet?.entries ?? []
    const map = new Map<string, TaskMatrixRow>()
    for (const entry of entries) {
      const mins = entry.durationMinutes ?? 0
      const dayKey = entry.startedAt.slice(0, 10)
      let row = map.get(entry.taskId)
      if (!row) {
        row = {
          taskId: entry.taskId,
          taskTitle: entry.taskTitle,
          projectId: entry.projectId,
          projectName: entry.projectName,
          byDay: {},
          totalMinutes: 0,
        }
        map.set(entry.taskId, row)
      }
      row.byDay[dayKey] = (row.byDay[dayKey] ?? 0) + mins
      row.totalMinutes += mins
    }
    return Array.from(map.values()).sort(
      (a, b) => b.totalMinutes - a.totalMinutes
    )
  }, [timesheet?.entries])

  const handleExportCsv = () => {
    const entries = timesheet?.entries ?? []
    downloadCsv(`timesheet-${weekStart}.csv`, entries, [
      { header: "Date", accessor: (e) => e.startedAt.slice(0, 10) },
      { header: "Project", accessor: (e) => e.projectName },
      { header: "Task", accessor: (e) => e.taskTitle },
      { header: "User", accessor: (e) => e.userFullName },
      { header: "Duration (min)", accessor: (e) => e.durationMinutes ?? 0 },
      { header: "Billable", accessor: (e) => (e.billable ? "Yes" : "No") },
      { header: "Billable Amount", accessor: (e) => e.billableAmount ?? 0 },
      { header: "Notes", accessor: (e) => e.description ?? "" },
    ])
    toast.add({
      type: "success",
      title: "Timesheet exported",
      description: `Exported ${entries.length} time ${entries.length === 1 ? "entry" : "entries"} for ${weekRangeLabel}.`,
    })
  }

  const handleDeleteEntry = async (entry: TimeEntry) => {
    try {
      await deleteMutation.mutateAsync({
        entryId: entry.id,
        taskId: entry.taskId,
        projectId: entry.projectId,
      })
      toast.add({
        type: "success",
        title: "Time entry deleted",
        description: `Removed ${formatDurationMinutes(entry.durationMinutes)} from "${entry.taskTitle}".`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to delete time entry",
        description: getApiErrorMessage(err),
      })
    }
  }

  const currentWeekIso = getWeekStartIso()
  const selectedProjectLabel =
    projectFilter === "ALL"
      ? "All Projects"
      : projects.find((p) => p.id === projectFilter)?.name ?? "Selected Project"

  return (
    <PageContainer className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between min-w-0">
        <PageHeader
          title="Weekly Timesheets"
          description="Review billable hours, daily logs, and task effort across your workspace."
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!timesheet || timesheet.entries.length === 0}
            onClick={handleExportCsv}
            className="gap-1.5"
          >
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingEntry(null)
              setLogDialogOpen(true)
            }}
            className="gap-1.5"
          >
            <Plus className="size-3.5" />
            <span>Log Time</span>
          </Button>
        </div>
      </div>

      {/* Week Navigation & Filters */}
      <div className="flex flex-col gap-3 rounded-xl border bg-card p-3.5 sm:flex-row sm:items-center sm:justify-between min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => setWeekStart((prev) => shiftWeekIso(prev, -1))}
            aria-label="Previous week"
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-[170px] text-center text-sm font-semibold">
            {weekRangeLabel}
          </span>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => setWeekStart((prev) => shiftWeekIso(prev, 1))}
            aria-label="Next week"
          >
            <ChevronRight className="size-4" />
          </Button>
          {weekStart !== currentWeekIso && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 text-xs"
              onClick={() => setWeekStart(currentWeekIso)}
            >
              This Week
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="w-48">
            <Select
              value={projectFilter}
              onValueChange={(val) => val && setProjectFilter(val)}
            >
              <SelectTrigger size="sm" className="h-8 text-xs">
                <SelectValue placeholder="All Projects">
                  {selectedProjectLabel}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Projects</SelectItem>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Checkbox
              id="timesheet-billable-only"
              checked={billableOnly}
              onCheckedChange={(checked) => setBillableOnly(Boolean(checked))}
            />
            <label
              htmlFor="timesheet-billable-only"
              className="cursor-pointer text-xs font-medium"
            >
              Billable only
            </label>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Clock className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Total Logged
              </p>
              <p className="truncate text-lg font-bold">
                {formatDurationMinutes(timesheet?.totalMinutes ?? 0)}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <DollarSign className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Billable Hours
              </p>
              <p className="truncate text-lg font-bold">
                {formatHours((timesheet?.billableMinutes ?? 0) / 60)}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
              <DollarSign className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Billable Value
              </p>
              <p className="truncate text-lg font-bold">
                {formatCurrency(timesheet?.billableAmount ?? 0)}
              </p>
            </div>
          </div>
        </Card>

        <Card className="min-w-0 p-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <ListChecks className="size-4" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs text-muted-foreground">
                Log Entries
              </p>
              <p className="truncate text-lg font-bold">
                {timesheet?.entries.length ?? 0}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTitle>Unable to load timesheet</AlertTitle>
          <AlertDescription>{getApiErrorMessage(error)}</AlertDescription>
        </Alert>
      )}

      {/* Weekly Matrix */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="text-base">Weekly Matrix (Mon–Sun)</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : matrixRows.length === 0 ? (
            <div className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              No completed time entries logged for this week.
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-xs">
                <thead>
                  <tr className="border-b text-muted-foreground">
                    <th className="py-2.5 pr-4 text-left font-medium">
                      Task / Project
                    </th>
                    {weekDays.map((day) => (
                      <th
                        key={day.isoDate}
                        className="px-2 py-2.5 text-center font-medium"
                      >
                        <div>{day.shortLabel}</div>
                        <div className="text-[10px] opacity-75">
                          {day.dayNumber}
                        </div>
                      </th>
                    ))}
                    <th className="pl-3 py-2.5 text-right font-semibold text-foreground">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {matrixRows.map((row) => (
                    <tr
                      key={row.taskId}
                      className="border-b last:border-b-0 hover:bg-muted/30"
                    >
                      <td className="max-w-[240px] py-2.5 pr-4">
                        <Link
                          to={`/app/tasks/${row.taskId}`}
                          className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {row.taskTitle}
                        </Link>
                        <span className="block truncate text-[11px] text-muted-foreground">
                          {row.projectName}
                        </span>
                      </td>
                      {weekDays.map((day) => {
                        const mins = row.byDay[day.isoDate] ?? 0
                        return (
                          <td
                            key={day.isoDate}
                            className="px-2 py-2.5 text-center font-mono tabular-nums"
                          >
                            {mins > 0 ? (
                              <span className="inline-block rounded bg-primary/10 px-1.5 py-0.5 font-medium text-primary">
                                {formatDurationMinutes(mins)}
                              </span>
                            ) : (
                              <span className="text-muted-foreground/40">—</span>
                            )}
                          </td>
                        )
                      })}
                      <td className="pl-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatDurationMinutes(row.totalMinutes)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t bg-muted/40 font-semibold">
                    <td className="py-2.5 pr-4">Daily Totals</td>
                    {weekDays.map((day) => {
                      const dayMins = timesheet?.dailyMinutes?.[day.isoDate] ?? 0
                      return (
                        <td
                          key={day.isoDate}
                          className="px-2 py-2.5 text-center font-mono tabular-nums"
                        >
                          {dayMins > 0 ? formatDurationMinutes(dayMins) : "—"}
                        </td>
                      )
                    })}
                    <td className="pl-3 py-2.5 text-right font-mono tabular-nums text-primary">
                      {formatDurationMinutes(timesheet?.totalMinutes ?? 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Detailed Chronological Entries */}
      {timesheet && timesheet.entries.length > 0 && (
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle className="text-base">Detailed Time Logs</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {timesheet.entries.map((entry) => (
              <div
                key={entry.id}
                className="flex items-start justify-between gap-3 rounded-lg border p-3 text-xs min-w-0"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/app/tasks/${entry.taskId}`}
                      className="truncate font-semibold hover:text-primary hover:underline"
                    >
                      {entry.taskTitle}
                    </Link>
                    <Badge variant="outline" className="text-[10px]">
                      {entry.projectName}
                    </Badge>
                    <Badge variant="secondary" className="font-mono text-[10px]">
                      {formatDurationMinutes(entry.durationMinutes)}
                    </Badge>
                    {entry.billable && (
                      <Badge
                        variant="secondary"
                        className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px]"
                      >
                        Billable
                      </Badge>
                    )}
                    <span className="text-[11px] text-muted-foreground">
                      {entry.startedAt.slice(0, 10)}
                    </span>
                  </div>
                  {entry.description && (
                    <p className="break-words text-muted-foreground">
                      {entry.description}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7 text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setEditingEntry(entry)
                      setLogDialogOpen(true)
                    }}
                    aria-label="Edit time entry"
                  >
                    <Pencil className="size-3.5" />
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={deleteMutation.isPending}
                    className="size-7 text-muted-foreground hover:text-destructive"
                    onClick={() => void handleDeleteEntry(entry)}
                    aria-label="Delete time entry"
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <LogTimeDialog
        open={logDialogOpen}
        onOpenChange={(nextOpen) => {
          setLogDialogOpen(nextOpen)
          if (!nextOpen) setEditingEntry(null)
        }}
        tasks={taskOptions}
        editingEntry={editingEntry}
      />
    </PageContainer>
  )
}
