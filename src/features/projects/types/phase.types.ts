export type PhaseStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED"

export interface ProjectPhase {
  id: string
  projectId: string
  name: string
  description: string | null
  status: PhaseStatus
  color: string
  startDate: string | null
  endDate: string | null
  sortOrder: number
  createdById: string
  taskCount: number
  completedTaskCount: number
  createdAt: string
  updatedAt: string
}

export interface CreatePhaseRequest {
  name: string
  description?: string | null
  status?: PhaseStatus
  color?: string
  startDate?: string | null
  endDate?: string | null
}

export interface UpdatePhaseRequest {
  name?: string
  description?: string
  status?: PhaseStatus
  color?: string
  startDate?: string | null
  clearStartDate?: boolean
  endDate?: string | null
  clearEndDate?: boolean
  sortOrder?: number
}
