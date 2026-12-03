import { z } from "zod"

export const connectGitRepoSchema = z.object({
  provider: z.enum(["GITHUB", "GITLAB", "BITBUCKET"]),
  repoFullName: z
    .string()
    .trim()
    .min(3, "Use owner/repository format (e.g. acme/devflow)")
    .max(255),
  repoUrl: z.string().trim().url("Enter a valid repository URL").max(500),
  defaultBranch: z.string().trim().min(1).max(120),
})

export type ConnectGitRepoFormValues = z.infer<typeof connectGitRepoSchema>

export const manualGitLinkSchema = z.object({
  provider: z.enum(["GITHUB", "GITLAB", "BITBUCKET"]),
  linkType: z.enum(["BRANCH", "COMMIT", "PULL_REQUEST", "CI_RUN"]),
  externalId: z.string().trim().min(1, "Identifier is required (e.g. PR-42 or commit SHA)").max(160),
  title: z.string().trim().min(2, "Title is required").max(300),
  url: z
    .string()
    .trim()
    .url("Enter a valid URL")
    .optional()
    .or(z.literal("")),
  branchName: z.string().trim().max(255).optional(),
  status: z.string().trim().max(40).optional(),
  ciStatus: z.string().trim().max(40).optional(),
  prReviewState: z.string().trim().max(40).optional(),
})

export type ManualGitLinkFormValues = z.infer<typeof manualGitLinkSchema>
