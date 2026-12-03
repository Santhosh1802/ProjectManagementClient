import { useEffect } from "react"
import { useForm, Controller, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { CalendarClock, Headphones, Loader2, Video } from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { useProjectsQuery } from "@/features/projects/hooks/useProjectsQuery"
import { useCreateMeetingMutation } from "../hooks/useMeetingsQuery"
import {
  createMeetingSchema,
  type CreateMeetingFormValues,
} from "../schemas/meetings.schema"
import type { Meeting, MeetingMode } from "../types/meetings.types"

interface CreateMeetingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  defaultMode?: MeetingMode
  defaultInstant?: boolean
  defaultProjectId?: string
  defaultChatChannelId?: string
  onCreated?: (meeting: Meeting) => void
}

export function CreateMeetingDialog({
  open,
  onOpenChange,
  defaultMode = "VIDEO",
  defaultInstant = true,
  defaultProjectId,
  defaultChatChannelId,
  onCreated,
}: CreateMeetingDialogProps) {
  const { data: projectsPage } = useProjectsQuery()
  const projects = projectsPage?.content ?? []
  const createMutation = useCreateMeetingMutation()

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateMeetingFormValues>({
    resolver: zodResolver(createMeetingSchema),
    defaultValues: {
      title: "",
      description: "",
      mode: defaultMode,
      instant: defaultInstant,
      projectId: defaultProjectId ?? "__none__",
      scheduledStartAt: "",
      scheduledEndAt: "",
    },
  })

  const instant = useWatch({ control, name: "instant" })
  const mode = useWatch({ control, name: "mode" })

  useEffect(() => {
    if (open) {
      reset({
        title: "",
        description: "",
        mode: defaultMode,
        instant: defaultInstant,
        projectId: defaultProjectId ?? "__none__",
        scheduledStartAt: "",
        scheduledEndAt: "",
      })
    }
  }, [open, defaultMode, defaultInstant, defaultProjectId, reset])

  const onSubmit = async (values: CreateMeetingFormValues) => {
    try {
      const created = await createMutation.mutateAsync({
        title: values.title,
        description: values.description || undefined,
        mode: values.mode,
        instant: values.instant,
        projectId:
          values.projectId && values.projectId !== "__none__"
            ? values.projectId
            : undefined,
        chatChannelId: defaultChatChannelId,
        scheduledStartAt:
          !values.instant && values.scheduledStartAt
            ? new Date(values.scheduledStartAt).toISOString()
            : undefined,
        scheduledEndAt:
          !values.instant && values.scheduledEndAt
            ? new Date(values.scheduledEndAt).toISOString()
            : undefined,
      })
      toast.add({
        title: values.instant ? "Meeting room started!" : "Meeting scheduled successfully",
        type: "success",
      })
      reset()
      onOpenChange(false)
      onCreated?.(created)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to create meeting"),
        type: "error",
      })
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            {mode === "AUDIO_ONLY" ? (
              <Headphones className="h-5 w-5 text-primary" />
            ) : (
              <Video className="h-5 w-5 text-primary" />
            )}
            {instant ? "Start New Meeting" : "Schedule Meeting"}
          </DialogTitle>
          <DialogDescription>
            Launch an audio-only huddle or a full audio+video meeting with screen sharing and
            live meeting notes.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="meeting-title">Title</Label>
            <Input
              id="meeting-title"
              placeholder="e.g., Sprint Planning or Quick Design Huddle"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label>Call Mode</Label>
              <Controller
                control={control}
                name="mode"
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(v) => {
                      if (v) field.onChange(v)
                    }}
                  >
                    <SelectTrigger aria-label="Call mode" className="w-full min-w-0">
                      <SelectValue>
                        {field.value === "AUDIO_ONLY"
                          ? "Audio-Only Huddle"
                          : "Audio + Video"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="VIDEO">Audio + Video</SelectItem>
                      <SelectItem value="AUDIO_ONLY">Audio-Only Huddle</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="min-w-0 space-y-1.5">
              <Label>Link Project (optional)</Label>
              <Controller
                control={control}
                name="projectId"
                render={({ field }) => {
                  const currentVal = field.value ?? "__none__"
                  const selectedProjectLabel =
                    currentVal === "__none__"
                      ? "Workspace-wide"
                      : projects.find((p) => p.id === currentVal)?.name ?? "Workspace-wide"
                  return (
                    <Select
                      value={currentVal}
                      onValueChange={(v) => {
                        if (v) field.onChange(v)
                      }}
                    >
                      <SelectTrigger aria-label="Link project" className="w-full min-w-0">
                        <SelectValue placeholder="Workspace-wide">
                          {selectedProjectLabel}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Workspace-wide</SelectItem>
                        {projects.map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )
                }}
              />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-3 py-2.5">
            <div className="min-w-0 pr-3">
              <p className="text-sm font-medium">Start immediately</p>
              <p className="text-xs text-muted-foreground">
                Toggle off to schedule a future meeting time
              </p>
            </div>
            <Controller
              control={control}
              name="instant"
              render={({ field }) => (
                <Checkbox
                  aria-label="Start immediately"
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              )}
            />
          </div>

          {!instant && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="meeting-start" className="flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" />
                  Start Time
                </Label>
                <Input
                  id="meeting-start"
                  type="datetime-local"
                  {...register("scheduledStartAt")}
                />
                {errors.scheduledStartAt && (
                  <p className="text-xs text-destructive">
                    {errors.scheduledStartAt.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="meeting-end">End Time (optional)</Label>
                <Input
                  id="meeting-end"
                  type="datetime-local"
                  {...register("scheduledEndAt")}
                />
              </div>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="meeting-description">Agenda / Description (optional)</Label>
            <Textarea
              id="meeting-description"
              rows={2}
              placeholder="Topics to cover..."
              {...register("description")}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting || createMutation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting || createMutation.isPending}>
              {(isSubmitting || createMutation.isPending) && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              {instant ? "Start & Enter Lobby" : "Schedule Meeting"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
