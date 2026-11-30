import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import TaskGanttChart from "./TaskGanttChart"
import type { ProjectPhase } from "@/features/projects/types/phase.types"
import type { ProjectDependencyEdge, Task } from "@/features/tasks/types/task.types"

const mockPhases: ProjectPhase[] = [
  {
    id: "ph-1",
    projectId: "proj-1",
    name: "Sprint 1 — Core",
    description: null,
    status: "ACTIVE",
    color: "#6366f1",
    startDate: "2026-11-01T00:00:00Z",
    endDate: "2026-11-14T00:00:00Z",
    sortOrder: 0,
    createdById: "u-1",
    taskCount: 2,
    completedTaskCount: 0,
    createdAt: "2026-10-25T00:00:00Z",
    updatedAt: "2026-10-25T00:00:00Z",
  },
]

const baseProject = {
  id: "proj-1",
  name: "Enterprise App",
  description: null,
  projectStatus: "ACTIVE",
  startDate: "2026-11-01T00:00:00Z",
  dueDate: "2026-11-30T00:00:00Z",
  owner: { id: "u-1", firstName: "Alice", lastName: "Owner", email: "alice@example.com" },
  createdAt: "2026-10-20T00:00:00Z",
  updatedAt: "2026-10-20T00:00:00Z",
}

const baseUser = {
  id: "u-1",
  firstName: "Alice",
  lastName: "Owner",
  email: "alice@example.com",
  userRole: "USER",
  isActive: true,
  emailVerified: true,
  createdAt: "2026-10-20T00:00:00Z",
  updatedAt: "2026-10-20T00:00:00Z",
  lastLoginAt: null,
}

const mockTasks: Task[] = [
  {
    id: "t-1",
    title: "API Schema Design",
    description: "Define entities",
    taskStatus: "IN_PROGRESS",
    taskPriority: "HIGH",
    startDate: "2026-11-02T00:00:00Z",
    dueDate: "2026-11-06T00:00:00Z",
    milestone: false,
    phaseId: "ph-1",
    phaseName: "Sprint 1 — Core",
    phaseColor: "#6366f1",
    project: baseProject,
    assignedTo: baseUser,
    createdBy: baseUser,
    createdAt: "2026-10-20T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
  },
  {
    id: "t-2",
    title: "Alpha Release Signoff",
    description: "Milestone checkpoint",
    taskStatus: "TODO",
    taskPriority: "URGENT",
    startDate: "2026-11-10T00:00:00Z",
    dueDate: "2026-11-10T00:00:00Z",
    milestone: true,
    phaseId: "ph-1",
    phaseName: "Sprint 1 — Core",
    phaseColor: "#6366f1",
    project: baseProject,
    assignedTo: baseUser,
    createdBy: baseUser,
    createdAt: "2026-10-20T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
  },
  {
    id: "t-3",
    title: "Future Exploration Spike",
    description: "No schedule yet",
    taskStatus: "TODO",
    taskPriority: "LOW",
    startDate: null,
    dueDate: null,
    milestone: false,
    phaseId: null,
    project: baseProject,
    assignedTo: baseUser,
    createdBy: baseUser,
    createdAt: "2026-10-20T00:00:00Z",
    updatedAt: "2026-10-20T00:00:00Z",
  },
]

const mockDeps: ProjectDependencyEdge[] = [
  {
    dependencyId: "dep-1",
    sourceTaskId: "t-1",
    sourceTaskTitle: "API Schema Design",
    targetTaskId: "t-2",
    targetTaskTitle: "Alpha Release Signoff",
    dependencyType: "FINISH_TO_START",
    createdAt: "2026-10-25T00:00:00Z",
  },
]

describe("TaskGanttChart", () => {
  it("renders phase swimlanes, task bars, milestone diamond, dependency SVG, and unscheduled tray", () => {
    render(
      <MemoryRouter>
        <TaskGanttChart
          tasks={mockTasks}
          dependencies={mockDeps}
          phases={mockPhases}
          projectStartDate={baseProject.startDate}
          projectDueDate={baseProject.dueDate}
        />
      </MemoryRouter>
    )

    expect(screen.getByText("Sprint 1 — Core")).toBeInTheDocument()
    expect(screen.getByTestId("gantt-bar-t-1")).toBeInTheDocument()
    expect(screen.getByTestId("gantt-milestone-t-2")).toBeInTheDocument()
    expect(screen.getByLabelText("Task dependency connectors")).toBeInTheDocument()
    expect(screen.getByText(/Unscheduled Tasks \(1\)/i)).toBeInTheDocument()
    expect(screen.getByText("Future Exploration Spike")).toBeInTheDocument()

    // Collapse phase swimlane hides child tasks from the Gantt canvas
    fireEvent.click(screen.getByText("Sprint 1 — Core"))
    expect(screen.queryByTestId("gantt-bar-t-1")).not.toBeInTheDocument()
    fireEvent.click(screen.getByText("Sprint 1 — Core"))
    expect(screen.getByTestId("gantt-bar-t-1")).toBeInTheDocument()

    // Toggle zoom levels cleanly
    fireEvent.click(screen.getByRole("button", { name: /^day$/i }))
    fireEvent.click(screen.getByRole("button", { name: /^month$/i }))
    expect(screen.getByTestId("gantt-bar-t-1")).toBeInTheDocument()
  })

  it("supports pointer drag on bar and schedule dialog submission via onUpdateTaskSchedule", async () => {
    const onUpdateTaskSchedule = vi.fn().mockResolvedValue(undefined)

    render(
      <MemoryRouter>
        <TaskGanttChart
          tasks={mockTasks}
          dependencies={mockDeps}
          phases={mockPhases}
          projectStartDate={baseProject.startDate}
          projectDueDate={baseProject.dueDate}
          onUpdateTaskSchedule={onUpdateTaskSchedule}
        />
      </MemoryRouter>
    )

    // Switch to Day zoom (44px/day) and drag t-1 bar by +88px (+2 days)
    fireEvent.click(screen.getByRole("button", { name: /^day$/i }))
    const bar = screen.getByTestId("gantt-bar-t-1")
    fireEvent.pointerDown(bar, { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 188 })
    fireEvent.pointerUp(window)

    await waitFor(() => {
      expect(onUpdateTaskSchedule).toHaveBeenCalledWith(
        mockTasks[0],
        expect.objectContaining({
          startDate: "2026-11-04T00:00:00.000Z",
          dueDate: "2026-11-08T00:00:00.000Z",
        })
      )
    })

    // Open schedule modal on t-1, toggle Milestone, and submit
    onUpdateTaskSchedule.mockClear()
    fireEvent.click(screen.getByLabelText('Schedule "API Schema Design"'))
    fireEvent.click(screen.getByLabelText("Mark as milestone"))
    fireEvent.click(screen.getByRole("button", { name: /save schedule/i }))

    await waitFor(() => {
      expect(onUpdateTaskSchedule).toHaveBeenCalledWith(
        mockTasks[0],
        expect.objectContaining({
          milestone: true,
        })
      )
    })
  })
})
