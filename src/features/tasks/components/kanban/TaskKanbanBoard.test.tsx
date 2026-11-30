import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import TaskKanbanBoard from "./TaskKanbanBoard"
import type { Task } from "../../types/task.types"
import type { WorkflowColumn } from "@/features/workflow/types/workflowColumn.types"

const baseTask: Task = {
  id: "task-1",
  title: "Implement OAuth2 SSO",
  description: "OIDC login flow",
  taskStatus: "IN_PROGRESS",
  taskPriority: "HIGH",
  dueDate: "2026-12-20T00:00:00Z",
  workflowColumnId: "col-dev",
  workflowColumnName: "In Progress",
  workflowColumnColor: "#3b82f6",
  project: {
    id: "proj-1",
    name: "Enterprise Auth",
    description: null,
    projectStatus: "ACTIVE",
    startDate: "2026-01-01T00:00:00Z",
    dueDate: "2026-12-31T00:00:00Z",
    owner: {
      id: "u-1",
      firstName: "Alice",
      lastName: "Lead",
      email: "alice@example.com",
    },
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  },
  assignedTo: {
    id: "u-1",
    firstName: "Alice",
    lastName: "Lead",
    email: "alice@example.com",
    userRole: "ADMIN",
    isActive: true,
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    lastLoginAt: null,
  },
  createdBy: {
    id: "u-1",
    firstName: "Alice",
    lastName: "Lead",
    email: "alice@example.com",
    userRole: "ADMIN",
    isActive: true,
    emailVerified: true,
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    lastLoginAt: null,
  },
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
}

const mockColumns: WorkflowColumn[] = [
  {
    id: "col-todo",
    projectId: "proj-1",
    name: "Backlog",
    description: "Queued items",
    statusCategory: "TODO",
    color: "#64748b",
    wipLimit: null,
    enforceWipLimit: false,
    archived: false,
    systemDefault: true,
    sortOrder: 0,
    taskCount: 0,
    atWipLimit: false,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "col-dev",
    projectId: "proj-1",
    name: "In Development",
    description: "Active coding",
    statusCategory: "IN_PROGRESS",
    color: "#3b82f6",
    wipLimit: 1,
    enforceWipLimit: false,
    archived: false,
    systemDefault: true,
    sortOrder: 1,
    taskCount: 2,
    atWipLimit: true,
    wipExceeded: true,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "col-review",
    projectId: "proj-1",
    name: "Code Review",
    description: "PR review stage",
    statusCategory: "IN_PROGRESS",
    color: "#8b5cf6",
    wipLimit: 1,
    enforceWipLimit: true,
    archived: false,
    systemDefault: false,
    sortOrder: 2,
    taskCount: 1,
    atWipLimit: true,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
  {
    id: "col-done",
    projectId: "proj-1",
    name: "Released",
    description: "Completed items",
    statusCategory: "DONE",
    color: "#10b981",
    wipLimit: null,
    enforceWipLimit: false,
    archived: false,
    systemDefault: true,
    sortOrder: 3,
    taskCount: 0,
    atWipLimit: false,
    wipExceeded: false,
    createdById: null,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
  },
]

describe("TaskKanbanBoard — Custom Columns & WIP Limits", () => {
  it("renders custom columns, detects WIP limit exceeded, and blocks drops into strictly full columns", () => {
    const onStatusChange = vi.fn()
    const onConfigureBoard = vi.fn()

    const tasks: Task[] = [
      baseTask,
      {
        ...baseTask,
        id: "task-2",
        title: "Add Rate Limiter",
        workflowColumnId: "col-dev",
      },
      {
        ...baseTask,
        id: "task-3",
        title: "Verify JWT Rotation",
        workflowColumnId: "col-review",
      },
    ]

    render(
      <TaskKanbanBoard
        tasks={tasks}
        columns={mockColumns}
        canConfigureBoard={true}
        onConfigureBoard={onConfigureBoard}
        onStatusChange={onStatusChange}
      />
    )

    expect(screen.getByText("Backlog")).toBeInTheDocument()
    expect(screen.getByText("In Development")).toBeInTheDocument()
    expect(screen.getByText("Code Review")).toBeInTheDocument()
    expect(screen.getByText("Released")).toBeInTheDocument()

    // Soft WIP exceeded indicator (2/1 in In Development)
    expect(screen.getByText("WIP limit exceeded (2/1)")).toBeInTheDocument()
    expect(screen.getByText("1 column over WIP limit")).toBeInTheDocument()

    // Strict WIP capacity indicator (1/1 in Code Review)
    expect(screen.getByText("At strict WIP capacity (1/1)")).toBeInTheDocument()

    // Configure Workflow button triggers callback
    fireEvent.click(screen.getByRole("button", { name: /Configure Workflow/i }))
    expect(onConfigureBoard).toHaveBeenCalledTimes(1)

    // Attempt drop into strictly full Code Review column -> blocked!
    const reviewColEl = screen.getByText("Code Review").closest("div[class*='rounded-2xl']")!
    fireEvent.drop(reviewColEl, {
      dataTransfer: {
        getData: () => "task-1",
      },
    })
    expect(onStatusChange).not.toHaveBeenCalled()

    // Drop into Released column -> allowed and passes custom column!
    const releasedColEl = screen.getByText("Released").closest("div[class*='rounded-2xl']")!
    fireEvent.drop(releasedColEl, {
      dataTransfer: {
        getData: () => "task-1",
      },
    })
    expect(onStatusChange).toHaveBeenCalledWith(
      "task-1",
      "DONE",
      expect.objectContaining({ id: "col-done", name: "Released" })
    )
  })
})
