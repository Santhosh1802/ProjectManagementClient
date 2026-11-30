import type { ProjectPhase } from "@/features/projects/types/phase.types"
import type { Task } from "@/features/tasks/types/task.types"

export type GanttZoomLevel = "day" | "week" | "month"

export const MS_PER_DAY = 86_400_000
export const GANTT_ROW_HEIGHT = 44

export function getColumnWidthPx(zoom: GanttZoomLevel): number {
  switch (zoom) {
    case "day":
      return 44
    case "week":
      return 22
    case "month":
      return 8
  }
}

export function startOfUtcDayMs(dateLike: string | number | Date): number {
  const d = dateLike instanceof Date ? dateLike : new Date(dateLike)
  if (Number.isNaN(d.getTime())) {
    const now = new Date()
    return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  }
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

function tryParseUtcDayMs(value?: string | null): number | null {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
}

export interface TimelineColumnHeader {
  key: string
  label: string
  leftPx: number
  widthPx: number
}

export interface TimelineDayTick {
  dayMs: number
  label: string
  isWeekend: boolean
  isToday: boolean
}

export interface TimelineRange {
  startMs: number
  endMs: number
  totalDays: number
  pxPerDay: number
  totalWidthPx: number
  todayOffsetPx: number | null
  dayTicks: TimelineDayTick[]
  columns: TimelineColumnHeader[]
}

/**
 * Computes timeline axis bounds, day ticks, and zoom-level column headers across
 * tasks, project phases, and project dates.
 */
export function computeTimelineRange(
  tasks: Task[],
  phases: ProjectPhase[] = [],
  projectStartDate?: string | null,
  projectDueDate?: string | null,
  zoom: GanttZoomLevel = "week"
): TimelineRange {
  const pxPerDay = getColumnWidthPx(zoom)
  const samples: number[] = []

  const pushSample = (val?: string | null) => {
    const ms = tryParseUtcDayMs(val)
    if (ms !== null) samples.push(ms)
  }

  pushSample(projectStartDate)
  pushSample(projectDueDate)
  for (const phase of phases) {
    pushSample(phase.startDate)
    pushSample(phase.endDate)
  }
  for (const task of tasks) {
    pushSample(task.startDate)
    pushSample(task.dueDate)
  }

  const todayMs = startOfUtcDayMs(new Date())
  const padBeforeDays = zoom === "day" ? 3 : zoom === "week" ? 5 : 7
  const padAfterDays = zoom === "day" ? 5 : zoom === "week" ? 7 : 14
  const minSpanDays = zoom === "day" ? 14 : zoom === "week" ? 28 : 60

  let minMs = samples.length > 0 ? Math.min(...samples) : todayMs - 7 * MS_PER_DAY
  let maxMs = samples.length > 0 ? Math.max(...samples) : todayMs + 21 * MS_PER_DAY

  // Keep today nearby if range sits close to current window
  minMs = minMs - padBeforeDays * MS_PER_DAY
  maxMs = maxMs + padAfterDays * MS_PER_DAY

  let totalDays = Math.max(1, Math.round((maxMs - minMs) / MS_PER_DAY) + 1)
  if (totalDays < minSpanDays) {
    maxMs += (minSpanDays - totalDays) * MS_PER_DAY
    totalDays = minSpanDays
  }

  const totalWidthPx = totalDays * pxPerDay
  const todayOffsetPx =
    todayMs >= minMs && todayMs <= maxMs
      ? ((todayMs - minMs) / MS_PER_DAY) * pxPerDay + pxPerDay / 2
      : null

  const dayTicks: TimelineDayTick[] = []
  const shortMonthDayFmt = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
  const dayNumFmt = new Intl.DateTimeFormat("en-US", {
    day: "numeric",
    timeZone: "UTC",
  })
  const monthYearFmt = new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })

  for (let i = 0; i < totalDays; i++) {
    const dayMs = minMs + i * MS_PER_DAY
    const d = new Date(dayMs)
    const dow = d.getUTCDay()
    dayTicks.push({
      dayMs,
      label: dayNumFmt.format(d),
      isWeekend: dow === 0 || dow === 6,
      isToday: dayMs === todayMs,
    })
  }

  const columns: TimelineColumnHeader[] = []
  if (zoom === "day") {
    for (let i = 0; i < totalDays; i++) {
      const dayMs = minMs + i * MS_PER_DAY
      const d = new Date(dayMs)
      columns.push({
        key: `d-${dayMs}`,
        label: shortMonthDayFmt.format(d),
        leftPx: i * pxPerDay,
        widthPx: pxPerDay,
      })
    }
  } else if (zoom === "week") {
    let idx = 0
    while (idx < totalDays) {
      const startDayMs = minMs + idx * MS_PER_DAY
      const span = Math.min(7, totalDays - idx)
      const label = shortMonthDayFmt.format(new Date(startDayMs))
      columns.push({
        key: `w-${startDayMs}`,
        label,
        leftPx: idx * pxPerDay,
        widthPx: span * pxPerDay,
      })
      idx += span
    }
  } else {
    let idx = 0
    while (idx < totalDays) {
      const currentD = new Date(minMs + idx * MS_PER_DAY)
      const y = currentD.getUTCFullYear()
      const m = currentD.getUTCMonth()
      let span = 0
      while (idx + span < totalDays) {
        const probe = new Date(minMs + (idx + span) * MS_PER_DAY)
        if (probe.getUTCFullYear() !== y || probe.getUTCMonth() !== m) break
        span += 1
      }
      columns.push({
        key: `m-${y}-${m}`,
        label: monthYearFmt.format(currentD),
        leftPx: idx * pxPerDay,
        widthPx: span * pxPerDay,
      })
      idx += span
    }
  }

  return {
    startMs: minMs,
    endMs: maxMs,
    totalDays,
    pxPerDay,
    totalWidthPx,
    todayOffsetPx,
    dayTicks,
    columns,
  }
}

export interface TaskBarGeometry {
  taskId: string
  leftPx: number
  widthPx: number
  centerX: number
  startMs: number
  endMs: number
  inferredStart: boolean
  isMilestone: boolean
  isUnscheduled: boolean
}

/**
 * Computes bar or milestone geometry along the Gantt timeline axis.
 * Falls back to a 3-day bar ending on dueDate when only dueDate is set.
 */
export function computeTaskBarGeometry(
  task: Pick<Task, "id" | "startDate" | "dueDate" | "milestone">,
  rangeStartMs: number,
  pxPerDay: number
): TaskBarGeometry {
  const startMs = tryParseUtcDayMs(task.startDate)
  const dueMs = tryParseUtcDayMs(task.dueDate)
  const isMilestone = Boolean(task.milestone)

  if (startMs === null && dueMs === null) {
    return {
      taskId: task.id,
      leftPx: 0,
      widthPx: 0,
      centerX: 0,
      startMs: rangeStartMs,
      endMs: rangeStartMs,
      inferredStart: false,
      isMilestone,
      isUnscheduled: true,
    }
  }

  if (isMilestone) {
    const anchorMs = dueMs ?? startMs!
    const centerX = ((anchorMs - rangeStartMs) / MS_PER_DAY) * pxPerDay + pxPerDay / 2
    return {
      taskId: task.id,
      leftPx: centerX - 10,
      widthPx: 20,
      centerX,
      startMs: anchorMs,
      endMs: anchorMs,
      inferredStart: false,
      isMilestone: true,
      isUnscheduled: false,
    }
  }

  let effStart: number
  let effEnd: number
  let inferredStart = false

  if (startMs !== null && dueMs !== null) {
    effStart = Math.min(startMs, dueMs)
    effEnd = Math.max(startMs, dueMs)
  } else if (dueMs !== null) {
    effStart = dueMs - 2 * MS_PER_DAY
    effEnd = dueMs
    inferredStart = true
  } else {
    effStart = startMs!
    effEnd = startMs! + 2 * MS_PER_DAY
  }

  const spanDays = Math.max(1, Math.round((effEnd - effStart) / MS_PER_DAY) + 1)
  const leftPx = ((effStart - rangeStartMs) / MS_PER_DAY) * pxPerDay
  const widthPx = Math.max(20, spanDays * pxPerDay)

  return {
    taskId: task.id,
    leftPx,
    widthPx,
    centerX: leftPx + widthPx / 2,
    startMs: effStart,
    endMs: effEnd,
    inferredStart,
    isMilestone: false,
    isUnscheduled: false,
  }
}

export interface PhaseBarGeometry {
  phaseId: string
  leftPx: number
  widthPx: number
}

export function computePhaseBarGeometry(
  phase: Pick<ProjectPhase, "id" | "startDate" | "endDate">,
  rangeStartMs: number,
  pxPerDay: number
): PhaseBarGeometry | null {
  const startMs = tryParseUtcDayMs(phase.startDate)
  const endMs = tryParseUtcDayMs(phase.endDate)
  if (startMs === null && endMs === null) return null

  const effStart = startMs !== null && endMs !== null ? Math.min(startMs, endMs) : (startMs ?? endMs!)
  const effEnd = startMs !== null && endMs !== null ? Math.max(startMs, endMs) : (endMs ?? startMs!)
  const spanDays = Math.max(1, Math.round((effEnd - effStart) / MS_PER_DAY) + 1)

  return {
    phaseId: phase.id,
    leftPx: ((effStart - rangeStartMs) / MS_PER_DAY) * pxPerDay,
    widthPx: Math.max(16, spanDays * pxPerDay),
  }
}

/**
 * Generates an orthogonal SVG connector path from a source task end edge
 * to a dependent target task start edge.
 */
export function computeDependencyArrowPath(
  source: { rightX: number; y: number },
  target: { leftX: number; y: number }
): string {
  const x1 = source.rightX
  const y1 = source.y
  const x2 = target.leftX
  const y2 = target.y

  if (x2 >= x1 + 14) {
    const midX = x1 + (x2 - x1) / 2
    return `M ${x1} ${y1} H ${midX} V ${y2} H ${x2}`
  }

  const detourRight = x1 + 12
  const detourLeft = x2 - 12
  const midY = y1 === y2 ? y1 - 16 : (y1 + y2) / 2
  return `M ${x1} ${y1} H ${detourRight} V ${midY} H ${detourLeft} V ${y2} H ${x2}`
}

/**
 * Shifts an ISO timestamp (or UTC midnight base) by whole days and returns an ISO string.
 */
export function shiftIsoByDays(
  iso: string | null | undefined,
  deltaDays: number
): string {
  const baseMs = tryParseUtcDayMs(iso) ?? startOfUtcDayMs(new Date())
  return new Date(baseMs + deltaDays * MS_PER_DAY).toISOString()
}
