import { useEffect, useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Bot,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Plus,
  Save,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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
  useDeleteTaskAgentRunMutation,
  useLogTaskAgentRunMutation,
  useTaskAgentPromptBundleQuery,
  useTaskAgentRunsQuery,
  useTaskAiSpecQuery,
  useUpdateTaskAiSpecMutation,
  useUpdateTaskReviewGateMutation,
} from "../hooks/useVibeCodingQuery"
import {
  logAgentRunSchema,
  type LogAgentRunFormValues,
} from "../schemas/vibecoding.schema"
import type { AiReviewGateStatus } from "../types/vibecoding.types"

interface TaskVibeCodingSectionProps {
  taskId: string
  canEdit?: boolean
}

function ReviewGateBadge({ status }: { status: AiReviewGateStatus }) {
  switch (status) {
    case "HUMAN_VERIFIED":
      return (
        <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
          <ShieldCheck className="h-3 w-3" />
          Human Verified
        </Badge>
      )
    case "NEEDS_REVIEW":
    case "AI_GENERATED":
      return (
        <Badge variant="secondary" className="gap-1 border-amber-500/40 text-amber-700 dark:text-amber-300">
          <ShieldAlert className="h-3 w-3" />
          {status === "AI_GENERATED" ? "AI Generated" : "Needs Human Review"}
        </Badge>
      )
    case "CHANGES_REQUESTED":
      return (
        <Badge variant="destructive" className="gap-1">
          <XCircle className="h-3 w-3" />
          Changes Requested
        </Badge>
      )
    default:
      return <Badge variant="outline">Not Started</Badge>
  }
}

export function TaskVibeCodingSection({
  taskId,
  canEdit = true,
}: TaskVibeCodingSectionProps) {
  const [runDialogOpen, setRunDialogOpen] = useState(false)
  const [copiedPrompt, setCopiedPrompt] = useState(false)
  const [promptBrief, setPromptBrief] = useState("")
  const [acceptanceCriteria, setAcceptanceCriteria] = useState("")
  const [targetFiles, setTargetFiles] = useState("")

  const { data: spec, isLoading: loadingSpec } = useTaskAiSpecQuery(taskId)
  const { data: promptBundle } = useTaskAgentPromptBundleQuery(taskId)
  const { data: runs = [], isLoading: loadingRuns } = useTaskAgentRunsQuery(taskId)

  const updateSpecMutation = useUpdateTaskAiSpecMutation(taskId)
  const reviewGateMutation = useUpdateTaskReviewGateMutation(taskId)
  const logRunMutation = useLogTaskAgentRunMutation(taskId)
  const deleteRunMutation = useDeleteTaskAgentRunMutation(taskId)

  useEffect(() => {
    if (spec) {
      setPromptBrief(spec.promptBrief ?? "")
      setAcceptanceCriteria(spec.acceptanceCriteria ?? "")
      setTargetFiles(spec.targetFiles ?? "")
    }
  }, [spec])

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LogAgentRunFormValues>({
    resolver: zodResolver(logAgentRunSchema),
    defaultValues: {
      agentTool: "ANTIGRAVITY",
      modelName: "gemini-2.5-pro",
      promptSummary: "",
      filesChangedCount: 1,
      tokensUsed: 12000,
      estimatedCostUsd: 0.05,
      verificationStatus: "PASSED",
      linkedPrUrl: "",
      notes: "",
    },
  })

  const handleCopyPromptBundle = async () => {
    if (!promptBundle?.markdownPrompt) return
    try {
      await navigator.clipboard.writeText(promptBundle.markdownPrompt)
      setCopiedPrompt(true)
      toast.add({
        title: `Agent prompt bundle copied (${promptBundle.recommendedTool})`,
        type: "success",
      })
      setTimeout(() => setCopiedPrompt(false), 2000)
    } catch {
      toast.add({ title: "Failed to copy prompt bundle", type: "error" })
    }
  }

  const handleSaveSpec = async () => {
    try {
      await updateSpecMutation.mutateAsync({
        promptBrief,
        acceptanceCriteria,
        targetFiles,
      })
      toast.add({ title: "AI prompt specification saved", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to save AI spec"),
        type: "error",
      })
    }
  }

  const handleReviewGate = async (status: AiReviewGateStatus) => {
    try {
      await reviewGateMutation.mutateAsync(status)
      toast.add({
        title:
          status === "HUMAN_VERIFIED"
            ? "Marked as Human Verified"
            : "Review gate status updated",
        type: "success",
      })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to update review gate"),
        type: "error",
      })
    }
  }

  const onLogRunSubmit = async (values: LogAgentRunFormValues) => {
    try {
      await logRunMutation.mutateAsync({
        agentTool: values.agentTool,
        modelName: values.modelName,
        promptSummary: values.promptSummary,
        filesChangedCount: values.filesChangedCount,
        tokensUsed: values.tokensUsed,
        estimatedCostUsd: values.estimatedCostUsd,
        verificationStatus: values.verificationStatus,
        linkedPrUrl: values.linkedPrUrl || undefined,
        notes: values.notes || undefined,
      })
      toast.add({ title: "AI agent run logged", type: "success" })
      reset()
      setRunDialogOpen(false)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to log agent run"),
        type: "error",
      })
    }
  }

  const handleDeleteRun = async (runId: string) => {
    try {
      await deleteRunMutation.mutateAsync(runId)
      toast.add({ title: "Agent run removed", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to remove agent run"),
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
            AI Vibe-Coding Spec & Agent Runs
          </CardTitle>
          <CardDescription>
            Copy a ready-to-paste context bundle for your coding agent, track prompt-to-PR runs,
            and enforce human review sign-off.
          </CardDescription>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            disabled={!promptBundle}
            onClick={() => void handleCopyPromptBundle()}
          >
            {copiedPrompt ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            Copy Agent Prompt
          </Button>
          {canEdit && (
            <Button size="sm" variant="outline" onClick={() => setRunDialogOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Log Agent Run
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Human Review Gate Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/30 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">AI Review Gate:</span>
            <ReviewGateBadge status={spec?.reviewGateStatus ?? "NOT_STARTED"} />
            {spec?.verifiedByName && (
              <span className="text-xs text-muted-foreground">
                by {spec.verifiedByName}
              </span>
            )}
          </div>

          {canEdit && (
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="h-7 text-xs"
                disabled={reviewGateMutation.isPending}
                onClick={() => void handleReviewGate("HUMAN_VERIFIED")}
              >
                <CheckCircle2 className="mr-1 h-3.5 w-3.5 text-emerald-500" />
                Approve & Verify
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-7 text-xs text-destructive hover:text-destructive"
                disabled={reviewGateMutation.isPending}
                onClick={() => void handleReviewGate("CHANGES_REQUESTED")}
              >
                Request Changes
              </Button>
            </div>
          )}
        </div>

        {/* Task AI Specification Editor */}
        {loadingSpec ? (
          <Skeleton className="h-28 w-full rounded-lg" />
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="task-prompt-brief" className="text-xs">
                  Prompt Brief
                </Label>
                <Textarea
                  id="task-prompt-brief"
                  rows={2}
                  disabled={!canEdit}
                  value={promptBrief}
                  onChange={(e) => setPromptBrief(e.target.value)}
                  placeholder="Describe the exact goal and edge cases for the AI coding agent..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="task-acceptance-criteria" className="text-xs">
                  Acceptance Criteria
                </Label>
                <Textarea
                  id="task-acceptance-criteria"
                  rows={2}
                  disabled={!canEdit}
                  value={acceptanceCriteria}
                  onChange={(e) => setAcceptanceCriteria(e.target.value)}
                  placeholder="- Unit tests pass&#10;- Zero horizontal overflow on mobile"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1 space-y-1.5">
                <Label htmlFor="task-target-files" className="text-xs">
                  Target Files / Modules
                </Label>
                <Input
                  id="task-target-files"
                  disabled={!canEdit}
                  value={targetFiles}
                  onChange={(e) => setTargetFiles(e.target.value)}
                  placeholder="src/features/tasks/..., TaskService.java"
                  className="font-mono text-xs"
                />
              </div>
              {canEdit && (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => void handleSaveSpec()}
                  disabled={updateSpecMutation.isPending}
                >
                  {updateSpecMutation.isPending ? (
                    <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="mr-1.5 h-3.5 w-3.5" />
                  )}
                  Save Spec
                </Button>
              )}
            </div>
          </div>
        )}

        {/* AI Agent Runs Audit Trail */}
        <div className="space-y-2">
          <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            <Bot className="h-3.5 w-3.5" />
            AI Agent Runs ({runs.length})
          </h4>

          {loadingRuns ? (
            <Skeleton className="h-16 w-full rounded-lg" />
          ) : runs.length === 0 ? (
            <div className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
              No AI agent runs logged for this task yet.
            </div>
          ) : (
            <div className="space-y-2">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border p-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge variant="secondary" className="text-[10px]">
                        {run.agentTool}
                      </Badge>
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {run.modelName}
                      </Badge>
                      <Badge
                        variant={run.verificationStatus === "PASSED" ? "default" : "outline"}
                        className="text-[10px]"
                      >
                        {run.verificationStatus}
                      </Badge>
                    </div>
                    <p className="break-words text-sm font-medium">{run.promptSummary}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                      <span>{run.filesChangedCount} files</span>
                      <span>{run.tokensUsed.toLocaleString()} tokens</span>
                      <span>${Number(run.estimatedCostUsd ?? 0).toFixed(3)}</span>
                      {run.linkedPrUrl && (
                        <a
                          href={run.linkedPrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-primary hover:underline"
                        >
                          PR Link
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  {canEdit && (
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                      aria-label="Delete agent run"
                      disabled={deleteRunMutation.isPending}
                      onClick={() => void handleDeleteRun(run.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>

      <Dialog open={runDialogOpen} onOpenChange={setRunDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Log AI Agent Run</DialogTitle>
            <DialogDescription>
              Record an AI coding session for prompt-to-PR auditability and cost telemetry.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onLogRunSubmit)} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Agent Tool</Label>
                <Controller
                  control={control}
                  name="agentTool"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger aria-label="Agent tool" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ANTIGRAVITY">Antigravity</SelectItem>
                        <SelectItem value="CURSOR">Cursor</SelectItem>
                        <SelectItem value="CLAUDE_CODE">Claude Code</SelectItem>
                        <SelectItem value="GITHUB_COPILOT">Copilot</SelectItem>
                        <SelectItem value="WINDSURF">Windsurf</SelectItem>
                        <SelectItem value="CUSTOM">Custom</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="run-model">Model</Label>
                <Input id="run-model" {...register("modelName")} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="run-summary">Prompt / Session Summary</Label>
              <Textarea
                id="run-summary"
                rows={2}
                placeholder="Implemented HMAC verification and added unit tests"
                {...register("promptSummary")}
              />
              {errors.promptSummary && (
                <p className="text-xs text-destructive">{errors.promptSummary.message}</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="space-y-1">
                <Label htmlFor="run-files" className="text-xs">
                  Files
                </Label>
                <Input
                  id="run-files"
                  type="number"
                  min="0"
                  {...register("filesChangedCount", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="run-tokens" className="text-xs">
                  Tokens
                </Label>
                <Input
                  id="run-tokens"
                  type="number"
                  min="0"
                  {...register("tokensUsed", { valueAsNumber: true })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="run-cost" className="text-xs">
                  Cost ($)
                </Label>
                <Input
                  id="run-cost"
                  type="number"
                  step="0.001"
                  min="0"
                  {...register("estimatedCostUsd", { valueAsNumber: true })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Verification</Label>
                <Controller
                  control={control}
                  name="verificationStatus"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger aria-label="Verification status" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PASSED">Passed</SelectItem>
                        <SelectItem value="FAILED">Failed</SelectItem>
                        <SelectItem value="PENDING">Pending</SelectItem>
                        <SelectItem value="SKIPPED">Skipped</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="run-pr-url">Linked PR URL</Label>
                <Input
                  id="run-pr-url"
                  placeholder="https://github.com/..."
                  {...register("linkedPrUrl")}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRunDialogOpen(false)}
                disabled={isSubmitting || logRunMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || logRunMutation.isPending}>
                {(isSubmitting || logRunMutation.isPending) && (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                )}
                Log Run
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
