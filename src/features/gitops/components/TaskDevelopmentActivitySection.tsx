import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  Loader2,
  Plus,
  Terminal,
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
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import {
  useAddManualGitLinkMutation,
  useDeleteTaskGitLinkMutation,
  useTaskBranchSuggestionQuery,
  useTaskGitLinksQuery,
} from "../hooks/useGitOpsQuery"
import {
  manualGitLinkSchema,
  type ManualGitLinkFormValues,
} from "../schemas/gitops.schema"
import type { GitLinkType, TaskGitLink } from "../types/gitops.types"

interface TaskDevelopmentActivitySectionProps {
  taskId: string
  canEdit?: boolean
}

function LinkTypeIcon({ type }: { type: GitLinkType }) {
  switch (type) {
    case "PULL_REQUEST":
      return <GitPullRequest className="h-4 w-4 text-violet-500" />
    case "COMMIT":
      return <GitCommitHorizontal className="h-4 w-4 text-sky-500" />
    case "CI_RUN":
      return <Terminal className="h-4 w-4 text-amber-500" />
    default:
      return <GitBranch className="h-4 w-4 text-emerald-500" />
  }
}

function CiBadge({ ciStatus }: { ciStatus?: string | null }) {
  if (!ciStatus) return null
  if (ciStatus === "PASSING") {
    return (
      <Badge variant="outline" className="gap-1 border-emerald-500/40 text-emerald-600 dark:text-emerald-400">
        <CheckCircle2 className="h-3 w-3" />
        CI Passing
      </Badge>
    )
  }
  if (ciStatus === "FAILED") {
    return (
      <Badge variant="outline" className="gap-1 border-rose-500/40 text-rose-600 dark:text-rose-400">
        <XCircle className="h-3 w-3" />
        CI Failed
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="gap-1 text-muted-foreground">
      <Clock className="h-3 w-3" />
      CI {ciStatus}
    </Badge>
  )
}

export function TaskDevelopmentActivitySection({
  taskId,
  canEdit = true,
}: TaskDevelopmentActivitySectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const { data: suggestion, isLoading: loadingSuggestion } =
    useTaskBranchSuggestionQuery(taskId)
  const { data: links = [], isLoading: loadingLinks } = useTaskGitLinksQuery(taskId)

  const addLinkMutation = useAddManualGitLinkMutation(taskId)
  const deleteLinkMutation = useDeleteTaskGitLinkMutation(taskId)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ManualGitLinkFormValues>({
    resolver: zodResolver(manualGitLinkSchema),
    defaultValues: {
      provider: "GITHUB",
      linkType: "PULL_REQUEST",
      externalId: "",
      title: "",
      url: "",
      branchName: "",
      status: "OPEN",
      ciStatus: "PASSING",
      prReviewState: "PENDING",
    },
  })

  const copyValue = async (value: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      toast.add({ title: `${label} copied`, type: "success" })
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 2000)
    } catch {
      toast.add({ title: "Copy failed", type: "error" })
    }
  }

  const onSubmit = async (values: ManualGitLinkFormValues) => {
    try {
      await addLinkMutation.mutateAsync({
        provider: values.provider,
        linkType: values.linkType,
        externalId: values.externalId,
        title: values.title,
        url: values.url || undefined,
        branchName: values.branchName || undefined,
        status: values.status || undefined,
        ciStatus: values.ciStatus || undefined,
        prReviewState: values.prReviewState || undefined,
      })
      toast.add({ title: "Git activity linked to task", type: "success" })
      reset()
      setDialogOpen(false)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to link Git activity"),
        type: "error",
      })
    }
  }

  const handleDelete = async (link: TaskGitLink) => {
    try {
      await deleteLinkMutation.mutateAsync(link.id)
      toast.add({ title: "Git link removed", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to remove Git link"),
        type: "error",
      })
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <GitPullRequest className="h-4 w-4 text-primary" />
            Development Activity
          </CardTitle>
          <CardDescription>
            Generate a task-linked Git branch or inspect synced commits, pull requests, and CI
            builds.
          </CardDescription>
        </div>
        {canEdit && (
          <Button size="sm" variant="outline" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Link PR / Commit
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Branch Name & Checkout Command Generator */}
        <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <GitBranch className="h-3.5 w-3.5" />
              Branch & Checkout Generator
            </span>
            {suggestion && (
              <Badge variant="secondary" className="font-mono text-xs">
                {suggestion.taskKey}
              </Badge>
            )}
          </div>

          {loadingSuggestion ? (
            <Skeleton className="h-14 w-full" />
          ) : suggestion ? (
            <div className="space-y-2">
              <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
                <code className="truncate text-xs font-medium">{suggestion.branchName}</code>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-xs"
                  onClick={() =>
                    void copyValue(suggestion.branchName, "branch", "Branch name")
                  }
                >
                  {copiedKey === "branch" ? (
                    <Check className="mr-1 h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="mr-1 h-3.5 w-3.5" />
                  )}
                  Copy Branch
                </Button>
              </div>

              <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
                <code className="truncate text-xs text-muted-foreground">
                  {suggestion.checkoutCommand}
                </code>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-xs"
                  onClick={() =>
                    void copyValue(
                      suggestion.checkoutCommand,
                      "checkout",
                      "Checkout command"
                    )
                  }
                >
                  {copiedKey === "checkout" ? (
                    <Check className="mr-1 h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Terminal className="mr-1 h-3.5 w-3.5" />
                  )}
                  Copy Command
                </Button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Linked Commits / PRs / Branches / CI Runs */}
        {loadingLinks ? (
          <Skeleton className="h-20 w-full rounded-lg" />
        ) : links.length === 0 ? (
          <div className="rounded-lg border border-dashed p-5 text-center text-xs text-muted-foreground">
            No branches, commits, or pull requests linked yet. Mention{" "}
            <span className="font-mono font-medium">
              {suggestion?.taskKey ?? "TASK-XXXXXXXX"}
            </span>{" "}
            in your branch name, commit message, or PR title to auto-link via webhook.
          </div>
        ) : (
          <div className="space-y-2">
            {links.map((link) => (
              <div
                key={link.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border p-3"
              >
                <div className="flex min-w-0 flex-1 items-start gap-2.5">
                  <div className="mt-0.5 shrink-0">
                    <LinkTypeIcon type={link.linkType} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {link.url ? (
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-w-0 items-center gap-1 truncate text-sm font-medium hover:underline"
                        >
                          <span className="truncate">{link.title}</span>
                          <ExternalLink className="h-3 w-3 shrink-0 text-muted-foreground" />
                        </a>
                      ) : (
                        <span className="truncate text-sm font-medium">{link.title}</span>
                      )}
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {link.externalId}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Badge
                        variant={
                          link.status === "MERGED" || link.status === "PASSING"
                            ? "default"
                            : "secondary"
                        }
                        className="text-[10px]"
                      >
                        {link.status}
                      </Badge>
                      {link.prReviewState && (
                        <Badge variant="outline" className="text-[10px]">
                          Review: {link.prReviewState}
                        </Badge>
                      )}
                      <CiBadge ciStatus={link.ciStatus} />
                      {link.branchName && (
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                          {link.branchName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {canEdit && (
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                    aria-label={`Remove ${link.externalId}`}
                    disabled={deleteLinkMutation.isPending}
                    onClick={() => void handleDelete(link)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Link Git Branch, Commit, or PR</DialogTitle>
            <DialogDescription>
              Attach development activity directly to this task.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Provider</Label>
                <Controller
                  control={control}
                  name="provider"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger aria-label="Link provider" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="GITHUB">GitHub</SelectItem>
                        <SelectItem value="GITLAB">GitLab</SelectItem>
                        <SelectItem value="BITBUCKET">Bitbucket</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Type</Label>
                <Controller
                  control={control}
                  name="linkType"
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(v) => v && field.onChange(v)}
                    >
                      <SelectTrigger aria-label="Link type" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PULL_REQUEST">Pull Request</SelectItem>
                        <SelectItem value="BRANCH">Branch</SelectItem>
                        <SelectItem value="COMMIT">Commit</SelectItem>
                        <SelectItem value="CI_RUN">CI Run</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="git-ext-id">Identifier</Label>
                <Input
                  id="git-ext-id"
                  placeholder="PR-42 or a1b2c3d"
                  {...register("externalId")}
                />
                {errors.externalId && (
                  <p className="text-xs text-destructive">{errors.externalId.message}</p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="git-status">Status</Label>
                <Input id="git-status" placeholder="OPEN / MERGED" {...register("status")} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="git-link-title">Title</Label>
              <Input
                id="git-link-title"
                placeholder="feat: add HMAC webhook parser"
                {...register("title")}
              />
              {errors.title && (
                <p className="text-xs text-destructive">{errors.title.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="git-link-url">URL (optional)</Label>
              <Input
                id="git-link-url"
                placeholder="https://github.com/acme/devflow/pull/42"
                {...register("url")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSubmitting || addLinkMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || addLinkMutation.isPending}>
                {(isSubmitting || addLinkMutation.isPending) && (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                )}
                Save Link
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
