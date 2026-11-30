import { useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  CalendarClock,
  ChevronDown,
  ChevronRight,
  Diamond,
  GitBranch,
  Layers,
  LocateFixed,
  Settings2,
} from "lucide-react"

import StatusBadge from "@/components/common/StatusBadge"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ProjectPhase } from "@/features/projects/types/phase.types"
import type {
  ProjectDependencyEdge,
  Task,
  UpdateTaskScheduleRequest,
} from "@/features/tasks/types/task.types"
import { cn } from "@/lib/utils"
import {
  computeDependencyArrowPath,
  computePhaseBarGeometry,
  computeTaskBarGeometry,
  computeTimelineRange,
  GANTT_ROW_HEIGHT,
  MS_PER_DAY,
  type GanttZoomLevel,
  type TaskBarGeometry,
} from "./ganttUtils"

interface TaskGanttChartProps {
  tasks: Task[]
  dependencies: ProjectDependencyEdge[]
  phases?: ProjectPhase[]
  projectStartDate?: string | null
  projectDueDate?: string | null
  onUpdateTaskSchedule?: (
    task: Task,
    schedule: UpdateTaskScheduleRequest
  ) => Promise<void>
  isUpdatingSchedule?: boolean
  onManagePhases?: () => void
}

type GanttRow =
  | {
      type: "phase"
      key: string
      phase: ProjectPhase | null
      title: string
      color: string
      taskCount: number
      collapsed: boolean
    }
  | {
      type: "task"
      key: string
      task: Task
      geometry: TaskBarGeometry
    }

interface DragInteractionState {
  task: Task
  mode: "move" | "resize-start" | "resize-end"
  startClientX: number
  deltaDays: number
  origGeometry: TaskBarGeometry
}

const NO_PHASE_VALUE = "__UNASSIGNED_PHASE__"

function getStatusBarColorClass(status: Task["taskStatus"], isBlocked: boolean): string {
  if (isBlocked) {
    return "bg-destructive/85 border-destructive text-destructive-foreground"
  }
  switch (status) {
    case "DONE":
      return "bg-emerald-600/90 border-emerald-700 text-white"
    case "IN_PROGRESS":
      return "bg-primary border-primary text-primary-foreground"
    case "CANCELLED":
      return "bg-muted border-muted-foreground/30 text-muted-foreground line-through"
    default:
      return "bg-sky-600/90 border-sky-700 text-white"
  }
}

function formatUtcDateLabel(ms: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(ms))
}

function dateInputToUtcIso(dateVal?: string): string | null {
  if (!dateVal || !dateVal.trim()) return null
  const datePart = dateVal.trim().split(" ")[0]
  const d = new Date(`${datePart}T00:00:00.000Z`)
  return Number.isNaN(d.getTime()) ? null : d.toISOString()
}

/**
 * Interactive Gantt chart supporting Day/Week/Month zoom levels, collapsible phase
 * swimlanes, milestone diamonds, SVG dependency arrows, pointer drag/resize rescheduling,
 * and an accessible schedule editor dialog.
 */
export default function TaskGanttChart({
  tasks,
  dependencies,
  phases = [],
  projectStartDate,
  projectDueDate,
  onUpdateTaskSchedule,
  isUpdatingSchedule = false,
  onManagePhases,
}: TaskGanttChartProps) {
  const [zoom, setZoom] = useState<GanttZoomLevel>("week")
  const [groupByPhase, setGroupByPhase] = useState<boolean>(phases.length > 0)
  const [showDependencies, setShowDependencies] = useState<boolean>(true)
  const [collapsedPhaseKeys, setCollapsedPhaseKeys] = useState<Record<string, boolean>>({})
  const [dragState, setDragState] = useState<DragInteractionState | null>(null)

  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [formStartDate, setFormStartDate] = useState("")
  const [formDueDate, setFormDueDate] = useState("")
  const [formPhaseId, setFormPhaseId] = useState<string>(NO_PHASE_VALUE)
  const [formMilestone, setFormMilestone] = useState(false)

  const scrollContainerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    if (phases.length > 0) {
      setGroupByPhase(true)
    }
  }, [phases.length])

  const range = useMemo(
    () => computeTimelineRange(tasks, phases, projectStartDate, projectDueDate, zoom),
    [tasks, phases, projectStartDate, projectDueDate, zoom]
  )

  const blockedTaskIds = useMemo(() => {
    const taskMap = new Map<string, Task>()
    tasks.forEach((t) => taskMap.set(t.id, t))
    const blocked = new Set<string>()
    for (const edge of dependencies) {
      const source = taskMap.get(edge.sourceTaskId)
      if (source && source.taskStatus !== "DONE") {
        blocked.add(edge.targetTaskId)
      }
    }
    return blocked
  }, [tasks, dependencies])

  const { scheduledTasks, unscheduledTasks, geometryMap } = useMemo(() => {
    const scheduled: Task[] = []
    const unscheduled: Task[] = []
    const gMap = new Map<string, TaskBarGeometry>()

    for (const task of tasks) {
      const geom = computeTaskBarGeometry(task, range.startMs, range.pxPerDay)
      gMap.set(task.id, geom)
      if (geom.isUnscheduled) {
        unscheduled.push(task)
      } else {
        scheduled.push(task)
      }
    }

    return { scheduledTasks: scheduled, unscheduledTasks: unscheduled, geometryMap: gMap }
  }, [tasks, range.startMs, range.pxPerDay])

  const rows = useMemo<GanttRow[]>(() => {
    const result: GanttRow[] = []
    const sortBySchedule = (list: Task[]) =>
      [...list].sort((a, b) => {
        const ga = geometryMap.get(a.id)
        const gb = geometryMap.get(b.id)
        return (ga?.startMs ?? 0) - (gb?.startMs ?? 0)
      })

    if (groupByPhase && phases.length > 0) {
      const phaseIds = new Set(phases.map((p) => p.id))
      const tasksByPhase = new Map<string, Task[]>()
      const unassigned: Task[] = []

      for (const t of scheduledTasks) {
        if (t.phaseId && phaseIds.has(t.phaseId)) {
          const arr = tasksByPhase.get(t.phaseId) ?? []
          arr.push(t)
          tasksByPhase.set(t.phaseId, arr)
        } else {
          unassigned.push(t)
        }
      }

      const orderedPhases = [...phases].sort((a, b) => a.sortOrder - b.sortOrder)
      for (const phase of orderedPhases) {
        const phaseTasks = sortBySchedule(tasksByPhase.get(phase.id) ?? [])
        const pKey = `phase-${phase.id}`
        const isCollapsed = Boolean(collapsedPhaseKeys[pKey])
        result.push({
          type: "phase",
          key: pKey,
          phase,
          title: phase.name,
          color: phase.color || "#6366f1",
          taskCount: phaseTasks.length,
          collapsed: isCollapsed,
        })
        if (!isCollapsed) {
          for (const task of phaseTasks) {
            result.push({
              type: "task",
              key: `task-${task.id}`,
              task,
              geometry: geometryMap.get(task.id)!,
            })
          }
        }
      }

      if (unassigned.length > 0) {
        const uKey = "phase-unassigned"
        const isCollapsed = Boolean(collapsedPhaseKeys[uKey])
        result.push({
          type: "phase",
          key: uKey,
          phase: null,
          title: "Unassigned / Backlog",
          color: "#64748b",
          taskCount: unassigned.length,
          collapsed: isCollapsed,
        })
        if (!isCollapsed) {
          for (const task of sortBySchedule(unassigned)) {
            result.push({
              type: "task",
              key: `task-${task.id}`,
              task,
              geometry: geometryMap.get(task.id)!,
            })
          }
        }
      }
      return result
    }

    for (const task of sortBySchedule(scheduledTasks)) {
      result.push({
        type: "task",
        key: `task-${task.id}`,
        task,
        geometry: geometryMap.get(task.id)!,
      })
    }
    return result
  }, [groupByPhase, phases, scheduledTasks, geometryMap, collapsedPhaseKeys])

  const taskRowIndexMap = useMemo(() => {
    const map = new Map<string, number>()
    rows.forEach((row, index) => {
      if (row.type === "task") {
        map.set(row.task.id, index)
      }
    })
    return map
  }, [rows])

  const dragRef = useRef<DragInteractionState | null>(dragState)
  dragRef.current = dragState

  const commitDragSchedule = useMemo(
    () => async (state: DragInteractionState) => {
      if (!onUpdateTaskSchedule || state.deltaDays === 0) return

      const { task, mode, deltaDays, origGeometry } = state
      if (origGeometry.isMilestone) {
        const nextIso = new Date(origGeometry.endMs + deltaDays * MS_PER_DAY).toISOString()
        await onUpdateTaskSchedule(task, {
          startDate: nextIso,
          dueDate: nextIso,
          milestone: true,
        })
        return
      }

      if (mode === "move") {
        const nextStartIso = new Date(origGeometry.startMs + deltaDays * MS_PER_DAY).toISOString()
        const nextDueIso = new Date(origGeometry.endMs + deltaDays * MS_PER_DAY).toISOString()
        await onUpdateTaskSchedule(task, {
          startDate: nextStartIso,
          dueDate: nextDueIso,
        })
        return
      }

      if (mode === "resize-start") {
        const clampedStartMs = Math.min(
          origGeometry.endMs,
          origGeometry.startMs + deltaDays * MS_PER_DAY
        )
        await onUpdateTaskSchedule(task, {
          startDate: new Date(clampedStartMs).toISOString(),
          dueDate: new Date(origGeometry.endMs).toISOString(),
        })
        return
      }

      if (mode === "resize-end") {
        const clampedEndMs = Math.max(
          origGeometry.startMs,
          origGeometry.endMs + deltaDays * MS_PER_DAY
        )
        await onUpdateTaskSchedule(task, {
          startDate: new Date(origGeometry.startMs).toISOString(),
          dueDate: new Date(clampedEndMs).toISOString(),
        })
      }
    },
    [onUpdateTaskSchedule]
  )

  useEffect(() => {
    if (!dragState) return

    const handlePointerMove = (e: PointerEvent) => {
      const current = dragRef.current
      if (!current) return
      const dx = e.clientX - current.startClientX
      const nextDeltaDays = Math.round(dx / range.pxPerDay)
      if (nextDeltaDays !== current.deltaDays) {
        setDragState((prev) => (prev ? { ...prev, deltaDays: nextDeltaDays } : null))
      }
    }

    const handlePointerUp = () => {
      const finalState = dragRef.current
      setDragState(null)
      if (finalState) {
        void commitDragSchedule(finalState)
      }
    }

    window.addEventListener("pointermove", handlePointerMove)
    window.addEventListener("pointerup", handlePointerUp)
    return () => {
      window.removeEventListener("pointermove", handlePointerMove)
      window.removeEventListener("pointerup", handlePointerUp)
    }
  }, [Boolean(dragState), range.pxPerDay, commitDragSchedule])

  const getEffectiveGeometry = (task: Task, base: TaskBarGeometry): TaskBarGeometry => {
    if (!dragState || dragState.task.id !== task.id || dragState.deltaDays === 0) {
      return base
    }
    const deltaPx = dragState.deltaDays * range.pxPerDay
    if (base.isMilestone || dragState.mode === "move") {
      return {
        ...base,
        leftPx: base.leftPx + deltaPx,
        centerX: base.centerX + deltaPx,
      }
    }
    if (dragState.mode === "resize-start") {
      const maxLeft = base.leftPx + base.widthPx - range.pxPerDay
      const nextLeft = Math.min(maxLeft, base.leftPx + deltaPx)
      const nextWidth = Math.max(20, base.widthPx - (nextLeft - base.leftPx))
      return {
        ...base,
        leftPx: nextLeft,
        widthPx: nextWidth,
        centerX: nextLeft + nextWidth / 2,
      }
    }
    const nextWidth = Math.max(20, base.widthPx + deltaPx)
    return {
      ...base,
      widthPx: nextWidth,
      centerX: base.leftPx + nextWidth / 2,
    }
  }

  const jumpToToday = () => {
    const el = scrollContainerRef.current
    if (!el || range.todayOffsetPx === null) return
    el.scrollTo({
      left: Math.max(0, range.todayOffsetPx - el.clientWidth / 2),
      behavior: "smooth",
    })
  }

  const openScheduleModal = (task: Task) => {
    setEditingTask(task)
    setFormStartDate(task.startDate ? task.startDate.slice(0, 10) : "")
    setFormDueDate(task.dueDate ? task.dueDate.slice(0, 10) : "")
    setFormPhaseId(task.phaseId || NO_PHASE_VALUE)
    setFormMilestone(Boolean(task.milestone))
  }

  const handleSaveScheduleDialog = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingTask || !onUpdateTaskSchedule) return

    const startIso = dateInputToUtcIso(formStartDate)
    const dueIso = dateInputToUtcIso(formDueDate)

    await onUpdateTaskSchedule(editingTask, {
      startDate: formMilestone && dueIso && !startIso ? dueIso : startIso,
      clearStartDate: !startIso && !formMilestone && Boolean(editingTask.startDate),
      dueDate: dueIso,
      clearDueDate: !dueIso && Boolean(editingTask.dueDate),
      milestone: formMilestone,
      phaseId: formPhaseId !== NO_PHASE_VALUE ? formPhaseId : null,
      clearPhase: formPhaseId === NO_PHASE_VALUE && Boolean(editingTask.phaseId),
    })

    setEditingTask(null)
  }

  const toggleCollapse = (key: string) => {
    setCollapsedPhaseKeys((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const projectMinDate = projectStartDate ? projectStartDate.slice(0, 10) : undefined
  const projectMaxDate = projectDueDate ? projectDueDate.slice(0, 10) : undefined

  return (
    <div className="space-y-4">
      {/* Gantt Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-card p-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <div
            role="group"
            aria-label="Timeline zoom level"
            className="inline-flex items-center rounded-md border bg-background p-0.5"
          >
            {(["day", "week", "month"] as const).map((level) => (
              <Button
                key={level}
                type="button"
                variant={zoom === level ? "secondary" : "ghost"}
                size="sm"
                className="h-7 px-2.5 text-xs capitalize"
                onClick={() => setZoom(level)}
              >
                {level}
              </Button>
            ))}
          </div>

          {range.todayOffsetPx !== null && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={jumpToToday}
            >
              <LocateFixed className="size-3.5" />
              <span>Today</span>
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {phases.length > 0 && (
            <Button
              type="button"
              variant={groupByPhase ? "secondary" : "outline"}
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={() => setGroupByPhase((prev) => !prev)}
            >
              <Layers className="size-3.5" />
              <span>Group by Phase</span>
            </Button>
          )}

          <Button
            type="button"
            variant={showDependencies ? "secondary" : "outline"}
            size="sm"
            className="h-8 gap-1.5 text-xs"
            onClick={() => setShowDependencies((prev) => !prev)}
          >
            <GitBranch className="size-3.5" />
            <span>Dependencies ({dependencies.length})</span>
          </Button>

          {onManagePhases && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1.5 text-xs"
              onClick={onManagePhases}
            >
              <Settings2 className="size-3.5" />
              <span>Manage Phases</span>
            </Button>
          )}
        </div>
      </div>

      {/* Main Gantt Scrollable Canvas */}
      {rows.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-xs text-muted-foreground">
          No scheduled tasks in the current filter. Schedule dates below to display tasks on the Gantt chart.
        </div>
      ) : (
        <div className="rounded-xl border bg-card overflow-hidden">
          <div
            ref={scrollContainerRef}
            className="max-w-full overflow-x-auto"
          >
            <div
              className="flex min-w-max"
              style={{ width: `calc(16rem + ${range.totalWidthPx}px)` }}
            >
              {/* Left Sticky Task Column */}
              <div className="sticky left-0 z-20 w-64 shrink-0 border-r bg-card">
                <div className="flex h-11 items-center border-b bg-muted/40 px-3 text-xs font-semibold text-muted-foreground">
                  Task / Phase
                </div>

                <div>
                  {rows.map((row) =>
                    row.type === "phase" ? (
                      <button
                        key={row.key}
                        type="button"
                        onClick={() => toggleCollapse(row.key)}
                        style={{ height: `${GANTT_ROW_HEIGHT}px` }}
                        className="flex w-full items-center gap-2 border-b bg-muted/30 px-3 text-left text-xs font-semibold hover:bg-muted/50"
                      >
                        {row.collapsed ? (
                          <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <span
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: row.color }}
                        />
                        <span className="min-w-0 flex-1 truncate">{row.title}</span>
                        <Badge variant="secondary" className="h-4 px-1.5 text-[10px]">
                          {row.taskCount}
                        </Badge>
                      </button>
                    ) : (
                      <div
                        key={row.key}
                        style={{ height: `${GANTT_ROW_HEIGHT}px` }}
                        className="flex items-center justify-between gap-2 border-b px-3 hover:bg-muted/25"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-1.5">
                          {row.geometry.isMilestone && (
                            <Diamond
                              className="size-3 shrink-0 text-amber-500"
                              aria-label="Milestone"
                            />
                          )}
                          <Link
                            to={`/app/tasks/${row.task.id}`}
                            className="truncate text-xs font-medium hover:text-primary hover:underline"
                            title={row.task.title}
                          >
                            {row.task.title}
                          </Link>
                        </div>

                        {onUpdateTaskSchedule && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="size-6 shrink-0 text-muted-foreground hover:text-foreground"
                            aria-label={`Schedule "${row.task.title}"`}
                            title="Edit schedule & milestone"
                            onClick={() => openScheduleModal(row.task)}
                          >
                            <CalendarClock className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* Right Scrollable Timeline Grid */}
              <div
                className="relative shrink-0"
                style={{ width: `${range.totalWidthPx}px` }}
              >
                {/* Header Columns */}
                <div className="relative flex h-11 border-b bg-muted/40">
                  {range.columns.map((col) => (
                    <div
                      key={col.key}
                      style={{ width: `${col.widthPx}px` }}
                      className="flex shrink-0 items-center justify-center border-r px-1 text-[11px] font-medium text-muted-foreground truncate"
                    >
                      {col.label}
                    </div>
                  ))}
                </div>

                {/* Body Grid + Bars + SVG Dependency Overlay */}
                <div
                  className="relative"
                  style={{ height: `${rows.length * GANTT_ROW_HEIGHT}px` }}
                >
                  {/* Day Columns / Weekend Shading */}
                  <div className="pointer-events-none absolute inset-0 flex">
                    {range.dayTicks.map((tick) => (
                      <div
                        key={tick.dayMs}
                        style={{ width: `${range.pxPerDay}px` }}
                        className={cn(
                          "h-full shrink-0 border-r border-border/35",
                          tick.isWeekend && "bg-muted/25"
                        )}
                      />
                    ))}
                  </div>

                  {/* Today Marker Line */}
                  {range.todayOffsetPx !== null && (
                    <div
                      style={{ left: `${range.todayOffsetPx}px` }}
                      className="pointer-events-none absolute inset-y-0 z-10 w-0.5 bg-rose-500/80"
                      title="Today"
                    />
                  )}

                  {/* SVG Dependency Connector Arrows */}
                  {showDependencies && dependencies.length > 0 && (
                    <svg
                      className="pointer-events-none absolute inset-0 z-10"
                      width={range.totalWidthPx}
                      height={rows.length * GANTT_ROW_HEIGHT}
                      aria-label="Task dependency connectors"
                    >
                      <defs>
                        <marker
                          id="gantt-arrow-default"
                          viewBox="0 0 10 10"
                          refX="8"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 1 L 10 5 L 0 9 z" className="fill-primary/70" />
                        </marker>
                        <marker
                          id="gantt-arrow-blocked"
                          viewBox="0 0 10 10"
                          refX="8"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 1 L 10 5 L 0 9 z" className="fill-amber-500" />
                        </marker>
                      </defs>

                      {dependencies.map((dep) => {
                        const srcRow = taskRowIndexMap.get(dep.sourceTaskId)
                        const tgtRow = taskRowIndexMap.get(dep.targetTaskId)
                        const srcGeom = geometryMap.get(dep.sourceTaskId)
                        const tgtGeom = geometryMap.get(dep.targetTaskId)
                        if (
                          srcRow === undefined ||
                          tgtRow === undefined ||
                          !srcGeom ||
                          !tgtGeom ||
                          srcGeom.isUnscheduled ||
                          tgtGeom.isUnscheduled
                        ) {
                          return null
                        }

                        const srcY = srcRow * GANTT_ROW_HEIGHT + GANTT_ROW_HEIGHT / 2
                        const tgtY = tgtRow * GANTT_ROW_HEIGHT + GANTT_ROW_HEIGHT / 2
                        const d = computeDependencyArrowPath(
                          {
                            rightX: srcGeom.isMilestone
                              ? srcGeom.centerX + 8
                              : srcGeom.leftPx + srcGeom.widthPx,
                            y: srcY,
                          },
                          {
                            leftX: tgtGeom.isMilestone
                              ? tgtGeom.centerX - 8
                              : tgtGeom.leftPx,
                            y: tgtY,
                          }
                        )
                        const isBlockedType = dep.dependencyType === "BLOCKED_BY"
                        return (
                          <path
                            key={dep.dependencyId}
                            d={d}
                            fill="none"
                            strokeWidth={1.75}
                            strokeDasharray={isBlockedType ? "4 3" : undefined}
                            markerEnd={
                              isBlockedType
                                ? "url(#gantt-arrow-blocked)"
                                : "url(#gantt-arrow-default)"
                            }
                            className={
                              isBlockedType ? "stroke-amber-500/80" : "stroke-primary/65"
                            }
                          />
                        )
                      })}
                    </svg>
                  )}

                  {/* Row Bars */}
                  {rows.map((row) => {
                    if (row.type === "phase") {
                      const phaseGeom = row.phase
                        ? computePhaseBarGeometry(row.phase, range.startMs, range.pxPerDay)
                        : null
                      return (
                        <div
                          key={row.key}
                          style={{ height: `${GANTT_ROW_HEIGHT}px` }}
                          className="relative flex items-center border-b bg-muted/20"
                        >
                          {phaseGeom && (
                            <div
                              style={{
                                left: `${phaseGeom.leftPx}px`,
                                width: `${phaseGeom.widthPx}px`,
                                backgroundColor: `${row.color}26`,
                                borderColor: row.color,
                              }}
                              className="absolute h-5 rounded-sm border-x-2 border-t-2"
                              title={row.title}
                            />
                          )}
                        </div>
                      )
                    }

                    const { task } = row
                    const effGeom = getEffectiveGeometry(task, row.geometry)
                    const isBlocked = blockedTaskIds.has(task.id)
                    const interactive = Boolean(onUpdateTaskSchedule) && !isUpdatingSchedule

                    return (
                      <div
                        key={row.key}
                        style={{ height: `${GANTT_ROW_HEIGHT}px` }}
                        className="relative flex items-center border-b"
                      >
                        {effGeom.isMilestone ? (
                          <button
                            type="button"
                            data-testid={`gantt-milestone-${task.id}`}
                            style={{ left: `${effGeom.centerX - 10}px` }}
                            onPointerDown={
                              interactive
                                ? (e) => {
                                    e.preventDefault()
                                    setDragState({
                                      task,
                                      mode: "move",
                                      startClientX: e.clientX,
                                      deltaDays: 0,
                                      origGeometry: row.geometry,
                                    })
                                  }
                                : undefined
                            }
                            onClick={() => {
                              if (!dragState && interactive) {
                                openScheduleModal(task)
                              }
                            }}
                            title={`Milestone: ${task.title} (${formatUtcDateLabel(effGeom.endMs)})`}
                            aria-label={`Milestone: ${task.title}`}
                            className={cn(
                              "absolute z-20 flex size-5 rotate-45 items-center justify-center rounded-[2px] border-2 shadow-xs transition-transform",
                              task.taskStatus === "DONE"
                                ? "border-emerald-700 bg-emerald-500 text-white"
                                : "border-amber-600 bg-amber-400 text-amber-950",
                              interactive && "cursor-grab hover:scale-110 active:cursor-grabbing"
                            )}
                          />
                        ) : (
                          <div
                            data-testid={`gantt-bar-${task.id}`}
                            style={{
                              left: `${effGeom.leftPx}px`,
                              width: `${effGeom.widthPx}px`,
                            }}
                            onPointerDown={
                              interactive
                                ? (e) => {
                                    e.preventDefault()
                                    setDragState({
                                      task,
                                      mode: "move",
                                      startClientX: e.clientX,
                                      deltaDays: 0,
                                      origGeometry: row.geometry,
                                    })
                                  }
                                : undefined
                            }
                            title={`${task.title} (${formatUtcDateLabel(effGeom.startMs)} – ${formatUtcDateLabel(effGeom.endMs)})${
                              effGeom.inferredStart ? " • Start inferred from due date" : ""
                            }`}
                            className={cn(
                              "group/bar absolute z-20 flex h-7 select-none items-center rounded-md border px-2 text-[11px] font-medium shadow-xs",
                              getStatusBarColorClass(task.taskStatus, isBlocked),
                              interactive && "cursor-grab active:cursor-grabbing"
                            )}
                          >
                            {interactive && (
                              <div
                                role="slider"
                                aria-label={`Resize start date for ${task.title}`}
                                aria-valuenow={effGeom.startMs}
                                onPointerDown={(e) => {
                                  e.stopPropagation()
                                  e.preventDefault()
                                  setDragState({
                                    task,
                                    mode: "resize-start",
                                    startClientX: e.clientX,
                                    deltaDays: 0,
                                    origGeometry: row.geometry,
                                  })
                                }}
                                className="absolute inset-y-0 left-0 w-2 cursor-ew-resize rounded-l-md hover:bg-black/20"
                              />
                            )}

                            <span className="truncate px-1">{task.title}</span>

                            {interactive && (
                              <div
                                role="slider"
                                aria-label={`Resize due date for ${task.title}`}
                                aria-valuenow={effGeom.endMs}
                                onPointerDown={(e) => {
                                  e.stopPropagation()
                                  e.preventDefault()
                                  setDragState({
                                    task,
                                    mode: "resize-end",
                                    startClientX: e.clientX,
                                    deltaDays: 0,
                                    origGeometry: row.geometry,
                                  })
                                }}
                                className="absolute inset-y-0 right-0 w-2 cursor-ew-resize rounded-r-md hover:bg-black/20"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unscheduled Tasks Tray */}
      {unscheduledTasks.length > 0 && (
        <div className="rounded-lg border bg-card p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Unscheduled Tasks ({unscheduledTasks.length})
            </h4>
            <span className="text-[11px] text-muted-foreground">
              Add start or due dates to place these tasks on the Gantt chart.
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {unscheduledTasks.map((task) => (
              <div
                key={task.id}
                className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-1.5 text-xs"
              >
                <StatusBadge status={task.taskStatus} size="sm" />
                <Link
                  to={`/app/tasks/${task.id}`}
                  className="max-w-[200px] truncate font-medium hover:underline"
                >
                  {task.title}
                </Link>
                {onUpdateTaskSchedule && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-6 px-2 text-[11px]"
                    onClick={() => openScheduleModal(task)}
                  >
                    Schedule
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Accessible Schedule & Milestone Dialog */}
      <Dialog
        open={Boolean(editingTask)}
        onOpenChange={(open) => {
          if (!open) setEditingTask(null)
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Update Task Schedule</DialogTitle>
            <DialogDescription>
              Adjust start/due dates, phase assignment, or milestone flag for{" "}
              <span className="font-medium text-foreground">{editingTask?.title}</span>.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveScheduleDialog} className="space-y-4">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">Start date</label>
                {formStartDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() => setFormStartDate("")}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <DatePicker
                value={formStartDate}
                onChange={setFormStartDate}
                minDate={projectMinDate}
                maxDate={projectMaxDate}
                placeholder="Select start date"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium">Due date</label>
                {formDueDate && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-6 px-1.5 text-[11px]"
                    onClick={() => setFormDueDate("")}
                  >
                    Clear
                  </Button>
                )}
              </div>
              <DatePicker
                value={formDueDate}
                onChange={setFormDueDate}
                minDate={projectMinDate}
                maxDate={projectMaxDate}
                placeholder="Select due date"
              />
            </div>

            {phases.length > 0 && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium">Phase / Sprint</label>
                <Select
                  value={formPhaseId}
                  onValueChange={(val) => val && setFormPhaseId(val)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="No phase assigned">
                      {formPhaseId === NO_PHASE_VALUE
                        ? "No phase assigned"
                        : phases.find((p) => p.id === formPhaseId)?.name ?? "Select phase"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NO_PHASE_VALUE}>No phase assigned</SelectItem>
                    {phases.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm cursor-pointer">
              <Checkbox
                checked={formMilestone}
                onCheckedChange={(checked) => setFormMilestone(Boolean(checked))}
                aria-label="Mark as milestone"
              />
              <span className="flex items-center gap-1.5 text-xs font-medium">
                <Diamond className="size-3.5 text-amber-500" />
                Mark as zero-duration milestone
              </span>
            </label>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isUpdatingSchedule}>
                {isUpdatingSchedule ? "Saving..." : "Save Schedule"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
