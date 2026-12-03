import { useEffect } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Loader2, SlidersHorizontal } from "lucide-react"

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
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { useUpdateMemberCapacityMutation } from "../hooks/useTimeTrackingQuery"
import {
  memberCapacitySchema,
  type MemberCapacityFormValues,
} from "../schemas/timetracking.schema"

interface MemberCapacityDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  projectId: string
  userId: string
  memberName: string
  currentWeeklyCapacityHours?: number
  currentHourlyRate?: number | null
  budgetCurrency?: string
}

export function MemberCapacityDialog({
  open,
  onOpenChange,
  projectId,
  userId,
  memberName,
  currentWeeklyCapacityHours = 40,
  currentHourlyRate = null,
  budgetCurrency = "USD",
}: MemberCapacityDialogProps) {
  const updateMutation = useUpdateMemberCapacityMutation(projectId)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<MemberCapacityFormValues>({
    resolver: zodResolver(memberCapacitySchema),
    mode: "onBlur",
    defaultValues: {
      weeklyCapacityHours: String(currentWeeklyCapacityHours),
      hourlyRate:
        currentHourlyRate != null ? String(currentHourlyRate) : "",
    },
  })

  useEffect(() => {
    if (!open) return
    reset({
      weeklyCapacityHours: String(currentWeeklyCapacityHours),
      hourlyRate:
        currentHourlyRate != null ? String(currentHourlyRate) : "",
    })
  }, [open, currentWeeklyCapacityHours, currentHourlyRate, reset])

  const onSubmit = async (values: MemberCapacityFormValues) => {
    const capacity = Number(values.weeklyCapacityHours)
    const parsedRate = values.hourlyRate?.trim()
      ? Number(values.hourlyRate.trim())
      : null

    try {
      await updateMutation.mutateAsync({
        userId,
        data: {
          weeklyCapacityHours: capacity,
          hourlyRate: parsedRate,
          clearHourlyRate: parsedRate === null && currentHourlyRate != null,
        },
      })
      toast.add({
        type: "success",
        title: "Capacity updated",
        description: `Updated weekly capacity for ${memberName} to ${capacity}h/wk.`,
      })
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to update capacity",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || updateMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="size-4 text-primary" />
            <DialogTitle>Edit Capacity &amp; Rate</DialogTitle>
          </div>
          <DialogDescription>
            Configure weekly availability and optional billable hourly rate override for{" "}
            <span className="font-medium text-foreground">{memberName}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          <div className="space-y-1.5">
            <label
              htmlFor="member-weekly-capacity"
              className="text-sm font-medium"
            >
              Weekly capacity (hours/week) <span className="text-destructive">*</span>
            </label>
            <Input
              id="member-weekly-capacity"
              type="number"
              step="0.5"
              min="0"
              max="168"
              disabled={isBusy}
              {...register("weeklyCapacityHours")}
            />
            {errors.weeklyCapacityHours && (
              <p className="text-xs text-destructive">
                {errors.weeklyCapacityHours.message}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="member-hourly-rate"
              className="text-sm font-medium"
            >
              Hourly rate override ({budgetCurrency}, optional)
            </label>
            <Input
              id="member-hourly-rate"
              type="number"
              step="0.01"
              min="0"
              placeholder="Leave blank to use project default rate"
              disabled={isBusy}
              {...register("hourlyRate")}
            />
            <p className="text-[11px] text-muted-foreground">
              Used for labor cost burn when this member logs billable time.
            </p>
            {errors.hourlyRate && (
              <p className="text-xs text-destructive">
                {errors.hourlyRate.message}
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
              <span>Save Capacity</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
