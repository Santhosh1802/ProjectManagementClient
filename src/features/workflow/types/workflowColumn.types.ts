import type { TaskStatus } from "@/features/tasks/types/task.types"

export type WorkflowTemplateType =
  | "STANDARD"
  | "SOFTWARE_DEV"
  | "PRODUCT_DISCOVERY"
  | "LEAN_KANBAN"

export interface WorkflowColumn {
  id: string
  projectId: string
  name: string
  description: string | null
  statusCategory: TaskStatus
  color: string
  wipLimit: number | null
  enforceWipLimit: boolean
  archived: boolean
  systemDefault: boolean
  sortOrder: number
  taskCount: number
  atWipLimit: boolean
  wipExceeded: boolean
  createdById: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateWorkflowColumnRequest {
  name: string
  description?: string | null
  statusCategory: TaskStatus
  color?: string
  wipLimit?: number | null
  enforceWipLimit?: boolean
}

export interface UpdateWorkflowColumnRequest {
  name?: string
  description?: string | null
  clearDescription?: boolean
  statusCategory?: TaskStatus
  color?: string
  wipLimit?: number | null
  clearWipLimit?: boolean
  enforceWipLimit?: boolean
  archived?: boolean
  fallbackColumnId?: string | null
  sortOrder?: number
}

export interface ApplyWorkflowTemplateRequest {
  template: WorkflowTemplateType
}
