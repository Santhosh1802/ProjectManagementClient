export const projectKeys = {
  all: ["projects"] as const,
  lists: () => [...projectKeys.all, "list"] as const,
  list: (params?: unknown) => [...projectKeys.lists(), params] as const,
  details: () => [...projectKeys.all, "detail"] as const,
  detail: (id: string | number) => [...projectKeys.details(), id] as const,
  members: (projectId: string | number) => [...projectKeys.detail(projectId), "members"] as const,
  phases: (projectId: string | number) => [...projectKeys.detail(projectId), "phases"] as const,
  workflowColumns: (projectId: string | number, includeArchived = false) =>
    [...projectKeys.detail(projectId), "workflow-columns", { includeArchived }] as const,
}

export const taskKeys = {
  all: ["tasks"] as const,
  lists: () => [...taskKeys.all, "list"] as const,
  list: (params?: unknown) => [...taskKeys.lists(), params] as const,
  details: () => [...taskKeys.all, "detail"] as const,
  detail: (id: string | number) => [...taskKeys.details(), id] as const,
  byProject: (projectId: string | number) => [...taskKeys.all, "by-project", projectId] as const,
  byAssignedTo: (userId: string | number, params?: unknown) =>
    [...taskKeys.all, "by-assigned", userId, params] as const,
  byCreatedBy: (userId: string | number, params?: unknown) =>
    [...taskKeys.all, "by-created", userId, params] as const,
  dependencies: (taskId: string | number) =>
    [...taskKeys.all, "dependencies", String(taskId)] as const,
  projectDependencies: (projectId: string | number) =>
    [...taskKeys.all, "project-dependencies", String(projectId)] as const,
  subtasks: (taskId: string | number) =>
    [...taskKeys.all, "subtasks", String(taskId)] as const,
}

export const userKeys = {
  all: ["users"] as const,
  lists: () => [...userKeys.all, "list"] as const,
  list: (params?: unknown) => [...userKeys.lists(), params] as const,
  details: () => [...userKeys.all, "detail"] as const,
  detail: (id: string | number) => [...userKeys.details(), id] as const,
}

export const commentKeys = {
  all: ["comments"] as const,
  byTask: (taskId: string | number) => [...commentKeys.all, "by-task", String(taskId)] as const,
}

export const activityKeys = {
  all: ["activity"] as const,
  byTask: (taskId: string | number) => [...activityKeys.all, "task", String(taskId)] as const,
  byProject: (projectId: string | number) => [...activityKeys.all, "project", String(projectId)] as const,
}

export const notificationKeys = {
  all: ["notifications"] as const,
  lists: () => [...notificationKeys.all, "list"] as const,
  list: (unreadOnly = false, page = 0, size = 20) => [...notificationKeys.lists(), { unreadOnly, page, size }] as const,
  unreadCount: () => [...notificationKeys.all, "unread-count"] as const,
}

export const analyticsKeys = {
  all: ["analytics"] as const,
  overview: () => [...analyticsKeys.all, "overview"] as const,
  project: (projectId?: string | null) => [...analyticsKeys.all, "project", projectId] as const,
  workload: (projectId?: string | null) => [...analyticsKeys.all, "workload", projectId] as const,
  historical: (projectId?: string | null, days = 30) =>
    [...analyticsKeys.all, "historical", projectId ?? "ALL", days] as const,
}

export const savedViewKeys = {
  all: ["saved-views"] as const,
  byTarget: (target?: string) => [...savedViewKeys.all, target || "ALL"] as const,
}

export const searchKeys = {
  all: ["search"] as const,
  global: (keyword: string) => [...searchKeys.all, "global", keyword] as const,
}

export const workflowKeys = {
  all: ["workflow-rules"] as const,
  byProject: (projectId: string) => [...workflowKeys.all, "by-project", projectId] as const,
  detail: (ruleId: string) => [...workflowKeys.all, "detail", ruleId] as const,
  executions: (ruleId: string) => [...workflowKeys.all, "executions", ruleId] as const,
}

export const timeTrackingKeys = {
  all: ["time-tracking"] as const,
  activeTimer: () => [...timeTrackingKeys.all, "active-timer"] as const,
  taskSummary: (taskId: string) => [...timeTrackingKeys.all, "task", taskId] as const,
  timesheets: () => [...timeTrackingKeys.all, "timesheets"] as const,
  timesheet: (params?: unknown) => [...timeTrackingKeys.timesheets(), params] as const,
  projectBudget: (projectId: string) => [...timeTrackingKeys.all, "project-budget", projectId] as const,
}

export const integrationKeys = {
  all: ["integrations"] as const,
  webhooks: (workspaceId: string) => [...integrationKeys.all, "webhooks", workspaceId] as const,
  webhookLogs: (workspaceId: string, webhookId: string) =>
    [...integrationKeys.all, "webhook-logs", workspaceId, webhookId] as const,
  reminders: (workspaceId: string) => [...integrationKeys.all, "reminders", workspaceId] as const,
  calendarFeed: () => [...integrationKeys.all, "calendar-feed"] as const,
}

export const meetingKeys = {
  all: ["meetings"] as const,
  lists: () => [...meetingKeys.all, "list"] as const,
  list: (filters?: { status?: string; projectId?: string; chatChannelId?: string }) =>
    [...meetingKeys.lists(), filters ?? {}] as const,
  detail: (meetingId: string) => [...meetingKeys.all, "detail", meetingId] as const,
  rtcConfig: (meetingId?: string) => [...meetingKeys.all, "rtc-config", meetingId ?? "default"] as const,
}

export const gitOpsKeys = {
  all: ["gitops"] as const,
  projectRepos: (projectId: string) => [...gitOpsKeys.all, "repos", projectId] as const,
  taskLinks: (taskId: string) => [...gitOpsKeys.all, "task-links", taskId] as const,
  branchSuggestion: (taskId: string) => [...gitOpsKeys.all, "branch-suggestion", taskId] as const,
}

export const vibeCodingKeys = {
  all: ["vibecoding"] as const,
  projectConfig: (projectId: string) => [...vibeCodingKeys.all, "config", projectId] as const,
  projectAnalytics: (projectId: string) => [...vibeCodingKeys.all, "analytics", projectId] as const,
  taskSpec: (taskId: string) => [...vibeCodingKeys.all, "spec", taskId] as const,
  taskPromptBundle: (taskId: string) => [...vibeCodingKeys.all, "prompt", taskId] as const,
  taskRuns: (taskId: string) => [...vibeCodingKeys.all, "runs", taskId] as const,
}



