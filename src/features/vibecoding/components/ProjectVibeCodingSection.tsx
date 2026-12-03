import { useEffect } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Bot,
  CheckCircle2,
  Coins,
  Cpu,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import {
  useProjectAiAnalyticsQuery,
  useProjectAiConfigQuery,
  useUpdateProjectAiConfigMutation,
} from "../hooks/useVibeCodingQuery"
import {
  projectAiConfigSchema,
  type ProjectAiConfigFormValues,
} from "../schemas/vibecoding.schema"

interface ProjectVibeCodingSectionProps {
  projectId: string
  canManage: boolean
}

export function ProjectVibeCodingSection({
  projectId,
  canManage,
}: ProjectVibeCodingSectionProps) {
  const { data: config, isLoading: loadingConfig } = useProjectAiConfigQuery(projectId)
  const { data: analytics } = useProjectAiAnalyticsQuery(projectId)
  const updateMutation = useUpdateProjectAiConfigMutation(projectId)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ProjectAiConfigFormValues>({
    resolver: zodResolver(projectAiConfigSchema),
    defaultValues: {
      vibeCodingEnabled: false,
      primaryAgentTool: "ANTIGRAVITY",
      defaultModel: "gemini-2.5-pro",
      requireHumanReviewGate: true,
      requireVerificationPass: true,
      monthlyAiBudgetUsd: "",
      architectureContext: "",
      codingConstraints: "",
      verificationCommands: "",
    },
  })

  useEffect(() => {
    if (config) {
      reset({
        vibeCodingEnabled: config.vibeCodingEnabled,
        primaryAgentTool: config.primaryAgentTool,
        defaultModel: config.defaultModel,
        requireHumanReviewGate: config.requireHumanReviewGate,
        requireVerificationPass: config.requireVerificationPass,
        monthlyAiBudgetUsd:
          config.monthlyAiBudgetUsd != null ? String(config.monthlyAiBudgetUsd) : "",
        architectureContext: config.architectureContext ?? "",
        codingConstraints: config.codingConstraints ?? "",
        verificationCommands: config.verificationCommands ?? "",
      })
    }
  }, [config, reset])

  const onSubmit = async (values: ProjectAiConfigFormValues) => {
    const parsedBudget =
      values.monthlyAiBudgetUsd && values.monthlyAiBudgetUsd.trim() !== ""
        ? Number(values.monthlyAiBudgetUsd)
        : null
    try {
      await updateMutation.mutateAsync({
        vibeCodingEnabled: values.vibeCodingEnabled,
        primaryAgentTool: values.primaryAgentTool,
        defaultModel: values.defaultModel,
        requireHumanReviewGate: values.requireHumanReviewGate,
        requireVerificationPass: values.requireVerificationPass,
        monthlyAiBudgetUsd:
          parsedBudget != null && !Number.isNaN(parsedBudget) ? parsedBudget : null,
        architectureContext: values.architectureContext ?? "",
        codingConstraints: values.codingConstraints ?? "",
        verificationCommands: values.verificationCommands ?? "",
      })
      toast.add({ title: "AI Vibe-Coding configuration saved", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to save AI configuration"),
        type: "error",
      })
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            AI-Native & Vibe-Coding Hub
          </CardTitle>
          <CardDescription>
            Configure coding agent defaults, shared architecture context packs, human review
            gates, and track AI token/cost telemetry across tasks.
          </CardDescription>
        </div>
        <Badge variant={config?.vibeCodingEnabled ? "default" : "secondary"} className="gap-1">
          <Bot className="h-3.5 w-3.5" />
          {config?.vibeCodingEnabled ? "Vibe-Coding Active" : "Standard Mode"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* AI Velocity, Quality & Cost KPI Row */}
        {analytics && (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Cpu className="h-3.5 w-3.5" />
                Agent Runs
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {analytics.totalAgentRuns}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {analytics.passedRuns} verified passes
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                Verification Pass Rate
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {analytics.verificationPassRate.toFixed(1)}%
              </p>
              <p className="text-[11px] text-muted-foreground">
                Automated test/build passes
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" />
                Human Review Gates
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                {analytics.humanVerifiedTasksCount}
              </p>
              <p className="text-[11px] text-muted-foreground">
                {analytics.needsReviewTasksCount} pending review
              </p>
            </div>

            <div className="rounded-lg border bg-muted/20 p-3">
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Coins className="h-3.5 w-3.5 text-amber-500" />
                AI Spend & Tokens
              </p>
              <p className="mt-1 text-xl font-bold tabular-nums">
                ${Number(analytics.totalCostUsd ?? 0).toFixed(2)}
              </p>
              <p className="truncate text-[11px] text-muted-foreground">
                {analytics.totalTokensUsed.toLocaleString()} tokens
                {analytics.budgetUtilizationPct != null
                  ? ` (${analytics.budgetUtilizationPct}% of budget)`
                  : ""}
              </p>
            </div>
          </div>
        )}

        {loadingConfig ? (
          <Skeleton className="h-44 w-full rounded-lg" />
        ) : (
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                <Controller
                  control={control}
                  name="vibeCodingEnabled"
                  render={({ field }) => (
                    <Checkbox
                      aria-label="Enable Vibe-Coding mode"
                      checked={field.value}
                      disabled={!canManage}
                      onCheckedChange={(c) => field.onChange(Boolean(c))}
                    />
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Vibe-Coding Mode</p>
                  <p className="text-xs text-muted-foreground">Enable AI prompt packs</p>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                <Controller
                  control={control}
                  name="requireHumanReviewGate"
                  render={({ field }) => (
                    <Checkbox
                      aria-label="Require human review gate"
                      checked={field.value}
                      disabled={!canManage}
                      onCheckedChange={(c) => field.onChange(Boolean(c))}
                    />
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Human Review Gate</p>
                  <p className="text-xs text-muted-foreground">Sign-off AI changes</p>
                </div>
              </label>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border bg-muted/20 px-3 py-2.5">
                <Controller
                  control={control}
                  name="requireVerificationPass"
                  render={({ field }) => (
                    <Checkbox
                      aria-label="Require verification pass"
                      checked={field.value}
                      disabled={!canManage}
                      onCheckedChange={(c) => field.onChange(Boolean(c))}
                    />
                  )}
                />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Verification Guard</p>
                  <p className="text-xs text-muted-foreground">Tests/build must pass</p>
                </div>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Primary Coding Agent</Label>
                <Controller
                  control={control}
                  name="primaryAgentTool"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      disabled={!canManage}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger aria-label="Primary coding agent" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ANTIGRAVITY">Google Antigravity</SelectItem>
                        <SelectItem value="CURSOR">Cursor</SelectItem>
                        <SelectItem value="CLAUDE_CODE">Claude Code</SelectItem>
                        <SelectItem value="GITHUB_COPILOT">GitHub Copilot</SelectItem>
                        <SelectItem value="WINDSURF">Windsurf</SelectItem>
                        <SelectItem value="CUSTOM">Custom Agent / MCP</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ai-default-model">Default Model Policy</Label>
                <Input
                  id="ai-default-model"
                  disabled={!canManage}
                  placeholder="gemini-2.5-pro"
                  {...register("defaultModel")}
                />
                {errors.defaultModel && (
                  <p className="text-xs text-destructive">{errors.defaultModel.message}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ai-monthly-budget">Monthly AI Budget (USD)</Label>
                <Input
                  id="ai-monthly-budget"
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={!canManage}
                  placeholder="250.00"
                  {...register("monthlyAiBudgetUsd")}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ai-arch-context">Architecture Context Pack</Label>
                <Textarea
                  id="ai-arch-context"
                  rows={3}
                  disabled={!canManage}
                  placeholder="Stack, folder conventions, design system tokens, multi-tenancy rules..."
                  {...register("architectureContext")}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ai-coding-constraints">Coding Constraints (AGENTS.md rules)</Label>
                <Textarea
                  id="ai-coding-constraints"
                  rows={3}
                  disabled={!canManage}
                  placeholder="Strict TypeScript, zero horizontal overflow, @PreAuthorize on every endpoint..."
                  {...register("codingConstraints")}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ai-verification-cmds">Verification Commands</Label>
              <Input
                id="ai-verification-cmds"
                disabled={!canManage}
                placeholder="npx vitest run && npm run build"
                className="font-mono text-xs"
                {...register("verificationCommands")}
              />
            </div>

            {canManage && (
              <div className="flex justify-end">
                <Button type="submit" size="sm" disabled={isSubmitting || updateMutation.isPending}>
                  {(isSubmitting || updateMutation.isPending) ? (
                    <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-4 w-4" />
                  )}
                  Save AI Hub Settings
                </Button>
              </div>
            )}
          </form>
        )}
      </CardContent>
    </Card>
  )
}
