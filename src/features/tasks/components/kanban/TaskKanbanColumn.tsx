import { useRef, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  CircleOff,
  Inbox,
  LoaderCircle,
  Lock,
  Plus,
} from "lucide-react"

import type { Task, TaskStatus } from "@/features/tasks/types/task.types"
import type { WorkflowColumn } from "@/features/workflow/types/workflowColumn.types"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import TaskKanbanCard from "./TaskKanbanCard"

interface TaskKanbanColumnProps {
  status: TaskStatus
  column?: WorkflowColumn
  allColumns?: WorkflowColumn[]
  showCustomColumnBadge?: boolean
  tasks: Task[]
  draggedTaskId: string | null
  onCardDragStart: (e: React.DragEvent, task: Task) => void
  onCardDragEnd: (e: React.DragEvent) => void
  onDropTask: (taskId: string, targetStatus: TaskStatus, targetColumn?: WorkflowColumn) => void
  onViewTask?: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  onStatusChange?: (taskId: string, newStatus: TaskStatus) => void
  onMoveToColumn?: (taskId: string, column: WorkflowColumn) => void
  onAddTask?: (status: TaskStatus, columnId?: string) => void
}

interface ColumnConfig {
  label: string
  description: string
  icon: typeof Circle
  headerColor: string
  accentColor: string
  countBadgeClass: string
  dropHighlightClass: string
}

const COLUMN_CONFIGS: Record<string, ColumnConfig> = {
  TODO: {
    label: "To Do",
    description: "Tasks waiting to be started",
    icon: Circle,
    headerColor: "text-muted-foreground",
    accentColor: "border-t-slate-400 dark:border-t-slate-500",
    countBadgeClass: "bg-muted text-muted-foreground",
    dropHighlightClass: "ring-2 ring-slate-400/50 bg-slate-500/5 border-slate-400/60",
  },
  IN_PROGRESS: {
    label: "In Progress",
    description: "Tasks currently being worked on",
    icon: LoaderCircle,
    headerColor: "text-blue-500 dark:text-blue-400",
    accentColor: "border-t-blue-500",
    countBadgeClass: "bg-blue-500/10 text-blue-600 dark:text-blue-400",
    dropHighlightClass: "ring-2 ring-blue-500/50 bg-blue-500/5 border-blue-500/60",
  },
  DONE: {
    label: "Completed",
    description: "Tasks successfully finished",
    icon: CheckCircle2,
    headerColor: "text-emerald-500 dark:text-emerald-400",
    accentColor: "border-t-emerald-500",
    countBadgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dropHighlightClass: "ring-2 ring-emerald-500/50 bg-emerald-500/5 border-emerald-500/60",
  },
  COMPLETED: {
    label: "Completed",
    description: "Tasks successfully finished",
    icon: CheckCircle2,
    headerColor: "text-emerald-500 dark:text-emerald-400",
    accentColor: "border-t-emerald-500",
    countBadgeClass: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    dropHighlightClass: "ring-2 ring-emerald-500/50 bg-emerald-500/5 border-emerald-500/60",
  },
  CANCELLED: {
    label: "Cancelled",
    description: "Tasks cancelled or abandoned",
    icon: CircleOff,
    headerColor: "text-rose-500 dark:text-rose-400",
    accentColor: "border-t-rose-500",
    countBadgeClass: "bg-rose-500/10 text-rose-600 dark:text-rose-400",
    dropHighlightClass: "ring-2 ring-rose-500/50 bg-rose-500/5 border-rose-500/60",
  },
}

export default function TaskKanbanColumn({
  status,
  column,
  allColumns,
  showCustomColumnBadge = false,
  tasks,
  draggedTaskId,
  onCardDragStart,
  onCardDragEnd,
  onDropTask,
  onViewTask,
  onDeleteTask,
  onStatusChange,
  onMoveToColumn,
  onAddTask,
}: TaskKanbanColumnProps) {
  const [dragOver, setDragOver] = useState(false)
  const dragEnterCountRef = useRef(0)

  const effectiveStatus = column?.statusCategory ?? status
  const config: ColumnConfig = COLUMN_CONFIGS[effectiveStatus] ?? {
    label: effectiveStatus.replace(/_/g, " "),
    description: "",
    icon: Circle,
    headerColor: "text-muted-foreground",
    accentColor: "border-t-muted",
    countBadgeClass: "bg-muted text-muted-foreground",
    dropHighlightClass: "ring-2 ring-primary/40 bg-primary/5 border-primary/40",
  }

  const displayLabel = column?.name ?? config.label
  const Icon = config.icon

  const wipLimit = column?.wipLimit ?? null
  const enforceWip = Boolean(column?.enforceWipLimit && wipLimit != null)
  const currentCount = tasks.length
  const isWipExceeded = wipLimit != null && currentCount > wipLimit
  const isAtWipLimit = wipLimit != null && currentCount >= wipLimit
  const isDraggedAlreadyHere = Boolean(
    draggedTaskId && tasks.some((t) => t.id === draggedTaskId)
  )
  const isStrictlyBlockedForDrop =
    enforceWip && isAtWipLimit && !isDraggedAlreadyHere

  const wipRatio =
    wipLimit != null && wipLimit > 0
      ? Math.min(100, Math.round((currentCount / wipLimit) * 100))
      : 0

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = isStrictlyBlockedForDrop ? "none" : "move"
  }

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault()
    dragEnterCountRef.current += 1
    if (dragEnterCountRef.current > 0) {
      setDragOver(true)
    }
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    dragEnterCountRef.current -= 1
    if (dragEnterCountRef.current <= 0) {
      dragEnterCountRef.current = 0
      setDragOver(false)
    }
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    dragEnterCountRef.current = 0
    setDragOver(false)

    const droppedTaskId = e.dataTransfer.getData("text/plain") || draggedTaskId
    if (droppedTaskId) {
      onDropTask(droppedTaskId, effectiveStatus, column)
    }
  }

  return (
    <div
      onDragOver={handleDragOver}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      style={column?.color ? { borderTopColor: column.color } : undefined}
      className={cn(
        "flex min-w-0 flex-col rounded-2xl border border-border/80 border-t-4 bg-muted/40 p-3 transition-colors duration-200 min-h-[500px]",
        !column?.color && config.accentColor,
        isWipExceeded && "border-destructive/45 bg-destructive/[0.03]",
        !isWipExceeded && enforceWip && isAtWipLimit && "border-amber-500/40",
        dragOver &&
          (isStrictlyBlockedForDrop
            ? "ring-2 ring-destructive/50 bg-destructive/5"
            : config.dropHighlightClass)
      )}
    >
      {/* Column Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2">
          {column?.color ? (
            <span
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: column.color }}
              aria-hidden="true"
            />
          ) : (
            <Icon className={`size-4 shrink-0 ${config.headerColor}`} />
          )}

          <h3
            className="truncate text-sm font-semibold tracking-tight text-foreground"
            title={column?.description || displayLabel}
          >
            {displayLabel}
          </h3>

          <span
            className={cn(
              "inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold",
              isWipExceeded
                ? "bg-destructive/15 text-destructive"
                : isAtWipLimit
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : config.countBadgeClass
            )}
            title={
              wipLimit != null
                ? `${currentCount} of ${wipLimit} WIP capacity (${enforceWip ? "Strict" : "Soft"} limit)`
                : `${currentCount} task(s)`
            }
          >
            {enforceWip && <Lock className="size-2.5" />}
            <span>
              {wipLimit != null ? `${currentCount}/${wipLimit}` : currentCount}
            </span>
          </span>
        </div>

        {onAddTask && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            disabled={enforceWip && isAtWipLimit}
            className="size-7 shrink-0 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-40"
            onClick={() => onAddTask(effectiveStatus, column?.id)}
            title={
              enforceWip && isAtWipLimit
                ? `Strict WIP limit (${wipLimit}) reached for ${displayLabel}`
                : `Add task to ${displayLabel}`
            }
          >
            <Plus className="size-4" />
            <span className="sr-only">Add task to {displayLabel}</span>
          </Button>
        )}
      </div>

      {/* Subtle WIP Utilization Bar & Alert Banner */}
      {wipLimit != null && (
        <div className="mb-3 space-y-1.5 px-1">
          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn(
                "h-full rounded-full transition-all duration-300",
                isWipExceeded
                  ? "bg-destructive"
                  : isAtWipLimit
                    ? "bg-amber-500"
                    : "bg-primary/70"
              )}
              style={{ width: `${wipRatio}%` }}
            />
          </div>

          {isWipExceeded && (
            <div
              role="status"
              className="flex items-center gap-1.5 rounded-md border border-destructive/30 bg-destructive/10 px-2 py-1 text-[11px] font-medium text-destructive"
            >
              <AlertTriangle className="size-3 shrink-0" />
              <span className="truncate">
                WIP limit exceeded ({currentCount}/{wipLimit})
              </span>
            </div>
          )}

          {!isWipExceeded && enforceWip && isAtWipLimit && (
            <div
              role="status"
              className="flex items-center gap-1.5 rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-[11px] font-medium text-amber-700 dark:text-amber-400"
            >
              <Lock className="size-3 shrink-0" />
              <span className="truncate">
                At strict WIP capacity ({currentCount}/{wipLimit})
              </span>
            </div>
          )}
        </div>
      )}

      {/* Drop indicator banner when dragging over */}
      {dragOver && (
        <div
          className={cn(
            "mb-3 rounded-lg border-2 border-dashed py-2.5 px-2 text-center text-xs font-semibold transition-all",
            isStrictlyBlockedForDrop
              ? "border-destructive/60 bg-destructive/10 text-destructive"
              : "border-primary/50 bg-primary/10 text-primary"
          )}
        >
          {isStrictlyBlockedForDrop
            ? `Strict WIP limit reached (${currentCount}/${wipLimit})`
            : `Drop here to move to ${displayLabel}`}
        </div>
      )}

      {/* Task Cards List */}
      <div className="flex flex-1 flex-col gap-2.5">
        {tasks.map((task) => (
          <TaskKanbanCard
            key={task.id}
            task={task}
            isDragging={draggedTaskId === task.id}
            workflowColumns={allColumns}
            showCustomColumnBadge={showCustomColumnBadge}
            onDragStart={onCardDragStart}
            onDragEnd={onCardDragEnd}
            onView={onViewTask}
            onDelete={onDeleteTask}
            onStatusChange={onStatusChange}
            onMoveToColumn={onMoveToColumn}
          />
        ))}

        {/* Empty State */}
        {tasks.length === 0 && !dragOver && (
          <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border/70 p-6 text-center text-muted-foreground">
            <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-muted">
              <Inbox className="size-4 opacity-50" />
            </div>
            <p className="text-xs font-medium">No tasks in {displayLabel}</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground/80">
              Drag tasks here or click + to create
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
