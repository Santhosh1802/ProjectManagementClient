import { useState } from "react"
import {
  AlertTriangle,
  Clock,
  DollarSign,
  Pencil,
  Play,
  Plus,
  Square,
  Trash2,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { cn } from "@/lib/utils"
import { useAppSelector } from "@/hooks/redux-hooks"
import {
  useActiveTimerQuery,
  useDeleteTimeEntryMutation,
  useStartTimerMutation,
  useStopTimerMutation,
  useTaskTimeSummaryQuery,
} from "../hooks/useTimeTrackingQuery"
import type { TimeEntry } from "../types/timetracking.types"
import { formatDurationMinutes, formatHours } from "../utils/timeFormat"
import { ElapsedTimerText } from "./ElapsedTimerText"
import { LogTimeDialog } from "./LogTimeDialog"

interface TaskTimeTrackingSectionProps {
  taskId: string
  taskTitle: string
  projectId: string
  canManageProject?: boolean
}

function formatEntryDate(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return "—"
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(dt)
}

function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/)
  return `${parts[0]?.[0] ?? ""}${parts[1]?.[0] ?? ""}`.toUpperCase() || "U"
}

export function TaskTimeTrackingSection({
  taskId,
  taskTitle,
  projectId,
  canManageProject = false,
}: TaskTimeTrackingSectionProps) {
  const currentUser = useAppSelector((state) => state.auth.user)
  const [logDialogOpen, setLogDialogOpen] = useState(false)
  const [editingEntry, setEditingEntry] = useState<TimeEntry | null>(null)

  const {
    data: summary,
    isLoading,
    error,
  } = useTaskTimeSummaryQuery(taskId, Boolean(taskId))
  const { data: activeTimer } = useActiveTimerQuery(Boolean(currentUser))

  const startMutation = useStartTimerMutation()
  const stopMutation = useStopTimerMutation()
  const deleteMutation = useDeleteTimeEntryMutation()

  const isRunningOnThisTask = Boolean(
    activeTimer?.running && activeTimer.taskId === taskId
  )
  const isRunningOnOtherTask = Boolean(
    activeTimer?.running && activeTimer.taskId !== taskId
  )

  const handleToggleTimer = async () => {
    try {
      if (isRunningOnThisTask) {
        const stopped = await stopMutation.mutateAsync({})
        toast.add({
          type: "success",
          title: "Timer stopped",
          description: `Logged ${formatDurationMinutes(stopped.durationMinutes)} on "${taskTitle}".`,
        })
      } else {
        await startMutation.mutateAsync({ taskId, billable: true })
        toast.add({
          type: "success",
          title: "Timer started",
          description: isRunningOnOtherTask
            ? `Previous timer was logged and stopwatch switched to "${taskTitle}".`
            : `Tracking time on "${taskTitle}".`,
        })
      }
    } catch (err) {
      toast.add({
        type: "error",
        title: isRunningOnThisTask
          ? "Failed to stop timer"
          : "Failed to start timer",
        description: getApiErrorMessage(err),
      })
    }
  }

  const handleDeleteEntry = async (entry: TimeEntry) => {
    try {
      await deleteMutation.mutateAsync({
        entryId: entry.id,
        taskId,
        projectId,
      })
      toast.add({
        type: "success",
        title: "Time entry deleted",
        description: "Removed the time log from this task.",
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to delete time entry",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isTimerBusy = startMutation.isPending || stopMutation.isPending
  const isAdmin =
    currentUser?.user_role?.toUpperCase() === "ADMIN" ||
    currentUser?.user_role?.toUpperCase() === "SUPER_ADMIN"

  return (
    <Card className="min-w-0">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2">
          <Clock className="size-4 shrink-0 text-primary" />
          <CardTitle className="truncate">Time Tracking</CardTitle>
          {summary?.overrun && (
            <Badge variant="destructive" className="gap-1 text-[10px]">
              <AlertTriangle className="size-3" />
              Over estimate
            </Badge>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            type="button"
            size="sm"
            variant={isRunningOnThisTask ? "destructive" : "default"}
            disabled={isTimerBusy}
            onClick={() => void handleToggleTimer()}
            className="gap-1.5"
            title={
              isRunningOnOtherTask
                ? `Switch running timer from "${activeTimer?.taskTitle}" to this task`
                : undefined
            }
          >
            {isRunningOnThisTask ? (
              <>
                <Square className="size-3.5 fill-current" />
                <span>Stop</span>
                {activeTimer?.startedAt && (
                  <ElapsedTimerText
                    startedAt={activeTimer.startedAt}
                    className="ml-1 text-xs"
                  />
                )}
              </>
            ) : (
              <>
                <Play className="size-3.5 fill-current" />
                <span>{isRunningOnOtherTask ? "Switch Timer" : "Start Timer"}</span>
              </>
            )}
          </Button>

          <Button
            type="button"
            size="sm"
            variant="outline"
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
      </CardHeader>

      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        ) : error ? (
          <Alert variant="destructive">
            <AlertTitle>Unable to load time tracking</AlertTitle>
            <AlertDescription>{getApiErrorMessage(error)}</AlertDescription>
          </Alert>
        ) : (
          <>
            {/* Summary Bar */}
            <div className="rounded-lg border bg-muted/30 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <span className="text-muted-foreground">Logged: </span>
                    <span className="font-semibold text-foreground">
                      {formatDurationMinutes(summary?.loggedMinutes ?? 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Billable: </span>
                    <span className="font-semibold text-foreground">
                      {formatDurationMinutes(summary?.billableMinutes ?? 0)}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Estimated: </span>
                    <span className="font-semibold text-foreground">
                      {summary?.estimatedHours != null
                        ? formatHours(summary.estimatedHours)
                        : "Not set"}
                    </span>
                  </div>
                </div>

                {summary?.progressPercent != null && (
                  <span
                    className={cn(
                      "font-semibold",
                      summary.overrun ? "text-destructive" : "text-primary"
                    )}
                  >
                    {summary.progressPercent}% of estimate
                  </span>
                )}
              </div>

              {summary?.estimatedHours != null && summary.estimatedHours > 0 && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all duration-300",
                      summary.overrun ? "bg-destructive" : "bg-primary"
                    )}
                    style={{
                      width: `${Math.min(100, summary.progressPercent ?? 0)}%`,
                    }}
                  />
                </div>
              )}
            </div>

            {/* Time Entries List */}
            {!summary || summary.entries.length === 0 ? (
              <div className="rounded-lg border border-dashed py-6 text-center text-xs text-muted-foreground">
                No time entries logged yet. Start the live timer or log hours manually.
              </div>
            ) : (
              <div className="space-y-2">
                {summary.entries.map((entry) => {
                  const canModify =
                    isAdmin ||
                    canManageProject ||
                    entry.userId === currentUser?.id

                  return (
                    <div
                      key={entry.id}
                      className="flex items-start justify-between gap-3 rounded-lg border p-3 text-xs min-w-0"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                          {getInitials(entry.userFullName)}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate font-semibold text-foreground">
                              {entry.userFullName}
                            </span>
                            {entry.running ? (
                              <Badge
                                variant="secondary"
                                className="gap-1 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px]"
                              >
                                <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" />
                                <ElapsedTimerText startedAt={entry.startedAt} />
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-[10px] font-mono">
                                {formatDurationMinutes(entry.durationMinutes)}
                              </Badge>
                            )}
                            {entry.billable && (
                              <Badge
                                variant="secondary"
                                className="gap-0.5 text-[10px]"
                              >
                                <DollarSign className="size-2.5" />
                                Billable
                              </Badge>
                            )}
                            <span className="text-[11px] text-muted-foreground">
                              {formatEntryDate(entry.startedAt)}
                            </span>
                          </div>
                          {entry.description && (
                            <p className="break-words text-muted-foreground">
                              {entry.description}
                            </p>
                          )}
                        </div>
                      </div>

                      {canModify && !entry.running && (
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
                      )}
                    </div>
                  )
                })}
              </div>
            )}
          </>
        )}
      </CardContent>

      <LogTimeDialog
        open={logDialogOpen}
        onOpenChange={(nextOpen) => {
          setLogDialogOpen(nextOpen)
          if (!nextOpen) setEditingEntry(null)
        }}
        taskId={taskId}
        taskTitle={taskTitle}
        editingEntry={editingEntry}
      />
    </Card>
  )
}
