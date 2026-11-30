import { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import {
  ArrowLeft,
  CalendarDays,
  Check,
  CircleUserRound,
  Download,
  Filter,
  Kanban,
  LayoutGrid,
  List,
  Loader2,
  Plus,
  SlidersHorizontal,
  Table as TableIcon,
  Workflow,
} from "lucide-react"

import PageContainer from "@/components/common/PageContainer"
import PageHeader from "@/components/common/PageHeader"
import SearchInput from "@/components/common/SearchInput"
import ShortcutHint from "@/components/shortcuts/ShortcutHint"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import DataPagination from "@/components/common/DataPagination"
import {
  useProjectDependenciesQuery,
  useTasksByProjectQuery,
  useUpdateTaskDetailsMutation,
  useUpdateTaskScheduleMutation,
  useUpdateTaskStatusMutation,
  useDeleteTaskMutation,
} from "@/features/tasks/hooks/useTasksQuery"
import { useProjectDetailQuery } from "@/features/projects/hooks/useProjectsQuery"
import { useProjectPhasesQuery } from "@/features/projects/hooks/useProjectPhasesQuery"
import { useProjectWorkflowColumnsQuery } from "@/features/workflow/hooks/useWorkflowColumnsQuery"
import type { WorkflowColumn } from "@/features/workflow/types/workflowColumn.types"
import WorkflowColumnsConfigSection from "@/features/workflow/components/WorkflowColumnsConfigSection"
import { useAppSelector } from "@/hooks/redux-hooks"
import { getApiErrorMessage } from "@/lib/apiError"
import { downloadCsv } from "@/lib/csvExport"
import type {
  Task,
  TaskPriority,
  TaskStatus,
  TaskView,
  UpdateTaskScheduleRequest,
} from "@/features/tasks/types/task.types"
import TaskCard from "@/features/tasks/components/views/TaskCard"
import TaskList from "@/features/tasks/components/views/TaskList"
import TaskTable from "@/features/tasks/components/views/TaskTable"
import TaskKanbanBoard from "@/features/tasks/components/kanban/TaskKanbanBoard"
import TaskCalendarView from "@/features/tasks/components/calendar/TaskCalendarView"
import ProjectPlanningTimeline from "@/features/tasks/components/gantt/ProjectPlanningTimeline"
import ProjectPhasesSection from "@/features/projects/components/sections/ProjectPhasesSection"
import { toast } from "@/components/ui/toast"
import confetti from "canvas-confetti"

type StatusFilter = "ALL" | TaskStatus
type PriorityFilter = "ALL" | TaskPriority
type SortField = "createdAt" | "dueDate" | "title" | "taskPriority" | "taskStatus"
type SortOrder = "asc" | "desc"

export default function ProjectTasksPage() {
  const navigate = useNavigate()
  const { projectId } = useParams<{ projectId: string }>()

  const [page, setPage] = useState(0)
  const [size, setSize] = useState(10)
  const [view, setView] = useState<TaskView>("card")
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL")
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>("ALL")
  const [phaseFilter, setPhaseFilter] = useState<string>("ALL")
  const [columnFilter, setColumnFilter] = useState<string>("ALL")
  const [managePhasesOpen, setManagePhasesOpen] = useState(false)
  const [manageWorkflowOpen, setManageWorkflowOpen] = useState(false)
  const [sortBy, setSortBy] = useState<SortField>("createdAt")
  const [sortOrder, setSortOrder] = useState<SortOrder>("desc")

  const currentUser = useAppSelector((state) => state.auth.user)

  // Load project details via React Query
  const { data: project } = useProjectDetailQuery(projectId)
  const { data: projectPhases = [] } = useProjectPhasesQuery(projectId, {
    enabled: Boolean(projectId),
  })
  const { data: workflowColumns = [] } = useProjectWorkflowColumnsQuery(
    projectId,
    false,
    { enabled: Boolean(projectId) }
  )

  // Fetch project tasks with pagination via React Query
  const {
    data: tasksPageData,
    isLoading: loading,
    error: queryError,
  } = useTasksByProjectQuery({
    projectId: projectId || "",
    page,
    size,
  })

  const updateStatusMutation = useUpdateTaskStatusMutation()
  const updateDetailsMutation = useUpdateTaskDetailsMutation()
  const updateScheduleMutation = useUpdateTaskScheduleMutation(projectId)
  const deleteTaskMutation = useDeleteTaskMutation(projectId)

  const canManagePhases =
    currentUser?.user_role === "ADMIN" ||
    currentUser?.user_role === "SUPER_ADMIN" ||
    Boolean(project?.owner?.id && currentUser?.id === project.owner.id)

  const tasks = tasksPageData?.content ?? []
  const totalElements = tasksPageData?.totalElements ?? 0
  const totalPages = tasksPageData?.totalPages ?? 0
  const error = queryError ? getApiErrorMessage(queryError, "Unable to load project tasks.") : null

  const { data: projectDependencies = [] } = useProjectDependenciesQuery(projectId, {
    enabled: Boolean(projectId),
  })

  const blockedTaskIds = useMemo(() => {
    const taskMap = new Map<string, Task>()
    tasks.forEach((t) => taskMap.set(t.id, t))
    const blocked = new Set<string>()
    for (const edge of projectDependencies) {
      const source = taskMap.get(edge.sourceTaskId)
      if (source && source.taskStatus !== "DONE") {
        blocked.add(edge.targetTaskId)
      }
    }
    return blocked
  }, [tasks, projectDependencies])

  // Client-side filtering & sorting for the loaded tasks
  const filteredTasks = useMemo(() => {
    const keyword = search.trim().toLowerCase()

    const list = tasks.filter((t) => {
      const matchesSearch =
        !keyword ||
        t.title?.toLowerCase().includes(keyword) ||
        t.description?.toLowerCase().includes(keyword)

      const matchesStatus =
        statusFilter === "ALL" || t.taskStatus === statusFilter

      const matchesPriority =
        priorityFilter === "ALL" || t.taskPriority === priorityFilter

      const matchesPhase =
        phaseFilter === "ALL" ||
        (phaseFilter === "UNASSIGNED"
          ? !t.phaseId
          : t.phaseId === phaseFilter)

      const matchesColumn =
        columnFilter === "ALL" || t.workflowColumnId === columnFilter

      return (
        matchesSearch &&
        matchesStatus &&
        matchesPriority &&
        matchesPhase &&
        matchesColumn
      )
    })

    list.sort((a, b) => {
      if (sortBy === "createdAt") {
        const timeA = new Date(a.createdAt).getTime() || 0
        const timeB = new Date(b.createdAt).getTime() || 0
        return sortOrder === "asc" ? timeA - timeB : timeB - timeA
      }
      if (sortBy === "dueDate") {
        const timeA = a.dueDate ? new Date(a.dueDate).getTime() : 0
        const timeB = b.dueDate ? new Date(b.dueDate).getTime() : 0
        return sortOrder === "asc" ? timeA - timeB : timeB - timeA
      }
      if (sortBy === "title") {
        return sortOrder === "asc"
          ? (a.title || "").localeCompare(b.title || "")
          : (b.title || "").localeCompare(a.title || "")
      }
      return 0
    })

    return list
  }, [tasks, search, statusFilter, priorityFilter, phaseFilter, columnFilter, sortBy, sortOrder])

  const handleTaskDelete = async (task: Task) => {
    const confirmed = window.confirm(
      `Delete "${task.title}"? This action cannot be undone.`
    )
    if (!confirmed) return

    try {
      await deleteTaskMutation.mutateAsync({ id: task.id })
      toast.add({
        type: "success",
        title: "Task deleted",
        description: `"${task.title}" was removed.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Delete failed",
        description: getApiErrorMessage(err, "Failed to delete task."),
      })
    }
  }

  const handleTaskStatusChange = async (
    taskId: string,
    newStatus: TaskStatus,
    targetColumn?: WorkflowColumn
  ) => {
    const previousTask = tasks.find((t) => t.id === taskId)
    if (!previousTask) return

    try {
      await updateStatusMutation.mutateAsync({
        id: taskId,
        status: newStatus,
        workflowColumnId: targetColumn?.id,
      })
      if (newStatus === "DONE") {
        try {
          confetti({
            particleCount: 50,
            spread: 60,
            origin: { y: 0.7 },
          })
        } catch {
          // ignore confetti error
        }
      }
      const destinationLabel = targetColumn?.name ?? newStatus.replace("_", " ")
      const currentInTarget = targetColumn
        ? tasks.filter((t) => t.id !== taskId && t.workflowColumnId === targetColumn.id).length + 1
        : 0
      const softWipExceeded =
        targetColumn &&
        !targetColumn.enforceWipLimit &&
        targetColumn.wipLimit != null &&
        currentInTarget > targetColumn.wipLimit

      toast.add({
        type: softWipExceeded ? "warning" : "success",
        title: `Task moved to ${destinationLabel}`,
        description: softWipExceeded
          ? `"${previousTask.title}" moved — soft WIP limit exceeded (${currentInTarget}/${targetColumn.wipLimit}).`
          : `"${previousTask.title}" updated successfully.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Status update failed",
        description: getApiErrorMessage(err, "Failed to update status"),
      })
    }
  }

  const handleTaskReschedule = async (
    task: Task,
    nextDueDateIso: string | null
  ) => {
    try {
      const updated = await updateDetailsMutation.mutateAsync({
        id: task.id,
        title: task.title,
        description: task.description ?? undefined,
        taskStatus: task.taskStatus,
        taskPriority: task.taskPriority,
        dueDate: nextDueDateIso,
        projectId: task.project?.id ?? projectId ?? "",
        assignedToId: task.assignedTo?.id ?? "",
        assigneeIds: task.assignees?.map((a) => a.id),
        createdById: task.createdBy?.id ?? "",
      })
      toast.add({
        type: "success",
        title: nextDueDateIso ? "Task rescheduled" : "Due date cleared",
        description: `"${updated.title}" schedule updated successfully.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Reschedule failed",
        description: getApiErrorMessage(err, "Failed to update due date."),
      })
    }
  }

  const handleUpdateTaskSchedule = async (
    task: Task,
    schedule: UpdateTaskScheduleRequest
  ) => {
    try {
      const updated = await updateScheduleMutation.mutateAsync({
        taskId: task.id,
        data: schedule,
      })
      toast.add({
        type: "success",
        title: "Task schedule updated",
        description: `"${updated.title}" timeline updated successfully.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Schedule update failed",
        description: getApiErrorMessage(err, "Failed to update task schedule."),
      })
    }
  }

  const handleExportCsv = () => {
    const slug = (project?.name || "project")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
    downloadCsv(`${slug || "project"}-tasks-export.csv`, filteredTasks, [
      { header: "Title", accessor: (t) => t.title },
      { header: "Project", accessor: (t) => t.project?.name ?? project?.name ?? "" },
      { header: "Workflow Stage", accessor: (t) => t.workflowColumnName ?? t.taskStatus },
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
      { header: "Created At", accessor: (t) => t.createdAt },
    ])
    toast.add({
      type: "success",
      title: "CSV exported",
      description: `Exported ${filteredTasks.length} task${filteredTasks.length === 1 ? "" : "s"}.`,
    })
  }

  const handlePageChange = (nextPage: number) => {
    if (nextPage < 0 || nextPage >= totalPages) return
    setPage(nextPage)
  }

  return (
    <PageContainer>
      {/* Top back & Page Header */}
      <div className="mb-6">
        <Button
          type="button"
          variant="ghost"
          className="mb-4 -ml-3 gap-2"
          onClick={() => navigate(`/app/projects/${projectId}`)}
        >
          <ArrowLeft className="size-4" />
          Project
        </Button>

        <PageHeader
          title={project ? `${project.name} Tasks` : "Project Tasks"}
          description="Manage and track work items for this project."
          className="mb-0"
          actions={
            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              {canManagePhases && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setManageWorkflowOpen(true)}
                  className="h-8 gap-1.5 text-xs"
                >
                  <SlidersHorizontal className="size-3.5" />
                  <span>Board Workflow</span>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleExportCsv}
                disabled={filteredTasks.length === 0}
                className="h-8 gap-1.5 text-xs"
              >
                <Download className="size-3.5" />
                <span>Export CSV</span>
              </Button>
              <Button
                type="button"
                onClick={() =>
                  navigate(`/app/tasks/create${projectId ? `?projectId=${projectId}` : ""}`)
                }
                className="w-full sm:w-auto gap-2"
              >
                <Plus className="size-4" />
                <span>Create Task</span>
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
      </div>

      {/* Project metrics summary cards */}
      {project && (
        <div className="mb-6 grid grid-cols-3 gap-2 sm:gap-3">
          <Card>
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-3 p-2.5 sm:p-4">
              <div className="flex size-7 sm:size-10 items-center justify-center rounded-lg bg-primary/10">
                <Kanban className="size-3.5 sm:size-5 text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Total Tasks</p>
                <p className="truncate text-sm sm:text-base font-semibold">{totalElements}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-3 p-2.5 sm:p-4">
              <div className="flex size-7 sm:size-10 items-center justify-center rounded-lg bg-green-500/10">
                <Check className="size-3.5 sm:size-5 text-green-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">Completed</p>
                <p className="truncate text-sm sm:text-base font-semibold">
                  {tasks.filter((t) => t.taskStatus === "DONE").length}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex flex-col sm:flex-row items-start sm:items-center gap-1.5 sm:gap-3 p-2.5 sm:p-4">
              <div className="flex size-7 sm:size-10 items-center justify-center rounded-lg bg-amber-500/10">
                <CalendarDays className="size-3.5 sm:size-5 text-amber-600" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] sm:text-xs text-muted-foreground truncate">In Progress</p>
                <p className="truncate text-sm sm:text-base font-semibold">
                  {tasks.filter((t) => t.taskStatus === "IN_PROGRESS").length}
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Toolbar / Controls */}
      <div className="mb-6 flex flex-col gap-3 rounded-lg border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="flex-1 max-w-sm">
            <SearchInput
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              aria-label="Search tasks"
              aria-keyshortcuts="/"
              data-page-search=""
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Status Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger render={
                <Button variant="outline" size="sm" className="h-9 gap-1 text-xs">
                  <Filter className="size-3.5" />
                  Status: {statusFilter === "ALL" ? "All" : statusFilter.replace("_", " ")}
                </Button>
              } />
              <DropdownMenuContent align="start">
                {(["ALL", "TODO", "IN_PROGRESS", "DONE", "CANCELLED"] as const).map(
                  (st) => (
                    <DropdownMenuItem
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className="justify-between text-xs"
                    >
                      {st === "ALL" ? "All statuses" : st.replace("_", " ")}
                      {statusFilter === st && <Check className="size-3.5 text-primary" />}
                    </DropdownMenuItem>
                  )
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Priority Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger render={
                <Button variant="outline" size="sm" className="h-9 gap-1 text-xs">
                  Priority: {priorityFilter === "ALL" ? "All" : priorityFilter}
                </Button>
              } />
              <DropdownMenuContent align="start">
                {(["ALL", "LOW", "MEDIUM", "HIGH", "URGENT"] as const).map((pr) => (
                  <DropdownMenuItem
                    key={pr}
                    onClick={() => setPriorityFilter(pr)}
                    className="justify-between text-xs"
                  >
                    {pr === "ALL" ? "All priorities" : pr}
                    {priorityFilter === pr && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Stage / Workflow Column Dropdown */}
            {workflowColumns.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger render={
                  <Button variant="outline" size="sm" className="h-9 gap-1 text-xs">
                    Stage:{" "}
                    {columnFilter === "ALL"
                      ? "All"
                      : workflowColumns.find((c) => c.id === columnFilter)?.name ?? "Selected"}
                  </Button>
                } />
                <DropdownMenuContent align="start">
                  <DropdownMenuItem
                    onClick={() => setColumnFilter("ALL")}
                    className="justify-between text-xs"
                  >
                    All workflow stages
                    {columnFilter === "ALL" && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {workflowColumns.map((col) => (
                    <DropdownMenuItem
                      key={col.id}
                      onClick={() => setColumnFilter(col.id)}
                      className="justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: col.color || "#64748b" }}
                        />
                        <span className="truncate">{col.name}</span>
                      </span>
                      {columnFilter === col.id && <Check className="size-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Phase Dropdown */}
            {projectPhases.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger render={
                  <Button variant="outline" size="sm" className="h-9 gap-1 text-xs">
                    Phase:{" "}
                    {phaseFilter === "ALL"
                      ? "All"
                      : phaseFilter === "UNASSIGNED"
                        ? "Unassigned"
                        : projectPhases.find((p) => p.id === phaseFilter)?.name ?? "Selected"}
                  </Button>
                } />
                <DropdownMenuContent align="start">
                  <DropdownMenuItem
                    onClick={() => setPhaseFilter("ALL")}
                    className="justify-between text-xs"
                  >
                    All phases
                    {phaseFilter === "ALL" && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => setPhaseFilter("UNASSIGNED")}
                    className="justify-between text-xs"
                  >
                    Unassigned
                    {phaseFilter === "UNASSIGNED" && <Check className="size-3.5 text-primary" />}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  {projectPhases.map((phase) => (
                    <DropdownMenuItem
                      key={phase.id}
                      onClick={() => setPhaseFilter(phase.id)}
                      className="justify-between gap-2 text-xs"
                    >
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="size-2 rounded-full shrink-0"
                          style={{ backgroundColor: phase.color || "#6366f1" }}
                        />
                        <span className="truncate">{phase.name}</span>
                      </span>
                      {phaseFilter === phase.id && <Check className="size-3.5 text-primary" />}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            {/* Sort Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger render={
                <Button variant="outline" size="sm" className="h-9 gap-1 text-xs">
                  Sort: {sortBy === "createdAt" ? "Created date" : sortBy === "dueDate" ? "Due date" : "Title"} ({sortOrder})
                </Button>
              } />
              <DropdownMenuContent align="start">
                <DropdownMenuItem
                  onClick={() => {
                    setSortBy("createdAt")
                    setSortOrder("desc")
                  }}
                  className="text-xs"
                >
                  Newest first
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSortBy("createdAt")
                    setSortOrder("asc")
                  }}
                  className="text-xs"
                >
                  Oldest first
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => {
                    setSortBy("dueDate")
                    setSortOrder("asc")
                  }}
                  className="text-xs"
                >
                  Due date (soonest)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSortBy("title")
                    setSortOrder("asc")
                  }}
                  className="text-xs"
                >
                  Title (A-Z)
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {/* View Switcher */}
        <div className="flex items-center gap-1 border-t pt-2 sm:border-t-0 sm:pt-0">
          <Button
            variant={view === "card" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("card")}
            className="size-8 p-0"
            title="Card View"
          >
            <LayoutGrid className="size-4" />
          </Button>
          <Button
            variant={view === "list" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("list")}
            className="size-8 p-0"
            title="List View"
          >
            <List className="size-4" />
          </Button>
          <Button
            variant={view === "table" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("table")}
            className="size-8 p-0"
            title="Table View"
          >
            <TableIcon className="size-4" />
          </Button>
          <Button
            variant={view === "kanban" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("kanban")}
            className="size-8 p-0"
            title="Kanban View"
          >
            <Kanban className="size-4" />
          </Button>
          <Button
            variant={view === "calendar" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("calendar")}
            className="size-8 p-0"
            title="Calendar View"
            aria-label="Calendar View"
          >
            <CalendarDays className="size-4" />
          </Button>
          <Button
            variant={view === "timeline" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => setView("timeline")}
            className="size-8 p-0"
            title="Planning Timeline"
          >
            <Workflow className="size-4" />
          </Button>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="flex min-h-64 items-center justify-center rounded-xl border bg-card">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" />
            Loading project tasks...
          </div>
        </div>
      ) : error ? (
        <Alert variant="destructive" className="mb-6">
          <AlertTitle>Unable to load tasks</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : filteredTasks.length === 0 &&
        !(
          view === "kanban" &&
          workflowColumns.length > 0 &&
          !search.trim() &&
          statusFilter === "ALL" &&
          priorityFilter === "ALL" &&
          phaseFilter === "ALL" &&
          columnFilter === "ALL"
        ) ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-dashed bg-card px-6 py-12 text-center">
          <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-muted">
            <CircleUserRound className="size-6 text-muted-foreground" />
          </div>
          <h3 className="text-base font-semibold">No tasks found</h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {search || statusFilter !== "ALL" || priorityFilter !== "ALL"
              ? "Try adjusting your search query or filter selections."
              : "No tasks have been created for this project yet."}
          </p>
          <Button
            className="mt-4"
            size="sm"
            onClick={() =>
              navigate(`/app/tasks/create${projectId ? `?projectId=${projectId}` : ""}`)
            }
          >
            <Plus className="size-4" />
            Create First Task
          </Button>
        </div>
      ) : (
        <>
          {view === "card" && (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredTasks.map((task: Task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  isBlocked={blockedTaskIds.has(task.id)}
                  onView={(t: Task) => navigate(`/app/tasks/${t.id}`)}
                  onDelete={handleTaskDelete}
                  onStatusChange={(t: Task) => {
                    const next: TaskStatus = t.taskStatus === "DONE" ? "IN_PROGRESS" : "DONE"
                    handleTaskStatusChange(t.id, next)
                  }}
                />
              ))}
            </div>
          )}

          {view === "list" && (
            <TaskList
              tasks={filteredTasks}
              onView={(t: Task) => navigate(`/app/tasks/${t.id}`)}
              onDelete={handleTaskDelete}
            />
          )}

          {view === "table" && (
            <TaskTable
              tasks={filteredTasks}
              onView={(t: Task) => navigate(`/app/tasks/${t.id}`)}
              onDelete={handleTaskDelete}
            />
          )}

          {view === "kanban" && (
            <TaskKanbanBoard
              tasks={filteredTasks}
              columns={workflowColumns}
              canConfigureBoard={canManagePhases}
              onConfigureBoard={() => setManageWorkflowOpen(true)}
              onViewTask={(t: Task) => navigate(`/app/tasks/${t.id}`)}
              onDeleteTask={handleTaskDelete}
              onStatusChange={handleTaskStatusChange}
              onAddTask={(status: TaskStatus, columnId?: string) =>
                navigate(
                  `/app/tasks/create?projectId=${projectId}&status=${status}${
                    columnId ? `&columnId=${columnId}` : ""
                  }`
                )
              }
            />
          )}

          {view === "calendar" && (
            <TaskCalendarView
              tasks={filteredTasks}
              onViewTask={(t: Task) => navigate(`/app/tasks/${t.id}`)}
              onRescheduleTask={handleTaskReschedule}
              isRescheduling={updateDetailsMutation.isPending}
            />
          )}

          {view === "timeline" && (
            <ProjectPlanningTimeline
              tasks={filteredTasks}
              dependencies={projectDependencies}
              phases={projectPhases}
              projectStartDate={project?.startDate}
              projectDueDate={project?.dueDate}
              onUpdateTaskSchedule={handleUpdateTaskSchedule}
              isUpdatingSchedule={updateScheduleMutation.isPending}
              onManagePhases={canManagePhases ? () => setManagePhasesOpen(true) : undefined}
            />
          )}
        </>
      )}

      {/* Manage Workflow Columns & WIP Limits Dialog */}
      <Dialog open={manageWorkflowOpen} onOpenChange={setManageWorkflowOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Configure Kanban Workflow &amp; WIP Limits</DialogTitle>
            <DialogDescription>
              Customize workflow columns, apply enterprise presets, and configure soft or strict Work-In-Progress limits.
            </DialogDescription>
          </DialogHeader>
          {projectId && (
            <WorkflowColumnsConfigSection
              projectId={projectId}
              canManage={canManagePhases}
              embedded
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Manage Phases Dialog */}
      <Dialog open={managePhasesOpen} onOpenChange={setManagePhasesOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Manage Project Phases &amp; Sprints</DialogTitle>
            <DialogDescription>
              Create, reorder, or adjust sprint dates used in this project&apos;s Gantt timeline.
            </DialogDescription>
          </DialogHeader>
          {projectId && (
            <ProjectPhasesSection
              projectId={projectId}
              projectStartDate={project?.startDate}
              projectDueDate={project?.dueDate}
              canManage={canManagePhases}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* Pagination (always visible when project has tasks, even if current page filter is empty) */}
      {!loading && !error && totalElements > 0 && (
        <DataPagination
          className="mt-6"
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          pageSize={size}
          itemLabel="tasks"
          onPageChange={handlePageChange}
          onPageSizeChange={(newSize) => {
            setSize(newSize)
            setPage(0)
          }}
        />
      )}
    </PageContainer>
  )
}
