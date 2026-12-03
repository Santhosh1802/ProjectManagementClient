export type GitProvider = "GITHUB" | "GITLAB" | "BITBUCKET"
export type GitLinkType = "BRANCH" | "COMMIT" | "PULL_REQUEST" | "CI_RUN"

export interface GitRepository {
  id: string
  projectId: string
  provider: GitProvider
  repoFullName: string
  repoUrl: string
  defaultBranch: string
  isActive: boolean
  webhookUrl: string
  webhookSecretPreview: string
  plainWebhookSecret?: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateGitRepositoryRequest {
  provider: GitProvider
  repoFullName: string
  repoUrl: string
  defaultBranch?: string
}

export interface TaskGitLink {
  id: string
  taskId: string
  projectId: string
  repositoryId?: string | null
  repoFullName?: string | null
  provider: GitProvider
  linkType: GitLinkType
  externalId: string
  title: string
  url?: string | null
  branchName?: string | null
  status: string
  authorName?: string | null
  authorAvatarUrl?: string | null
  ciStatus?: string | null
  prReviewState?: string | null
  createdAt: string
  updatedAt: string
}

export interface CreateManualGitLinkRequest {
  provider: GitProvider
  linkType: GitLinkType
  externalId: string
  title: string
  url?: string
  branchName?: string
  status?: string
  ciStatus?: string
  prReviewState?: string
  repositoryId?: string
}

export interface TaskBranchSuggestion {
  taskKey: string
  branchName: string
  checkoutCommand: string
  defaultBaseBranch: string
}
