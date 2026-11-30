import { useMemo, useState } from "react"
import { AlertTriangle, SlidersHorizontal } from "lucide-react"

import type { Task, TaskStatus } from "@/features/tasks/types/task.types"
import type { WorkflowColumn } from "@/features/workflow/types/workflowColumn.types"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import TaskKanbanColumn from "./TaskKanbanColumn"

interface TaskKanbanBoardProps {
  tasks: Task[]
  columns?: WorkflowColumn[]
  canConfigureBoard?: boolean
  onConfigureBoard?: () => void
  onStatusChange: (
    taskId: string,
    newStatus: TaskStatus,
    targetColumn?: WorkflowColumn
  ) => void
  onViewTask?: (task: Task) => void
  onDeleteTask?: (task: Task) => void
  onAddTask?: (status: TaskStatus, columnId?: string) => void
}

const KANBAN_STATUSES: TaskStatus[] = [
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
]

export default function TaskKanbanBoard({
  tasks,
  columns,
  canConfigureBoard = false,
  onConfigureBoard,
  onStatusChange,
  onViewTask,
  onDeleteTask,
  onAddTask,
}: TaskKanbanBoardProps) {
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null)

  const activeCustomColumns = useMemo(
    () =>
      columns && columns.length > 0
        ? [...columns]
            .filter((c) => !c.archived)
            .sort((a, b) => a.sortOrder - b.sortOrder)
        : [],
    [columns]
  )

  const isCustomColumnMode = activeCustomColumns.length > 0

  const handleCardDragStart = (e: React.DragEvent, task: Task) => {
    e.dataTransfer.setData("text/plain", task.id)
    e.dataTransfer.effectAllowed = "move"
    setDraggedTaskId(task.id)
  }

  const handleCardDragEnd = () => {
    setDraggedTaskId(null)
  }

  const tasksByColumnId = useMemo(() => {
    if (!isCustomColumnMode) return {}
    const grouped: Record<string, Task[]> = {}
    const firstColByStatus = new Map<TaskStatus, string>()

    for (const col of activeCustomColumns) {
      grouped[col.id] = []
      if (!firstColByStatus.has(col.statusCategory)) {
        firstColByStatus.set(col.statusCategory, col.id)
      }
    }

    const fallbackColId = activeCustomColumns[0]?.id

    for (const task of tasks) {
      if (task.workflowColumnId && grouped[task.workflowColumnId]) {
        grouped[task.workflowColumnId].push(task)
      } else {
        const mappedId =
          firstColByStatus.get(task.taskStatus) ?? fallbackColId
        if (mappedId && grouped[mappedId]) {
          grouped[mappedId].push(task)
        }
      }
    }

    return grouped
  }, [isCustomColumnMode, activeCustomColumns, tasks])

  const tasksByStatus = useMemo(() => {
    return KANBAN_STATUSES.reduce<Record<TaskStatus, Task[]>>(
      (acc, status) => {
        acc[status] = tasks.filter((task) => task.taskStatus === status)
        return acc
      },
      {
        TODO: [],
        IN_PROGRESS: [],
        DONE: [],
        CANCELLED: [],
      }
    )
  }, [tasks])

  const handleMoveToCustomColumn = (taskId: string, targetColumn: WorkflowColumn) => {
    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    const currentTasksInTarget = tasksByColumnId[targetColumn.id] ?? []
    const alreadyInTarget =
      task.workflowColumnId === targetColumn.id ||
      currentTasksInTarget.some((t) => t.id === task.id)

    if (alreadyInTarget) {
      setDraggedTaskId(null)
      return
    }

    if (
      targetColumn.enforceWipLimit &&
      targetColumn.wipLimit != null &&
      currentTasksInTarget.length >= targetColumn.wipLimit
    ) {
      toast.add({
        type: "error",
        title: "Strict WIP limit reached",
        description: `"${targetColumn.name}" allows at most ${targetColumn.wipLimit} task(s). Move or complete an existing item first.`,
      })
      setDraggedTaskId(null)
      return
    }

    onStatusChange(taskId, targetColumn.statusCategory, targetColumn)
    setDraggedTaskId(null)
  }

  const handleDropTask = (
    taskId: string,
    targetStatus: TaskStatus,
    targetColumn?: WorkflowColumn
  ) => {
    if (targetColumn) {
      handleMoveToCustomColumn(taskId, targetColumn)
      return
    }

    const task = tasks.find((t) => t.id === taskId)
    if (!task) return

    if (task.taskStatus !== targetStatus) {
      onStatusChange(taskId, targetStatus)
    }

    setDraggedTaskId(null)
  }

  const exceededColumnsCount = useMemo(() => {
    if (!isCustomColumnMode) return 0
    return activeCustomColumns.filter((col) => {
      if (col.wipLimit == null) return false
      const count = (tasksByColumnId[col.id] ?? []).length
      return count > col.wipLimit
    }).length
  }, [isCustomColumnMode, activeCustomColumns, tasksByColumnId])

  if (isCustomColumnMode) {
    const useScrollableTrack = activeCustomColumns.length > 4

    return (
      <div className="w-full min-w-0 space-y-3">
        {(exceededColumnsCount > 0 || (canConfigureBoard && onConfigureBoard)) && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-card px-3.5 py-2">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-muted-foreground">
                Workflow: {activeCustomColumns.length} stages
              </span>
              {exceededColumnsCount > 0 && (
                <Badge
                  variant="outline"
                  className="gap-1 border-destructive/40 bg-destructive/10 text-destructive"
                >
                  <AlertTriangle className="size-3" />
                  <span>
                    {exceededColumnsCount}{" "}
                    {exceededColumnsCount === 1 ? "column" : "columns"} over WIP limit
                  </span>
                </Badge>
              )}
            </div>

            {canConfigureBoard && onConfigureBoard && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onConfigureBoard}
                className="h-7 gap-1.5 text-xs"
              >
                <SlidersHorizontal className="size-3.5" />
                <span>Configure Workflow</span>
              </Button>
            )}
          </div>
        )}

        <div
          className={
            useScrollableTrack
              ? "w-full max-w-full overflow-x-auto pb-2"
              : "w-full"
          }
        >
          <div
            className={
              useScrollableTrack
                ? "grid grid-cols-1 gap-4 md:flex md:items-start md:gap-4"
                : `grid grid-cols-1 gap-4 items-start md:grid-cols-2 ${
                    activeCustomColumns.length === 3
                      ? "xl:grid-cols-3"
                      : activeCustomColumns.length <= 2
                        ? "xl:grid-cols-2"
                        : "xl:grid-cols-4"
                  }`
            }
          >
            {activeCustomColumns.map((col) => (
              <div
                key={col.id}
                className={
                  useScrollableTrack
                    ? "min-w-0 md:w-[295px] md:shrink-0"
                    : "min-w-0"
                }
              >
                <TaskKanbanColumn
                  status={col.statusCategory}
                  column={col}
                  allColumns={activeCustomColumns}
                  tasks={tasksByColumnId[col.id] ?? []}
                  draggedTaskId={draggedTaskId}
                  onCardDragStart={handleCardDragStart}
                  onCardDragEnd={handleCardDragEnd}
                  onDropTask={handleDropTask}
                  onViewTask={onViewTask}
                  onDeleteTask={onDeleteTask}
                  onStatusChange={onStatusChange}
                  onMoveToColumn={handleMoveToCustomColumn}
                  onAddTask={onAddTask}
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-full min-w-0">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4 items-start">
        {KANBAN_STATUSES.map((status) => (
          <TaskKanbanColumn
            key={status}
            status={status}
            showCustomColumnBadge
            tasks={tasksByStatus[status] || []}
            draggedTaskId={draggedTaskId}
            onCardDragStart={handleCardDragStart}
            onCardDragEnd={handleCardDragEnd}
            onDropTask={handleDropTask}
            onViewTask={onViewTask}
            onDeleteTask={onDeleteTask}
            onStatusChange={onStatusChange}
            onAddTask={onAddTask}
          />
        ))}
      </div>
    </div>
  )
}
