import { useEffect, useMemo, useState } from "react"
import { useNavigate, useSearchParams } from "react-router-dom"
import ErrorState from "@/components/common/ErrorState"
import PageContainer from "@/components/common/PageContainer"
import PageHeader from "@/components/common/PageHeader"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import ShortcutHint from "@/components/shortcuts/ShortcutHint"
import { Download, Plus, X } from "lucide-react"
import confetti from "canvas-confetti"
import { toast } from "@/components/ui/toast"
import { downloadCsv } from "@/lib/csvExport"
import type { SavedView } from "@/features/savedviews/types/savedView.types"

import { useQuery } from "@tanstack/react-query"
import { taskKeys } from "@/lib/queryKeys"

import {
  deleteTask,
  getAllTasks,
  getTasksByAssignedTo,
  getTasksByCreatedBy,
  updateTaskDetails,
  updateTaskSchedule,
  updateTaskStatus,
} from "@/features/tasks/services/task.services"
import { searchProjects } from "@/features/projects/services/projects.services"

import {
  removeTask,
  setSelectedTask,
  setTaskError,
  setTaskLoading,
  setTaskPage,
  setTaskPageSize,
  setTasks,
  updateTask,
} from "@/features/tasks/slice/task.slice"

import type {
  Task,
  TaskFilters,
  TaskScope,
  TaskStatus,
  TaskView,
  UpdateTaskScheduleRequest,
} from "@/features/tasks/types/task.types"

import TaskToolbar from "@/features/tasks/components/views/TaskToolbar"
import TaskScopeTabs from "@/features/tasks/components/views/TaskScopeTabs"
import TaskKanbanBoard from "@/features/tasks/components/kanban/TaskKanbanBoard"
import TaskKanbanSkeleton from "@/features/tasks/components/kanban/TaskKanbanSkeleton"
import TaskList from "@/features/tasks/components/views/TaskList"
import TaskListSkeleton from "@/features/tasks/components/views/TaskListSkeleton"
import TaskTable from "@/features/tasks/components/views/TaskTable"
import TaskTableSkeleton from "@/features/tasks/components/views/TaskTableSkeleton"
import TaskEmptyState from "@/features/tasks/components/views/TaskEmptyState"
import TaskCalendarView from "@/features/tasks/components/calendar/TaskCalendarView"
import ProjectPlanningTimeline from "@/features/tasks/components/gantt/ProjectPlanningTimeline"

import DataPagination from "@/components/common/DataPagination"
import { useAppDispatch, useAppSelector } from "@/hooks/redux-hooks"
import { useIsMobile } from "@/hooks/use-mobile"

type TaskFiltersState = TaskFilters

const DEFAULT_FILTERS: TaskFiltersState = {
  search: "",
  status: "ALL",
  priority: "ALL",
  projectIds: [],
  sortBy: "createdAt",
  sortOrder: "desc",
}

async function fetchTasks({
  scope,
  currentUserId,
  page,
  size,
}: {
  scope: TaskScope
  currentUserId?: string
  page: number
  size: number
}) {
  if (scope === "ASSIGNED_TO_ME" && currentUserId) {
    return getTasksByAssignedTo({
      assignedToId: currentUserId,
      page,
      size,
    })
  }

  if (scope === "CREATED_BY_ME" && currentUserId) {
    return getTasksByCreatedBy({
      createdByUserId: currentUserId,
      page,
      size,
    })
  }

  return getAllTasks({
    page,
    size,
  })
}

export default function TaskPage() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()

  /*
   * ---------------------------------------------------------
   * Redux state
   * ---------------------------------------------------------
   */

  const {
    tasks,
    page,
    size,
    totalElements,
    totalPages,
    loading,
    error,
  } = useAppSelector((state) => state.task)

  const currentUser = useAppSelector((state) => state.auth.user)
  const canViewAllTasks = currentUser?.user_role === "ADMIN"

  /*
   * ---------------------------------------------------------
   * Local UI state
   * ---------------------------------------------------------
   */

  const isMobile = useIsMobile()
  const [userSelectedView, setUserSelectedView] = useState<TaskView | null>(null)
  const view: TaskView = userSelectedView ?? (isMobile ? "card" : "kanban")

  const [scope, setScope] = useState<TaskScope>(
    canViewAllTasks ? "ALL" : "ASSIGNED_TO_ME"
  )

  const [searchParams, setSearchParams] = useSearchParams()
  const [activeSavedViewId, setActiveSavedViewId] = useState<string | null>(null)

  // Initialize filters from URL search params on mount
  const [filters, setFilters] = useState<TaskFiltersState>(() => {
    const qSearch = searchParams.get("search") || ""
    const qStatus = (searchParams.get("status") || "ALL") as TaskFiltersState["status"]
    const qPriority = (searchParams.get("priority") || "ALL") as TaskFiltersState["priority"]
    const qProjectIds = searchParams.get("projectIds") ? searchParams.get("projectIds")!.split(",") : []
    const qOverdue = searchParams.get("overdue") === "true"
    const qUnassigned = searchParams.get("unassigned") === "true"
    const qSortBy = (searchParams.get("sortBy") || "createdAt") as TaskFiltersState["sortBy"]
    const qSortOrder = (searchParams.get("sortOrder") || "desc") as TaskFiltersState["sortOrder"]

    return {
      search: qSearch,
      status: qStatus,
      priority: qPriority,
      projectIds: qProjectIds,
      overdue: qOverdue,
      unassigned: qUnassigned,
      sortBy: qSortBy,
      sortOrder: qSortOrder,
    }
  })

  // Synchronize active filters with URL query parameters
  useEffect(() => {
    const nextParams = new URLSearchParams()
    if (filters.search) nextParams.set("search", filters.search)
    if (filters.status !== "ALL") nextParams.set("status", filters.status)
    if (filters.priority !== "ALL") nextParams.set("priority", filters.priority)
    if (filters.projectIds && filters.projectIds.length > 0) {
      nextParams.set("projectIds", filters.projectIds.join(","))
    }
    if (filters.overdue) nextParams.set("overdue", "true")
    if (filters.unassigned) nextParams.set("unassigned", "true")
    if (filters.sortBy !== "createdAt") nextParams.set("sortBy", filters.sortBy)
    if (filters.sortOrder !== "desc") nextParams.set("sortOrder", filters.sortOrder)

    setSearchParams(nextParams, { replace: true })
  }, [filters, setSearchParams])


  const {
    data: tasksResponse,
    isLoading: queryLoading,
    isFetching: queryFetching,
    error: queryError,
    refetch,
  } = useQuery({
    queryKey: [...taskKeys.all, scope, currentUser?.id ?? "anonymous", page, size],
    queryFn: () =>
      fetchTasks({
        scope,
        currentUserId: currentUser?.id,
        page,
        size,
      }),
  })

  useEffect(() => {
    dispatch(setTaskLoading(queryLoading))
  }, [dispatch, queryLoading])

  useEffect(() => {
    if (tasksResponse) {
      dispatch(setTasks(tasksResponse))
    }
  }, [dispatch, tasksResponse])

  useEffect(() => {
    if (queryError) {
      dispatch(
        setTaskError(
          queryError instanceof Error ? queryError.message : "Unable to load tasks."
        )
      )
    } else {
      dispatch(setTaskError(null))
    }
  }, [dispatch, queryError])
  /*
  /*
   * ---------------------------------------------------------
   * Fetch available projects for filtering
   * ---------------------------------------------------------
   */
  const { data: projectsData, isLoading: projectsLoading } = useQuery({
    queryKey: ["projects", "for-task-filter"],
    queryFn: async () => {
      try {
        const res = await searchProjects({
          page: 0,
          size: 100,
          scope: "ALL",
          sortBy: "createdAt",
          sortOrder: "desc",
        })
        return (res?.content || []).map((p) => ({
          id: p.id,
          name: p.name,
        }))
      } catch (err) {
        console.error("Failed to load projects for filter:", err)
        return []
      }
    },
    staleTime: 2 * 60 * 1000,
  })

  // Derive projects from both projects API and tasks currently loaded (deduplicated)
  const projectOptions = useMemo(() => {
    const map = new Map<string, string>()

    if (projectsData) {
      for (const p of projectsData) {
        if (p?.id && p?.name) {
          map.set(p.id, p.name)
        }
      }
    }

    // Also include any project already present on the loaded tasks
    for (const t of tasks) {
      if (t?.project?.id && t?.project?.name && !map.has(t.project.id)) {
        map.set(t.project.id, t.project.name)
      }
    }

    return Array.from(map.entries()).map(([id, name]) => ({ id, name }))
  }, [projectsData, tasks])

  /*
   * ---------------------------------------------------------
   * Client-side filtering + sorting
   * ---------------------------------------------------------
   *
   * The current task APIs are paginated, so these filters
   * operate on the currently loaded page.
   */

  const filteredTasks = useMemo(() => {
    const search = filters.search.trim().toLowerCase()
    const selectedProjectIds = filters.projectIds || []

    const result = tasks.filter((task) => {
      const createdByName =
        `${task.createdBy.firstName} ${task.createdBy.lastName}`.toLowerCase()

      const assignedToName =
        `${task.assignedTo.firstName} ${task.assignedTo.lastName}`.toLowerCase()

      const matchesSearch =
        !search ||
        task.title.toLowerCase().includes(search) ||
        task.description?.toLowerCase().includes(search) ||
        createdByName.includes(search) ||
        assignedToName.includes(search)

      const matchesStatus =
        filters.status === "ALL" || task.taskStatus === filters.status

      const matchesPriority =
        filters.priority === "ALL" || task.taskPriority === filters.priority

      const matchesProject =
        selectedProjectIds.length === 0 ||
        selectedProjectIds.includes(task.project.id)

      const matchesOverdue =
        !filters.overdue ||
        (task.dueDate &&
          new Date(task.dueDate).getTime() < Date.now() &&
          task.taskStatus !== "DONE" &&
          task.taskStatus !== "CANCELLED")

      const matchesUnassigned =
        !filters.unassigned || !task.assignedTo

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesProject &&
        matchesOverdue &&
        matchesUnassigned
      )
    })

    return [...result].sort((a, b) => {
      const direction = filters.sortOrder === "asc" ? 1 : -1

      switch (filters.sortBy) {
        case "title":
          return a.title.localeCompare(b.title) * direction

        case "taskPriority":
          return a.taskPriority.localeCompare(b.taskPriority) * direction

        case "taskStatus":
          return a.taskStatus.localeCompare(b.taskStatus) * direction

        case "dueDate": {
          const aTime = a.dueDate
            ? new Date(a.dueDate).getTime()
            : Number.MAX_SAFE_INTEGER

          const bTime = b.dueDate
            ? new Date(b.dueDate).getTime()
            : Number.MAX_SAFE_INTEGER

          return (aTime - bTime) * direction
        }

        case "updatedAt":
          return (
            (new Date(a.updatedAt).getTime() -
              new Date(b.updatedAt).getTime()) *
            direction
          )

        case "createdAt":
        default:
          return (
            (new Date(a.createdAt).getTime() -
              new Date(b.createdAt).getTime()) *
            direction
          )
      }
    })
  }, [filters, tasks])

  /*
   * ---------------------------------------------------------
   * Filters
   * ---------------------------------------------------------
   */

  const hasActiveFilters =
    filters.search.trim() !== "" ||
    filters.status !== "ALL" ||
    filters.priority !== "ALL" ||
    (filters.projectIds && filters.projectIds.length > 0) ||
    Boolean(filters.overdue) ||
    Boolean(filters.unassigned) ||
    filters.sortBy !== "createdAt" ||
    filters.sortOrder !== "desc"

  const handleFiltersChange = (nextFilters: TaskFiltersState) => {
    setFilters(nextFilters)
    setActiveSavedViewId(null)

    if (page !== 0) {
      dispatch(setTaskPage(0))
    }
  }

  const handleResetFilters = () => {
    setFilters(DEFAULT_FILTERS)
    setActiveSavedViewId(null)

    if (page !== 0) {
      dispatch(setTaskPage(0))
    }
  }

  const handleApplySavedView = (view: SavedView) => {
    try {
      const parsed = JSON.parse(view.filtersJson)
      const nextFilters: TaskFiltersState = {
        ...DEFAULT_FILTERS,
        ...parsed,
        sortBy: (view.sortBy as TaskFiltersState["sortBy"]) || "createdAt",
        sortOrder: (view.sortOrder as TaskFiltersState["sortOrder"]) || "desc",
      }
      setFilters(nextFilters)
      setActiveSavedViewId(view.id)
      if (page !== 0) {
        dispatch(setTaskPage(0))
      }
    } catch (e) {
      console.error("Failed to parse saved view filters:", e)
    }
  }

  const handleClearActiveSavedView = () => {
    setActiveSavedViewId(null)
    setFilters(DEFAULT_FILTERS)
    if (page !== 0) {
      dispatch(setTaskPage(0))
    }
  }

  /*
   * ---------------------------------------------------------
   * Scope
   * ---------------------------------------------------------
   */

  const handleScopeChange = (nextScope: TaskScope) => {
    setScope(nextScope)

    if (page !== 0) {
      dispatch(setTaskPage(0))
    }
  }

  /*
   * ---------------------------------------------------------
   * View task
   * ---------------------------------------------------------
   */

  const handleViewTask = (task: Task) => {
    dispatch(setSelectedTask(task))
    navigate(`/app/tasks/${task.id}`)
  }

  /*
   * ---------------------------------------------------------
   * Delete task
   * ---------------------------------------------------------
   */

  const handleDeleteTask = async (task: Task) => {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This action cannot be undone.`
    )

    if (!confirmed) {
      return
    }

    try {
      dispatch(setTaskLoading(true))
      dispatch(setTaskError(null))

      await deleteTask({
        id: task.id,
      })

      dispatch(removeTask(task.id))
    } catch (error) {
      dispatch(
        setTaskError(
          error instanceof Error ? error.message : "Unable to delete task."
        )
      )
    } finally {
      dispatch(setTaskLoading(false))
    }
  }

  /*
   * ---------------------------------------------------------
   * Kanban Status Change (Drag & Drop or Quick Move)
   * ---------------------------------------------------------
   */

  const handleStatusChange = async (taskId: string, newStatus: TaskStatus) => {
    const previousTask = tasks.find((t) => t.id === taskId)
    if (!previousTask || previousTask.taskStatus === newStatus) {
      return
    }

    // Optimistically update in Redux so card moves immediately
    const optimisticTask: Task = {
      ...previousTask,
      taskStatus: newStatus,
      updatedAt: new Date().toISOString(),
    }
    dispatch(updateTask(optimisticTask))

    try {
      const updated = await updateTaskStatus({
        id: taskId,
        status: newStatus,
      })
      dispatch(updateTask(updated))

      const statusLabels: Record<string, string> = {
        TODO: "To Do",
        IN_PROGRESS: "In Progress",
        DONE: "Completed",
        CANCELLED: "Cancelled",
      }

      toast.add({
        type: "success",
        title: `Task moved to ${statusLabels[newStatus] || newStatus}`,
        description: `"${previousTask.title}" updated successfully.`,
      })

      if (newStatus === "DONE") {
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 },
          })
        } catch {
          // ignore confetti errors
        }
      }
    } catch (error) {
      // Revert optimistic update on failure
      dispatch(updateTask(previousTask))
      toast.add({
        type: "error",
        title: "Unable to update task status",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while updating status.",
      })
    }
  }

  const handleAddTaskInColumn = (status: TaskStatus) => {
    navigate(`/app/tasks/create?status=${status}`)
  }

  const handleRescheduleTask = async (
    task: Task,
    nextDueDateIso: string | null
  ) => {
    try {
      const updated = await updateTaskDetails({
        id: task.id,
        title: task.title,
        description: task.description ?? undefined,
        taskStatus: task.taskStatus,
        taskPriority: task.taskPriority,
        dueDate: nextDueDateIso,
        projectId: task.project.id,
        assignedToId: task.assignedTo?.id ?? "",
        assigneeIds: task.assignees?.map((a) => a.id),
        createdById: task.createdBy?.id ?? "",
      })
      dispatch(updateTask(updated))
      toast.add({
        type: "success",
        title: nextDueDateIso ? "Task rescheduled" : "Due date cleared",
        description: `"${updated.title}" schedule updated successfully.`,
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: "Failed to reschedule task",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while updating due date.",
      })
    }
  }

  const handleUpdateTaskSchedule = async (
    task: Task,
    schedule: UpdateTaskScheduleRequest
  ) => {
    try {
      const updated = await updateTaskSchedule(task.id, schedule)
      dispatch(updateTask(updated))
      toast.add({
        type: "success",
        title: "Task schedule updated",
        description: `"${updated.title}" timeline updated successfully.`,
      })
    } catch (error) {
      toast.add({
        type: "error",
        title: "Failed to update schedule",
        description:
          error instanceof Error
            ? error.message
            : "An unexpected error occurred while updating the task schedule.",
      })
    }
  }

  const handleExportCsv = () => {
    downloadCsv("tasks-export.csv", filteredTasks, [
      { header: "Title", accessor: (t) => t.title },
      { header: "Project", accessor: (t) => t.project?.name ?? "" },
      { header: "Status", accessor: (t) => t.taskStatus },
      { header: "Priority", accessor: (t) => t.taskPriority },
      {
        header: "Assignee",
        accessor: (t) =>
          t.assignedTo
            ? `${t.assignedTo.firstName ?? ""} ${t.assignedTo.lastName ?? ""}`.trim()
            : "Unassigned",
      },
      { header: "Assignee Email", accessor: (t) => t.assignedTo?.email ?? "" },
      { header: "Due Date", accessor: (t) => t.dueDate ?? "" },
      {
        header: "Created By",
        accessor: (t) =>
          t.createdBy
            ? `${t.createdBy.firstName ?? ""} ${t.createdBy.lastName ?? ""}`.trim()
            : "",
      },
      { header: "Created At", accessor: (t) => t.createdAt },
    ])
    toast.add({
      type: "success",
      title: "CSV exported",
      description: `Exported ${filteredTasks.length} task${filteredTasks.length === 1 ? "" : "s"}.`,
    })
  }

  /*
   * ---------------------------------------------------------
   * Render state
   * ---------------------------------------------------------
   */

  const showEmptyState = !loading && filteredTasks.length === 0

  return (
    <PageContainer>
      <PageHeader 
        title="Tasks" 
        description="Manage and track your tasks across projects."
        onRefresh={() => void refetch()}
        isRefreshing={queryFetching}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              disabled={filteredTasks.length === 0}
              onClick={handleExportCsv}
            >
              <Download className="size-3.5" />
              <span>Export CSV</span>
            </Button>
            <Button onClick={() => navigate("/app/tasks/create")} className="gap-2">
              <Plus className="size-4" />
              <span>Create task</span>
              <ShortcutHint
                keys={["c", "t"]}
                sequence
                compact
                decorative
                variant="onPrimary"
                className="hidden sm:inline-flex ml-1"
              />
            </Button>
          </div>
        }
      />

      <TaskScopeTabs 
        value={scope} 
        onChange={handleScopeChange} 
        showAll={canViewAllTasks}
      />
        {/* Error */}
        {error && (
          <ErrorState 
            title="Unable to load tasks"
            description={error}
            retryAction={() => void refetch()}
          />
        )}

        <TaskToolbar
          filters={filters}
          onFiltersChange={handleFiltersChange}
          view={view}
          onViewChange={setUserSelectedView}
          projects={projectOptions}
          projectsLoading={projectsLoading}
          pageSize={size}
          onPageSizeChange={(newSize) => {
            dispatch(setTaskPageSize(newSize))
            dispatch(setTaskPage(0))
          }}
          activeViewId={activeSavedViewId}
          onApplySavedView={handleApplySavedView}
          onClearActiveSavedView={handleClearActiveSavedView}
        />

        {/* Active Filter Chips */}
        {hasActiveFilters && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 min-w-0">
            <span className="text-xs text-muted-foreground mr-1">Active filters:</span>
            {filters.search && (
              <Badge variant="secondary" className="gap-1 text-xs py-0.5 max-w-full">
                <span className="max-w-[200px] truncate">Keyword: "{filters.search}"</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, search: "" })}
                  className="hover:text-destructive shrink-0"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {filters.status !== "ALL" && (
              <Badge variant="secondary" className="gap-1 text-xs py-0.5">
                <span>Status: {filters.status.replace("_", " ")}</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, status: "ALL" })}
                  className="hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {filters.priority !== "ALL" && (
              <Badge variant="secondary" className="gap-1 text-xs py-0.5">
                <span>Priority: {filters.priority}</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, priority: "ALL" })}
                  className="hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {filters.overdue && (
              <Badge variant="destructive" className="gap-1 text-xs py-0.5">
                <span>Overdue Only</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, overdue: false })}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {filters.unassigned && (
              <Badge variant="secondary" className="gap-1 text-xs py-0.5">
                <span>Unassigned Only</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, unassigned: false })}
                  className="hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            {filters.projectIds && filters.projectIds.length > 0 && (
              <Badge variant="secondary" className="gap-1 text-xs py-0.5">
                <span>Projects ({filters.projectIds.length})</span>
                <button
                  type="button"
                  onClick={() => handleFiltersChange({ ...filters, projectIds: [] })}
                  className="hover:text-destructive"
                >
                  <X className="size-3" />
                </button>
              </Badge>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs text-primary hover:underline ml-1 font-medium"
            >
              Reset all
            </button>
          </div>
        )}

        {/* Result information */}
        {!loading && (
          <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              {filteredTasks.length}{" "}
              {filteredTasks.length === 1 ? "task" : "tasks"} shown
              {totalElements > 0 && ` of ${totalElements}`}
            </p>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-sm font-medium text-primary hover:underline"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Loading */}
        {loading && (
          <>
            {view === "kanban" && <TaskKanbanSkeleton />}
            {(view === "card" || view === "list" || view === "calendar" || view === "timeline") && <TaskListSkeleton />}
            {view === "table" && <TaskTableSkeleton />}
          </>
        )}

        {/* Empty */}
        {showEmptyState && (
          <TaskEmptyState
            filtered={hasActiveFilters}
            onCreate={() => navigate("/app/tasks/create")}
            onClearFilters={hasActiveFilters ? handleResetFilters : undefined}
          />
        )}

        {/* Views */}
        {!loading && !showEmptyState && (
          <>
            {view === "kanban" && (
              <TaskKanbanBoard
                tasks={filteredTasks}
                onStatusChange={handleStatusChange}
                onViewTask={handleViewTask}
                onDeleteTask={handleDeleteTask}
                onAddTask={handleAddTaskInColumn}
              />
            )}

            {(view === "card" || view === "list") && (
              <TaskList
                tasks={filteredTasks}
                onView={handleViewTask}
                onDelete={handleDeleteTask}
              />
            )}

            {view === "table" && (
              <TaskTable
                tasks={filteredTasks}
                onView={handleViewTask}
                onDelete={handleDeleteTask}
              />
            )}

            {view === "calendar" && (
              <TaskCalendarView
                tasks={filteredTasks}
                onViewTask={handleViewTask}
                onRescheduleTask={handleRescheduleTask}
              />
            )}

            {view === "timeline" && (
              <ProjectPlanningTimeline
                tasks={filteredTasks}
                dependencies={[]}
                onUpdateTaskSchedule={handleUpdateTaskSchedule}
              />
            )}
          </>
        )}

        {/* Pagination */}
        {!loading && totalElements > 0 && (
          <DataPagination
            page={page}
            totalPages={totalPages}
            totalElements={totalElements}
            pageSize={size}
            itemLabel="tasks"
            disabled={loading}
            onPageChange={(nextPage) => dispatch(setTaskPage(nextPage))}
            onPageSizeChange={(newSize) => {
              dispatch(setTaskPageSize(newSize))
              dispatch(setTaskPage(0))
            }}
          />
        )}
    </PageContainer>
  )
}
