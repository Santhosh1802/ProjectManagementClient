import { useEffect, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  BellRing,
  Calendar,
  Copy,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  Webhook,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "@/components/ui/toast"
import { API } from "@/config/config"
import { getApiErrorMessage } from "@/lib/apiError"
import {
  useCalendarFeedTokenQuery,
  useCreateWebhookMutation,
  useDeleteWebhookMutation,
  useReminderPolicyQuery,
  useRotateCalendarFeedTokenMutation,
  useTestWebhookMutation,
  useTriggerReminderSweepMutation,
  useUpdateReminderPolicyMutation,
  useUpdateWebhookMutation,
  useWorkspaceWebhooksQuery,
} from "../hooks/useIntegrationsQuery"
import {
  WEBHOOK_PROVIDERS,
  createWebhookSchema,
  reminderPolicySchema,
  type CreateWebhookFormValues,
  type ReminderPolicyFormValues,
} from "../schemas/integrations.schema"
import type { WebhookProvider } from "../types/integrations.types"

const EVENT_CHOICES = [
  "TASK_CREATED",
  "TASK_STATUS_CHANGED",
  "TASK_DUE_SOON",
  "TASK_OVERDUE",
] as const

function formatProviderName(provider: WebhookProvider): string {
  switch (provider) {
    case "SLACK":
      return "Slack"
    case "MICROSOFT_TEAMS":
      return "Microsoft Teams"
    default:
      return "Custom Webhook"
  }
}

/* ============================================================
   Create Webhook Dialog
   ============================================================ */
function CreateWebhookDialog({
  open,
  onOpenChange,
  workspaceId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  workspaceId: string
}) {
  const createMutation = useCreateWebhookMutation(workspaceId)
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateWebhookFormValues>({
    resolver: zodResolver(createWebhookSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      provider: "SLACK",
      targetUrl: "",
      eventTypes: ["TASK_CREATED", "TASK_STATUS_CHANGED", "TASK_OVERDUE"],
      active: true,
    },
  })

  const onSubmit = async (values: CreateWebhookFormValues) => {
    try {
      await createMutation.mutateAsync({
        name: values.name.trim(),
        provider: values.provider,
        targetUrl: values.targetUrl.trim(),
        eventTypes: values.eventTypes,
        active: values.active,
      })
      toast.add({
        type: "success",
        title: "Webhook connected",
        description: `Created signed webhook "${values.name.trim()}".`,
      })
      reset()
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to create webhook",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || createMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Webhook className="size-4 text-primary" />
            <DialogTitle>Add Outbound Webhook</DialogTitle>
          </div>
          <DialogDescription>
            Connect Slack, Microsoft Teams, or a custom HTTPS endpoint with HMAC-SHA256 signing.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="wh-name" className="text-sm font-medium">
              Connector Name <span className="text-destructive">*</span>
            </label>
            <Input
              id="wh-name"
              placeholder="e.g. #engineering-alerts"
              maxLength={120}
              disabled={isBusy}
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wh-provider" className="text-sm font-medium">
              Provider
            </label>
            <Controller
              name="provider"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => val && field.onChange(val)}
                  disabled={isBusy}
                >
                  <SelectTrigger id="wh-provider" className="w-full">
                    <SelectValue>{formatProviderName(field.value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {WEBHOOK_PROVIDERS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {formatProviderName(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="wh-url" className="text-sm font-medium">
              Target Webhook URL <span className="text-destructive">*</span>
            </label>
            <Input
              id="wh-url"
              type="url"
              placeholder="https://hooks.slack.com/services/..."
              disabled={isBusy}
              {...register("targetUrl")}
            />
            {errors.targetUrl && (
              <p className="text-xs text-destructive">
                {errors.targetUrl.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <span className="text-sm font-medium">Subscribed Events</span>
            <Controller
              name="eventTypes"
              control={control}
              render={({ field }) => (
                <div className="grid grid-cols-2 gap-2">
                  {EVENT_CHOICES.map((evt) => {
                    const checked = field.value.includes(evt)
                    return (
                      <label
                        key={evt}
                        className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-xs"
                      >
                        <Checkbox
                          checked={checked}
                          disabled={isBusy}
                          onCheckedChange={(next) => {
                            if (next) {
                              field.onChange([...field.value, evt])
                            } else {
                              field.onChange(
                                field.value.filter((item) => item !== evt)
                              )
                            }
                          }}
                        />
                        <span className="truncate">{evt}</span>
                      </label>
                    )
                  })}
                </div>
              )}
            />
            {errors.eventTypes && (
              <p className="text-xs text-destructive">
                {errors.eventTypes.message}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy} className="gap-2">
              {isBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Create Webhook</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/* ============================================================
   Main Workspace Integrations Tab
   ============================================================ */
interface WorkspaceIntegrationsTabProps {
  workspaceId: string
  canManage: boolean
}

export function WorkspaceIntegrationsTab({
  workspaceId,
  canManage,
}: WorkspaceIntegrationsTabProps) {
  const [webhookDialogOpen, setWebhookDialogOpen] = useState(false)

  const { data: webhooks = [], isLoading: webhooksLoading } =
    useWorkspaceWebhooksQuery(workspaceId, Boolean(workspaceId))
  const { data: reminderPolicy, isLoading: policyLoading } =
    useReminderPolicyQuery(workspaceId, Boolean(workspaceId))
  const { data: calendarFeed, isLoading: feedLoading } =
    useCalendarFeedTokenQuery(true)

  const updateWebhookMutation = useUpdateWebhookMutation(workspaceId)
  const deleteWebhookMutation = useDeleteWebhookMutation(workspaceId)
  const testWebhookMutation = useTestWebhookMutation(workspaceId)
  const updatePolicyMutation = useUpdateReminderPolicyMutation(workspaceId)
  const runSweepMutation = useTriggerReminderSweepMutation(workspaceId)
  const rotateFeedMutation = useRotateCalendarFeedTokenMutation()

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReminderPolicyFormValues>({
    resolver: zodResolver(reminderPolicySchema),
    mode: "onBlur",
    defaultValues: {
      dueSoonEnabled: true,
      dueSoonHoursBefore: "24",
      overdueEscalationEnabled: true,
      dailyDigestEnabled: false,
      digestHourUtc: "9",
    },
  })

  useEffect(() => {
    if (!reminderPolicy) return
    reset({
      dueSoonEnabled: reminderPolicy.dueSoonEnabled,
      dueSoonHoursBefore: String(reminderPolicy.dueSoonHoursBefore),
      overdueEscalationEnabled: reminderPolicy.overdueEscalationEnabled,
      dailyDigestEnabled: reminderPolicy.dailyDigestEnabled,
      digestHourUtc: String(reminderPolicy.digestHourUtc),
    })
  }, [reminderPolicy, reset])

  const handleSavePolicy = async (values: ReminderPolicyFormValues) => {
    try {
      await updatePolicyMutation.mutateAsync({
        dueSoonEnabled: values.dueSoonEnabled,
        dueSoonHoursBefore: Number(values.dueSoonHoursBefore),
        overdueEscalationEnabled: values.overdueEscalationEnabled,
        dailyDigestEnabled: values.dailyDigestEnabled,
        digestHourUtc: Number(values.digestHourUtc),
      })
      toast.add({
        type: "success",
        title: "Reminder policy saved",
        description: "Updated scheduled due-date reminder and escalation rules.",
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to save reminder policy",
        description: getApiErrorMessage(err),
      })
    }
  }

  const handleRunSweepNow = async () => {
    try {
      const result = await runSweepMutation.mutateAsync()
      toast.add({
        type: "success",
        title: "Reminder sweep completed",
        description: `Detected ${result.dueSoonCount} due-soon and ${result.overdueCount} overdue tasks (${result.webhooksDispatched} webhook(s) notified).`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Sweep failed",
        description: getApiErrorMessage(err),
      })
    }
  }

  const handleTestWebhook = async (webhookId: string, name: string) => {
    try {
      const log = await testWebhookMutation.mutateAsync(webhookId)
      toast.add({
        type: log.status === "SUCCESS" ? "success" : "warning",
        title:
          log.status === "SUCCESS"
            ? `Test ping delivered to "${name}"`
            : `Test ping returned ${log.httpStatus ?? "error"}`,
        description: `${log.responseSnippet ?? ""} (${log.latencyMs ?? 0} ms)`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Webhook test failed",
        description: getApiErrorMessage(err),
      })
    }
  }

  const apiBase = API.replace(/\/api\/?$/, "")
  const fullIcsUrl = calendarFeed ? `${apiBase}${calendarFeed.feedPath}` : ""

  const handleCopyFeedUrl = async () => {
    if (!fullIcsUrl) return
    try {
      await navigator.clipboard.writeText(fullIcsUrl)
      toast.add({
        type: "success",
        title: "Calendar feed URL copied",
        description:
          "Paste into Google Calendar, Outlook, or Apple Calendar to subscribe.",
      })
    } catch {
      toast.add({
        type: "warning",
        title: "Copy failed",
        description: "Please copy the URL manually from the input field.",
      })
    }
  }

  return (
    <div className="space-y-6 min-w-0">
      {/* 1. Outbound Webhooks & Slack / Teams Connectors */}
      <Card className="min-w-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <Webhook className="size-4 text-primary shrink-0" />
              Outbound Webhooks &amp; Slack / Teams Connectors
            </CardTitle>
            <CardDescription className="text-xs">
              Deliver HMAC-SHA256 signed workspace events to Slack, Microsoft Teams, or custom endpoints.
            </CardDescription>
          </div>
          {canManage && (
            <Button
              type="button"
              size="sm"
              onClick={() => setWebhookDialogOpen(true)}
              className="gap-1.5 shrink-0"
            >
              <Plus className="size-3.5" />
              <span>Add Webhook</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {webhooksLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : webhooks.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
              No outbound webhooks configured yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className="flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between min-w-0"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">
                        {wh.name}
                      </span>
                      <Badge variant="outline" className="text-[10px]">
                        {formatProviderName(wh.provider)}
                      </Badge>
                      <Badge
                        variant={wh.active ? "secondary" : "outline"}
                        className="text-[10px]"
                      >
                        {wh.active ? "Active" : "Paused"}
                      </Badge>
                    </div>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      {wh.targetUrl}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Secret: <span className="font-mono">{wh.signingSecretPreview}</span> · Events:{" "}
                      {wh.eventTypes.join(", ")}
                    </p>
                  </div>

                  {canManage && (
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={testWebhookMutation.isPending}
                        onClick={() => void handleTestWebhook(wh.id, wh.name)}
                        className="h-7 gap-1 text-xs"
                      >
                        <Send className="size-3" />
                        <span>Test</span>
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={updateWebhookMutation.isPending}
                        onClick={() =>
                          updateWebhookMutation.mutate({
                            webhookId: wh.id,
                            data: { active: !wh.active },
                          })
                        }
                        className="h-7 text-xs"
                      >
                        {wh.active ? "Pause" : "Resume"}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        disabled={deleteWebhookMutation.isPending}
                        onClick={() => deleteWebhookMutation.mutate(wh.id)}
                        className="size-7 text-muted-foreground hover:text-destructive"
                        aria-label={`Delete webhook ${wh.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 2. Scheduled Reminders & Overdue Escalations */}
      <Card className="min-w-0">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <BellRing className="size-4 text-primary shrink-0" />
              Scheduled Reminders &amp; Overdue Escalations
            </CardTitle>
            <CardDescription className="text-xs">
              Configure automated due-soon reminders, overdue escalations, and daily digests.
            </CardDescription>
          </div>
          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={runSweepMutation.isPending}
              onClick={() => void handleRunSweepNow()}
              className="gap-1.5 shrink-0"
            >
              {runSweepMutation.isPending ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Play className="size-3.5" />
              )}
              <span>Run Sweep Now</span>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {policyLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : (
            <form
              onSubmit={handleSubmit(handleSavePolicy)}
              className="space-y-4"
              noValidate
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <Controller
                      name="dueSoonEnabled"
                      control={control}
                      render={({ field }) => (
                        <Checkbox
                          id="rem-due-soon"
                          checked={field.value}
                          disabled={!canManage || isSubmitting}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                        />
                      )}
                    />
                    <label
                      htmlFor="rem-due-soon"
                      className="cursor-pointer text-sm font-medium"
                    >
                      Due-Soon Reminders
                    </label>
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="rem-hours"
                      className="text-xs text-muted-foreground"
                    >
                      Notify hours before deadline (1–168)
                    </label>
                    <Input
                      id="rem-hours"
                      type="number"
                      min={1}
                      max={168}
                      disabled={!canManage || isSubmitting}
                      {...register("dueSoonHoursBefore")}
                    />
                    {errors.dueSoonHoursBefore && (
                      <p className="text-xs text-destructive">
                        {errors.dueSoonHoursBefore.message}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <Controller
                      name="overdueEscalationEnabled"
                      control={control}
                      render={({ field }) => (
                        <Checkbox
                          id="rem-overdue"
                          checked={field.value}
                          disabled={!canManage || isSubmitting}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                        />
                      )}
                    />
                    <label
                      htmlFor="rem-overdue"
                      className="cursor-pointer text-sm font-medium"
                    >
                      Overdue Task Escalations
                    </label>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Controller
                      name="dailyDigestEnabled"
                      control={control}
                      render={({ field }) => (
                        <Checkbox
                          id="rem-digest"
                          checked={field.value}
                          disabled={!canManage || isSubmitting}
                          onCheckedChange={(v) => field.onChange(Boolean(v))}
                        />
                      )}
                    />
                    <label
                      htmlFor="rem-digest"
                      className="cursor-pointer text-sm font-medium"
                    >
                      Daily Email Digest (UTC hour)
                    </label>
                  </div>
                  <Input
                    id="rem-digest-hour"
                    type="number"
                    min={0}
                    max={23}
                    disabled={!canManage || isSubmitting}
                    {...register("digestHourUtc")}
                  />
                  {errors.digestHourUtc && (
                    <p className="text-xs text-destructive">
                      {errors.digestHourUtc.message}
                    </p>
                  )}
                </div>
              </div>

              {canManage && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-muted-foreground">
                    {reminderPolicy?.lastRunAt
                      ? `Last sweep: ${new Date(reminderPolicy.lastRunAt).toLocaleString()}`
                      : "No sweep executed yet"}
                  </span>
                  <Button
                    type="submit"
                    size="sm"
                    disabled={isSubmitting || updatePolicyMutation.isPending}
                    className="gap-1.5"
                  >
                    {(isSubmitting || updatePolicyMutation.isPending) && (
                      <Loader2 className="size-3.5 animate-spin" />
                    )}
                    <span>Save Reminder Policy</span>
                  </Button>
                </div>
              )}
            </form>
          )}
        </CardContent>
      </Card>

      {/* 3. Subscribable iCal (.ics) Calendar Feed */}
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Calendar className="size-4 text-primary shrink-0" />
            Subscribable iCal (.ics) Calendar Feed
          </CardTitle>
          <CardDescription className="text-xs">
            Subscribe to your assigned DevFlow tasks in Google Calendar, Microsoft Outlook, or Apple Calendar.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {feedLoading ? (
            <Skeleton className="h-12 w-full" />
          ) : (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <Input
                  readOnly
                  value={fullIcsUrl}
                  aria-label="iCal subscription URL"
                  className="font-mono text-xs flex-1 min-w-0"
                />
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void handleCopyFeedUrl()}
                    className="gap-1.5"
                  >
                    <Copy className="size-3.5" />
                    <span>Copy Link</span>
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={rotateFeedMutation.isPending}
                    onClick={() =>
                      rotateFeedMutation.mutate(
                        !(calendarFeed?.includeCompleted ?? false)
                      )
                    }
                    className="gap-1.5"
                  >
                    <RefreshCw className="size-3.5" />
                    <span>Rotate Token</span>
                  </Button>
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Keep this URL private. Rotating the token immediately invalidates the previous link.
              </p>
            </>
          )}
        </CardContent>
      </Card>

      {canManage && (
        <CreateWebhookDialog
          open={webhookDialogOpen}
          onOpenChange={setWebhookDialogOpen}
          workspaceId={workspaceId}
        />
      )}
    </div>
  )
}
