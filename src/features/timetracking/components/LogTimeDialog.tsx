import { useEffect } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Clock, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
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
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import {
  useLogManualTimeMutation,
  useUpdateTimeEntryMutation,
} from "../hooks/useTimeTrackingQuery"
import {
  logTimeSchema,
  type LogTimeFormValues,
} from "../schemas/timetracking.schema"
import type { TimeEntry } from "../types/timetracking.types"
import { formatDurationMinutes } from "../utils/timeFormat"

export interface TaskOption {
  id: string
  title: string
  projectName?: string
}

interface LogTimeDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  taskId?: string
  taskTitle?: string
  tasks?: TaskOption[]
  editingEntry?: TimeEntry | null
}

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10)
}

export function LogTimeDialog({
  open,
  onOpenChange,
  taskId,
  taskTitle,
  tasks = [],
  editingEntry = null,
}: LogTimeDialogProps) {
  const logMutation = useLogManualTimeMutation()
  const updateMutation = useUpdateTimeEntryMutation()
  const isEditing = Boolean(editingEntry)

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LogTimeFormValues>({
    resolver: zodResolver(logTimeSchema),
    mode: "onBlur",
    defaultValues: {
      taskId: editingEntry?.taskId ?? taskId ?? "",
      hours: editingEntry?.durationMinutes
        ? String(Math.floor(editingEntry.durationMinutes / 60))
        : "1",
      minutes: editingEntry?.durationMinutes
        ? String(editingEntry.durationMinutes % 60)
        : "0",
      date: editingEntry?.startedAt
        ? editingEntry.startedAt.slice(0, 10)
        : getTodayIso(),
      description: editingEntry?.description ?? "",
      billable: editingEntry ? editingEntry.billable : true,
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      taskId: editingEntry?.taskId ?? taskId ?? tasks[0]?.id ?? "",
      hours: editingEntry?.durationMinutes
        ? String(Math.floor(editingEntry.durationMinutes / 60))
        : "1",
      minutes: editingEntry?.durationMinutes
        ? String(editingEntry.durationMinutes % 60)
        : "0",
      date: editingEntry?.startedAt
        ? editingEntry.startedAt.slice(0, 10)
        : getTodayIso(),
      description: editingEntry?.description ?? "",
      billable: editingEntry ? editingEntry.billable : true,
    })
  }, [open, editingEntry, taskId, tasks, reset])

  const onSubmit = async (values: LogTimeFormValues) => {
    const h = values.hours ? Number(values.hours) : 0
    const m = values.minutes ? Number(values.minutes) : 0
    const totalMinutes = h * 60 + m
    const startedAt = values.date
      ? new Date(`${values.date}T09:00:00.000Z`).toISOString()
      : undefined

    try {
      if (isEditing && editingEntry) {
        await updateMutation.mutateAsync({
          entryId: editingEntry.id,
          data: {
            durationMinutes: totalMinutes,
            startedAt,
            description: values.description ?? "",
            billable: values.billable,
          },
        })
        toast.add({
          type: "success",
          title: "Time entry updated",
          description: `Updated log to ${formatDurationMinutes(totalMinutes)}.`,
        })
      } else {
        await logMutation.mutateAsync({
          taskId: values.taskId,
          durationMinutes: totalMinutes,
          startedAt,
          description: values.description || undefined,
          billable: values.billable,
        })
        toast.add({
          type: "success",
          title: "Time logged",
          description: `Logged ${formatDurationMinutes(totalMinutes)} successfully.`,
        })
      }
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: isEditing ? "Failed to update time entry" : "Failed to log time",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || logMutation.isPending || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Clock className="size-4 text-primary" />
            <DialogTitle>
              {isEditing ? "Edit Time Entry" : "Log Time"}
            </DialogTitle>
          </div>
          <DialogDescription>
            {taskTitle
              ? `Record time spent on "${taskTitle}".`
              : "Record time spent on a task for timesheets and project budgets."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          {!taskId && !isEditing && (
            <div className="space-y-1.5">
              <label htmlFor="log-time-task" className="text-sm font-medium">
                Task <span className="text-destructive">*</span>
              </label>
              <Controller
                name="taskId"
                control={control}
                render={({ field }) => {
                  const selected = tasks.find((t) => t.id === field.value)
                  return (
                    <Select
                      value={field.value}
                      onValueChange={(val) => val && field.onChange(val)}
                      disabled={isBusy}
                    >
                      <SelectTrigger id="log-time-task" className="w-full">
                        <SelectValue placeholder="Select a task">
                          {selected
                            ? selected.projectName
                              ? `${selected.title} (${selected.projectName})`
                              : selected.title
                            : "Select a task"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {tasks.map((t) => (
                          <SelectItem key={t.id} value={t.id}>
                            {t.projectName
                              ? `${t.title} (${t.projectName})`
                              : t.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )
                }}
              />
              {errors.taskId && (
                <p className="text-xs text-destructive">{errors.taskId.message}</p>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="log-time-hours" className="text-sm font-medium">
                Hours
              </label>
              <Input
                id="log-time-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                disabled={isBusy}
                {...register("hours")}
              />
              {errors.hours && (
                <p className="text-xs text-destructive">{errors.hours.message}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="log-time-minutes" className="text-sm font-medium">
                Minutes
              </label>
              <Input
                id="log-time-minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                disabled={isBusy}
                {...register("minutes")}
              />
              {errors.minutes && (
                <p className="text-xs text-destructive">{errors.minutes.message}</p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="log-time-date" className="text-sm font-medium">
              Date
            </label>
            <Input
              id="log-time-date"
              type="date"
              disabled={isBusy}
              {...register("date")}
            />
            {errors.date && (
              <p className="text-xs text-destructive">{errors.date.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="log-time-desc" className="text-sm font-medium">
              Work notes (optional)
            </label>
            <Textarea
              id="log-time-desc"
              placeholder="What did you work on?"
              className="min-h-20 resize-y"
              maxLength={500}
              disabled={isBusy}
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2.5 rounded-lg border bg-muted/20 p-2.5">
            <Controller
              name="billable"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="log-time-billable"
                  checked={field.value}
                  disabled={isBusy}
                  onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                />
              )}
            />
            <label
              htmlFor="log-time-billable"
              className="cursor-pointer text-sm font-medium"
            >
              Billable time (counts toward project labor burn)
            </label>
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
              <span>{isEditing ? "Save Changes" : "Log Time"}</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
