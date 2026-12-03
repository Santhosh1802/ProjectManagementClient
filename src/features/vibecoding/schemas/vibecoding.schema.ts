import { z } from "zod"

export const projectAiConfigSchema = z.object({
  vibeCodingEnabled: z.boolean(),
  primaryAgentTool: z.enum([
    "ANTIGRAVITY",
    "CURSOR",
    "CLAUDE_CODE",
    "GITHUB_COPILOT",
    "WINDSURF",
    "CUSTOM",
  ]),
  defaultModel: z.string().trim().min(1, "Default model is required").max(100),
  requireHumanReviewGate: z.boolean(),
  requireVerificationPass: z.boolean(),
  monthlyAiBudgetUsd: z.string().trim().optional(),
  architectureContext: z.string().max(20000).optional(),
  codingConstraints: z.string().max(20000).optional(),
  verificationCommands: z.string().max(5000).optional(),
})

export type ProjectAiConfigFormValues = z.infer<typeof projectAiConfigSchema>

export const logAgentRunSchema = z.object({
  agentTool: z.enum([
    "ANTIGRAVITY",
    "CURSOR",
    "CLAUDE_CODE",
    "GITHUB_COPILOT",
    "WINDSURF",
    "CUSTOM",
  ]),
  modelName: z.string().trim().min(1, "Model name is required").max(100),
  promptSummary: z.string().trim().min(3, "Prompt summary is required").max(500),
  filesChangedCount: z.number().int().min(0),
  tokensUsed: z.number().int().min(0),
  estimatedCostUsd: z.number().min(0),
  verificationStatus: z.enum(["PENDING", "PASSED", "FAILED", "SKIPPED"]),
  linkedPrUrl: z.string().trim().url("Enter a valid URL").optional().or(z.literal("")),
  notes: z.string().max(5000).optional(),
})

export type LogAgentRunFormValues = z.infer<typeof logAgentRunSchema>
