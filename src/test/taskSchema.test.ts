import { describe, it, expect } from "vitest"
import {
  createSubtaskSchema,
  createTaskSchema,
  editTaskSchema,
} from "../features/tasks/schemas/task.schema"

describe("Task Zod Schemas", () => {
  describe("createTaskSchema", () => {
    it("validates valid task creation inputs", () => {
      const validData = {
        title: "Build landing page",
        description: "Set up hero section with responsive components",
        taskStatus: "TODO" as const,
        taskPriority: "HIGH" as const,
        projectId: "proj-123",
        assignedToId: "user-456",
        dueDate: "2026-11-01T12:00",
      }

      const result = createTaskSchema.safeParse(validData)
      expect(result.success).toBe(true)
    })

    it("rejects empty title", () => {
      const invalidData = {
        title: "   ",
        description: "Valid description for testing",
        taskStatus: "TODO" as const,
        taskPriority: "MEDIUM" as const,
        projectId: "proj-123",
        assignedToId: "user-456",
      }

      const result = createTaskSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain("Task title is required")
      }
    })

    it("rejects invalid status", () => {
      const invalidData = {
        title: "Valid Title",
        description: "Valid description for testing",
        taskStatus: "INVALID_STATUS" as any,
        taskPriority: "LOW" as const,
        projectId: "proj-123",
        assignedToId: "user-456",
      }

      const result = createTaskSchema.safeParse(invalidData)
      expect(result.success).toBe(false)
    })
  })

  describe("editTaskSchema", () => {
    it("validates required fields for edit", () => {
      const validEdit = {
        title: "Updated Task Title",
        description: "New updated details for the task",
        taskStatus: "IN_PROGRESS" as const,
        taskPriority: "URGENT" as const,
        projectId: "proj-1",
        assignedToId: "user-2",
        assigneeIds: ["user-3", "user-4"],
        dueDate: "2026-11-15 14:30",
      }

      const result = editTaskSchema.safeParse(validEdit)
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.assigneeIds).toEqual(["user-3", "user-4"])
      }
    })

    it("fails when assignee is missing", () => {
      const invalidEdit = {
        title: "Updated Task Title",
        taskStatus: "IN_PROGRESS" as const,
        taskPriority: "URGENT" as const,
        projectId: "proj-1",
        assignedToId: "",
      }

      const result = editTaskSchema.safeParse(invalidEdit)
      expect(result.success).toBe(false)
    })
  })

  describe("createSubtaskSchema", () => {
    it("accepts a trimmed subtask title and optional assignee", () => {
      const result = createSubtaskSchema.safeParse({
        title: "  Write integration tests  ",
        assignedToId: "user-2",
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data.title).toBe("Write integration tests")
      }
    })

    it("rejects blank subtask title", () => {
      const result = createSubtaskSchema.safeParse({ title: "   " })
      expect(result.success).toBe(false)
    })
  })

  describe("schedule date ordering, milestone & phaseId", () => {
    it("accepts valid startDate <= dueDate, milestone, and phaseId", () => {
      const result = createTaskSchema.safeParse({
        title: "Design Sprint Kickoff",
        description: "Kick off sprint planning and review scope",
        taskStatus: "TODO" as const,
        taskPriority: "HIGH" as const,
        projectId: "proj-1",
        assignedToId: "user-1",
        phaseId: "phase-1",
        milestone: true,
        startDate: "2026-11-01",
        dueDate: "2026-11-05 17:00",
      })
      expect(result.success).toBe(true)
    })

    it("rejects startDate after dueDate", () => {
      const result = editTaskSchema.safeParse({
        title: "Out of order schedule",
        description: "Validate chronological date bounds",
        taskStatus: "IN_PROGRESS" as const,
        taskPriority: "MEDIUM" as const,
        projectId: "proj-1",
        assignedToId: "user-1",
        startDate: "2026-11-10",
        dueDate: "2026-11-05 12:00",
      })
      expect(result.success).toBe(false)
      if (!result.success) {
        expect(result.error.issues[0].message).toContain(
          "Start date must be on or before due date"
        )
      }
    })
  })
})
