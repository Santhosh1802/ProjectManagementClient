import { describe, expect, it } from "vitest"
import {
  computeDependencyArrowPath,
  computePhaseBarGeometry,
  computeTaskBarGeometry,
  computeTimelineRange,
  getColumnWidthPx,
  MS_PER_DAY,
  shiftIsoByDays,
  startOfUtcDayMs,
} from "./ganttUtils"
import type { Task } from "@/features/tasks/types/task.types"
import type { ProjectPhase } from "@/features/projects/types/phase.types"

const makeTask = (overrides: Partial<Task> = {}): Task => ({
  id: "t-1",
  title: "Build Gantt View",
  description: "Render bars",
  taskStatus: "IN_PROGRESS",
  taskPriority: "HIGH",
  startDate: "2026-11-02T00:00:00Z",
  dueDate: "2026-11-05T00:00:00Z",
  milestone: false,
  project: {
    id: "p-1",
    name: "Core",
    description: null,
    projectStatus: "ACTIVE",
    startDate: "2026-11-01T00:00:00Z",
    dueDate: "2026-11-30T00:00:00Z",
    owner: { id: "u-1", firstName: "Alice", lastName: "A", email: "a@test.com" },
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
  },
  assignedTo: {
    id: "u-1",
    firstName: "Alice",
    lastName: "A",
    email: "a@test.com",
    userRole: "USER",
    isActive: true,
    emailVerified: true,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    lastLoginAt: null,
  },
  createdBy: {
    id: "u-1",
    firstName: "Alice",
    lastName: "A",
    email: "a@test.com",
    userRole: "USER",
    isActive: true,
    emailVerified: true,
    createdAt: "2026-10-01T00:00:00Z",
    updatedAt: "2026-10-01T00:00:00Z",
    lastLoginAt: null,
  },
  createdAt: "2026-10-01T00:00:00Z",
  updatedAt: "2026-10-01T00:00:00Z",
  ...overrides,
})

describe("ganttUtils", () => {
  it("computes zoom column widths and timeline range covering tasks and phases", () => {
    expect(getColumnWidthPx("day")).toBe(44)
    expect(getColumnWidthPx("week")).toBe(22)
    expect(getColumnWidthPx("month")).toBe(8)

    const phase: ProjectPhase = {
      id: "ph-1",
      projectId: "p-1",
      name: "Sprint 1",
      description: null,
      status: "ACTIVE",
      color: "#6366f1",
      startDate: "2026-11-01T00:00:00Z",
      endDate: "2026-11-15T00:00:00Z",
      sortOrder: 0,
      createdById: "u-1",
      taskCount: 1,
      completedTaskCount: 0,
      createdAt: "2026-10-25T00:00:00Z",
      updatedAt: "2026-10-25T00:00:00Z",
    }

    const range = computeTimelineRange(
      [makeTask()],
      [phase],
      "2026-11-01T00:00:00Z",
      "2026-11-30T00:00:00Z",
      "day"
    )

    expect(range.totalDays).toBeGreaterThanOrEqual(30)
    expect(range.pxPerDay).toBe(44)
    expect(range.startMs).toBeLessThanOrEqual(startOfUtcDayMs("2026-11-01T00:00:00Z"))
    expect(range.endMs).toBeGreaterThanOrEqual(startOfUtcDayMs("2026-11-30T00:00:00Z"))
    expect(range.columns.length).toBe(range.totalDays)
  })

  it("computes bar geometry with explicit startDate, inferred startDate, milestones, and unscheduled tasks", () => {
    const rangeStart = startOfUtcDayMs("2026-11-01T00:00:00Z")
    const pxPerDay = 20

    // Explicit 4-day inclusive span (Nov 2 -> Nov 5)
    const explicit = computeTaskBarGeometry(makeTask(), rangeStart, pxPerDay)
    expect(explicit.isUnscheduled).toBe(false)
    expect(explicit.inferredStart).toBe(false)
    expect(explicit.leftPx).toBe(1 * pxPerDay)
    expect(explicit.widthPx).toBe(4 * pxPerDay)

    // Missing startDate -> inferred 3-day bar ending on Nov 5 (Nov 3 -> Nov 5)
    const inferred = computeTaskBarGeometry(
      makeTask({ startDate: null, dueDate: "2026-11-05T00:00:00Z" }),
      rangeStart,
      pxPerDay
    )
    expect(inferred.inferredStart).toBe(true)
    expect(inferred.leftPx).toBe(2 * pxPerDay)
    expect(inferred.widthPx).toBe(3 * pxPerDay)

    // Milestone diamond centered in due date day column
    const milestone = computeTaskBarGeometry(
      makeTask({ milestone: true, dueDate: "2026-11-05T00:00:00Z" }),
      rangeStart,
      pxPerDay
    )
    expect(milestone.isMilestone).toBe(true)
    expect(milestone.centerX).toBe(4 * pxPerDay + pxPerDay / 2)

    // Unscheduled task
    const unscheduled = computeTaskBarGeometry(
      makeTask({ startDate: null, dueDate: null }),
      rangeStart,
      pxPerDay
    )
    expect(unscheduled.isUnscheduled).toBe(true)
  })

  it("computes phase bracket geometry, orthogonal dependency paths, and UTC day shifts", () => {
    const rangeStart = startOfUtcDayMs("2026-11-01T00:00:00Z")
    const phaseGeom = computePhaseBarGeometry(
      { id: "ph-1", startDate: "2026-11-02T00:00:00Z", endDate: "2026-11-06T00:00:00Z" },
      rangeStart,
      10
    )
    expect(phaseGeom).toEqual({ phaseId: "ph-1", leftPx: 10, widthPx: 50 })

    const directPath = computeDependencyArrowPath(
      { rightX: 100, y: 22 },
      { leftX: 160, y: 66 }
    )
    expect(directPath).toBe("M 100 22 H 130 V 66 H 160")

    const backtrackPath = computeDependencyArrowPath(
      { rightX: 160, y: 22 },
      { leftX: 120, y: 66 }
    )
    expect(backtrackPath).toContain("M 160 22 H 172")
    expect(backtrackPath).toContain("H 108 V 66 H 120")

    const shifted = shiftIsoByDays("2026-11-05T00:00:00Z", 3)
    expect(shifted).toBe(new Date(startOfUtcDayMs("2026-11-05T00:00:00Z") + 3 * MS_PER_DAY).toISOString())
  })
})
