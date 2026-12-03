import { useState } from "react"
import { useForm, Controller } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Check,
  Copy,
  ExternalLink,
  GitBranch,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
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
  useConnectGitRepositoryMutation,
  useDeleteGitRepositoryMutation,
  useProjectGitRepositoriesQuery,
  useRotateGitSecretMutation,
} from "../hooks/useGitOpsQuery"
import {
  connectGitRepoSchema,
  type ConnectGitRepoFormValues,
} from "../schemas/gitops.schema"

interface ProjectGitRepositoriesSectionProps {
  projectId: string
  canManage: boolean
}

export function ProjectGitRepositoriesSection({
  projectId,
  canManage,
}: ProjectGitRepositoriesSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [revealedSecrets, setRevealedSecrets] = useState<Record<string, string>>({})
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const { data: repos = [], isLoading } = useProjectGitRepositoriesQuery(projectId)
  const connectMutation = useConnectGitRepositoryMutation(projectId)
  const rotateMutation = useRotateGitSecretMutation(projectId)
  const deleteMutation = useDeleteGitRepositoryMutation(projectId)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ConnectGitRepoFormValues>({
    resolver: zodResolver(connectGitRepoSchema),
    defaultValues: {
      provider: "GITHUB",
      repoFullName: "",
      repoUrl: "",
      defaultBranch: "main",
    },
  })

  const copyText = async (text: string, key: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedId(key)
      toast.add({ title: `${label} copied`, type: "success" })
      setTimeout(() => setCopiedId((curr) => (curr === key ? null : curr)), 2000)
    } catch {
      toast.add({ title: "Failed to copy to clipboard", type: "error" })
    }
  }

  const onSubmit = async (values: ConnectGitRepoFormValues) => {
    try {
      const created = await connectMutation.mutateAsync(values)
      if (created.plainWebhookSecret) {
        setRevealedSecrets((prev) => ({
          ...prev,
          [created.id]: created.plainWebhookSecret!,
        }))
      }
      toast.add({
        title: "Repository connected — copy the webhook secret now",
        type: "success",
      })
      reset()
      setDialogOpen(false)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to connect Git repository"),
        type: "error",
      })
    }
  }

  const handleRotate = async (repositoryId: string) => {
    try {
      const updated = await rotateMutation.mutateAsync(repositoryId)
      if (updated.plainWebhookSecret) {
        setRevealedSecrets((prev) => ({
          ...prev,
          [updated.id]: updated.plainWebhookSecret!,
        }))
      }
      toast.add({ title: "Webhook secret rotated", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to rotate secret"),
        type: "error",
      })
    }
  }

  const handleDelete = async (repositoryId: string) => {
    try {
      await deleteMutation.mutateAsync(repositoryId)
      toast.add({ title: "Repository disconnected", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to disconnect repository"),
        type: "error",
      })
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="min-w-0 space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="h-4 w-4 text-primary" />
            Git Repositories & Webhooks
          </CardTitle>
          <CardDescription>
            Connect GitHub, GitLab, or Bitbucket repos to auto-link commits, PRs, CI status, and
            trigger Kanban workflow rules.
          </CardDescription>
        </div>
        {canManage && (
          <Button size="sm" onClick={() => setDialogOpen(true)}>
            <Plus className="mr-1.5 h-4 w-4" />
            Connect Repo
          </Button>
        )}
      </CardHeader>

      <CardContent className="space-y-3">
        {isLoading ? (
          <Skeleton className="h-24 w-full rounded-lg" />
        ) : repos.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No Git repositories linked yet. Connect a repository to receive signed HMAC webhook
            events for branches, commits, pull requests, and CI checks.
          </div>
        ) : (
          <div className="space-y-3">
            {repos.map((repo) => {
              const plainSecret = revealedSecrets[repo.id]
              return (
                <div
                  key={repo.id}
                  className="space-y-2.5 rounded-lg border bg-muted/20 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge variant="secondary">{repo.provider}</Badge>
                      <a
                        href={repo.repoUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-w-0 items-center gap-1 truncate text-sm font-semibold hover:underline"
                      >
                        <span className="truncate">{repo.repoFullName}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                      </a>
                      <Badge variant="outline" className="font-mono text-xs">
                        {repo.defaultBranch}
                      </Badge>
                    </div>

                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={rotateMutation.isPending}
                          onClick={() => void handleRotate(repo.id)}
                        >
                          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                          Rotate Secret
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-destructive hover:text-destructive"
                          aria-label={`Disconnect ${repo.repoFullName}`}
                          disabled={deleteMutation.isPending}
                          onClick={() => void handleDelete(repo.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
                      <span className="truncate font-mono text-muted-foreground">
                        {repo.webhookUrl}
                      </span>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-6 w-6 shrink-0"
                        aria-label="Copy webhook URL"
                        onClick={() =>
                          void copyText(repo.webhookUrl, `url-${repo.id}`, "Webhook URL")
                        }
                      >
                        {copiedId === `url-${repo.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </Button>
                    </div>

                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-md border bg-background px-2.5 py-1.5">
                      <span className="flex min-w-0 items-center gap-1.5 truncate font-mono text-muted-foreground">
                        <KeyRound className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">
                          {plainSecret ?? repo.webhookSecretPreview}
                        </span>
                      </span>
                      {plainSecret && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-6 w-6 shrink-0"
                          aria-label="Copy webhook secret"
                          onClick={() =>
                            void copyText(plainSecret, `sec-${repo.id}`, "Webhook secret")
                          }
                        >
                          {copiedId === `sec-${repo.id}` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Connect Git Repository</DialogTitle>
            <DialogDescription>
              Register a GitHub, GitLab, or Bitbucket repository to sync development activity via
              HMAC-signed webhooks.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
                    <SelectTrigger aria-label="Git provider" className="w-full">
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
              <Label htmlFor="git-repo-name">Repository Full Name</Label>
              <Input
                id="git-repo-name"
                placeholder="acme/devflow-api"
                {...register("repoFullName")}
              />
              {errors.repoFullName && (
                <p className="text-xs text-destructive">{errors.repoFullName.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="git-repo-url">Repository URL</Label>
              <Input
                id="git-repo-url"
                placeholder="https://github.com/acme/devflow-api"
                {...register("repoUrl")}
              />
              {errors.repoUrl && (
                <p className="text-xs text-destructive">{errors.repoUrl.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="git-default-branch">Default Branch</Label>
              <Input
                id="git-default-branch"
                placeholder="main"
                {...register("defaultBranch")}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
                disabled={isSubmitting || connectMutation.isPending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting || connectMutation.isPending}>
                {(isSubmitting || connectMutation.isPending) && (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                )}
                Connect Repository
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Card>
  )
}
