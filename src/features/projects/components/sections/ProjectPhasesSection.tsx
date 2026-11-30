import { useMemo, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  ArrowDown,
  ArrowUp,
  CalendarRange,
  Layers,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"

import DataPagination, { useClientPagination } from "@/components/common/DataPagination"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldError, FieldLabel } from "@/components/ui/field"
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
import {
  useCreateProjectPhaseMutation,
  useDeleteProjectPhaseMutation,
  useProjectPhasesQuery,
  useReorderProjectPhasesMutation,
  useUpdateProjectPhaseMutation,
} from "@/features/projects/hooks/useProjectPhasesQuery"
import {
  phaseSchema,
  type PhaseFormValues,
} from "@/features/projects/schemas/phase.schema"
import type {
  PhaseStatus,
  ProjectPhase,
} from "@/features/projects/types/phase.types"
import { getApiErrorMessage } from "@/lib/apiError"
import { cn } from "@/lib/utils"

interface ProjectPhasesSectionProps {
  projectId: string
  projectStartDate?: string | null
  projectDueDate?: string | null
  canManage: boolean
}

const PHASE_COLOR_SWATCHES = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#8b5cf6",
  "#ec4899",
  "#64748b",
] as const

const STATUS_BADGE_MAP: Record<
  PhaseStatus,
  { label: string; className: string }
> = {
  PLANNED: {
    label: "Planned",
    className: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
  },
  ACTIVE: {
    label: "Active",
    className: "bg-primary/10 text-primary border-primary/20",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-destructive/10 text-destructive border-destructive/20",
  },
}

function isoToDateInput(iso?: string | null): string {
  if (!iso) return ""
  return iso.slice(0, 10)
}

function dateInputToIso(value?: string): string | null {
  if (!value || !value.trim()) return null
  const datePart = value.trim().split(" ")[0]
  const parsed = new Date(`${datePart}T00:00:00.000Z`)
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString()
}

function formatShortDate(iso?: string | null): string {
  if (!iso) return ""
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ""
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(d)
}

/**
 * Manages project phases / sprints with creation, editing, color swatches,
 * completion progress, ordering, and deletion.
 */
export default function ProjectPhasesSection({
  projectId,
  projectStartDate,
  projectDueDate,
  canManage,
}: ProjectPhasesSectionProps) {
  const [modalOpen, setModalOpen] = useState(false)
  const [editingPhase, setEditingPhase] = useState<ProjectPhase | null>(null)
  const [phaseToDelete, setPhaseToDelete] = useState<ProjectPhase | null>(null)

  const { data: phases = [], isLoading } = useProjectPhasesQuery(projectId)
  const createMutation = useCreateProjectPhaseMutation(projectId)
  const updateMutation = useUpdateProjectPhaseMutation(projectId)
  const reorderMutation = useReorderProjectPhasesMutation(projectId)
  const deleteMutation = useDeleteProjectPhaseMutation(projectId)

  const pagination = useClientPagination(phases, 6)

  const {
    register,
    control,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<PhaseFormValues>({
    resolver: zodResolver(phaseSchema),
    defaultValues: {
      name: "",
      description: "",
      status: "PLANNED",
      color: PHASE_COLOR_SWATCHES[0],
      startDate: "",
      endDate: "",
    },
  })

  const selectedColor = watch("color")
  const selectedStartDate = watch("startDate")
  const selectedEndDate = watch("endDate")

  const minBoundDate = useMemo(
    () => (projectStartDate ? projectStartDate.slice(0, 10) : undefined),
    [projectStartDate]
  )
  const maxBoundDate = useMemo(
    () => (projectDueDate ? projectDueDate.slice(0, 10) : undefined),
    [projectDueDate]
  )

  const openCreateModal = () => {
    setEditingPhase(null)
    reset({
      name: "",
      description: "",
      status: "PLANNED",
      color: PHASE_COLOR_SWATCHES[phases.length % PHASE_COLOR_SWATCHES.length],
      startDate: "",
      endDate: "",
    })
    setModalOpen(true)
  }

  const openEditModal = (phase: ProjectPhase) => {
    setEditingPhase(phase)
    reset({
      name: phase.name,
      description: phase.description ?? "",
      status: phase.status,
      color: phase.color || PHASE_COLOR_SWATCHES[0],
      startDate: isoToDateInput(phase.startDate),
      endDate: isoToDateInput(phase.endDate),
    })
    setModalOpen(true)
  }

  const onSubmit = async (values: PhaseFormValues) => {
    const startIso = dateInputToIso(values.startDate)
    const endIso = dateInputToIso(values.endDate)

    try {
      if (editingPhase) {
        await updateMutation.mutateAsync({
          phaseId: editingPhase.id,
          data: {
            name: values.name.trim(),
            description: values.description?.trim() ?? "",
            status: values.status,
            color: values.color.trim(),
            startDate: startIso,
            clearStartDate: !startIso && Boolean(editingPhase.startDate),
            endDate: endIso,
            clearEndDate: !endIso && Boolean(editingPhase.endDate),
          },
        })
        toast.add({
          type: "success",
          title: "Phase updated",
          description: `"${values.name.trim()}" saved successfully.`,
        })
      } else {
        await createMutation.mutateAsync({
          name: values.name.trim(),
          description: values.description?.trim() || undefined,
          status: values.status,
          color: values.color.trim(),
          startDate: startIso,
          endDate: endIso,
        })
        toast.add({
          type: "success",
          title: "Phase created",
          description: `"${values.name.trim()}" added to the project roadmap.`,
        })
      }
      setModalOpen(false)
    } catch (error) {
      toast.add({
        type: "error",
        title: editingPhase ? "Failed to update phase" : "Failed to create phase",
        description: getApiErrorMessage(error, "Please check phase inputs and try again."),
      })
    }
  }

  const handleMove = async (globalIndex: number, direction: -1 | 1) => {
    const targetIndex = globalIndex + direction
    if (targetIndex < 0 || targetIndex >= phases.length) return

    const reordered = [...phases]
    const [moved] = reordered.splice(globalIndex, 1)
    reordered.splice(targetIndex, 0, moved)

    try {
      await reorderMutation.mutateAsync(reordered.map((p) => p.id))
    } catch (error) {
      toast.add({
        type: "error",
        title: "Failed to reorder phases",
        description: getApiErrorMessage(error, "Please try again."),
      })
    }
  }

  const handleConfirmDelete = async () => {
    if (!phaseToDelete) return
    try {
      await deleteMutation.mutateAsync(phaseToDelete.id)
      toast.add({
        type: "success",
        title: "Phase deleted",
        description: `"${phaseToDelete.name}" removed. Associated tasks remain in the project.`,
      })
      setPhaseToDelete(null)
    } catch (error) {
      toast.add({
        type: "error",
        title: "Failed to delete phase",
        description: getApiErrorMessage(error, "Please try again."),
      })
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Layers className="size-4 text-primary" />
            <CardTitle className="text-base">Phases &amp; Sprints</CardTitle>
            {!isLoading && (
              <Badge variant="secondary" className="text-xs">
                {phases.length}
              </Badge>
            )}
          </div>
          <CardDescription>
            Organize milestones and workstreams into time-boxed project phases or sprints.
          </CardDescription>
        </div>

        {canManage && (
          <Button
            type="button"
            size="sm"
            onClick={openCreateModal}
            className="shrink-0 gap-1.5 self-start sm:self-center"
          >
            <Plus className="size-4" />
            <span>New Phase / Sprint</span>
          </Button>
        )}
      </CardHeader>

      <CardContent>
        {isLoading ? (
          <div className="space-y-2.5">
            <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
            <div className="h-16 animate-pulse rounded-lg bg-muted/60" />
          </div>
        ) : phases.length === 0 ? (
          <div className="rounded-lg border border-dashed p-6 text-center text-xs text-muted-foreground">
            No phases or sprints defined yet. Create phases to group tasks in the Gantt chart.
          </div>
        ) : (
          <div className="space-y-4">
            <ul className="divide-y rounded-lg border">
              {pagination.paginatedItems.map((phase) => {
                const globalIndex = phases.findIndex((p) => p.id === phase.id)
                const statusMeta = STATUS_BADGE_MAP[phase.status] ?? STATUS_BADGE_MAP.PLANNED
                const pct =
                  phase.taskCount > 0
                    ? Math.round((phase.completedTaskCount / phase.taskCount) * 100)
                    : 0
                const startLabel = formatShortDate(phase.startDate)
                const endLabel = formatShortDate(phase.endDate)

                return (
                  <li
                    key={phase.id}
                    className="flex flex-col gap-3 p-3.5 transition-colors hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-block size-3 shrink-0 rounded-full"
                          style={{ backgroundColor: phase.color || "#6366f1" }}
                          aria-hidden="true"
                        />
                        <span className="truncate font-semibold text-sm">
                          {phase.name}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn("text-[10px] font-medium", statusMeta.className)}
                        >
                          {statusMeta.label}
                        </Badge>
                      </div>

                      {phase.description && (
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          {phase.description}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarRange className="size-3.5" />
                          {startLabel || endLabel
                            ? `${startLabel || "TBD"} – ${endLabel || "TBD"}`
                            : "Dates unscheduled"}
                        </span>

                        <span>
                          {phase.completedTaskCount} / {phase.taskCount} tasks done ({pct}%)
                        </span>
                      </div>

                      {phase.taskCount > 0 && (
                        <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${pct}%`,
                              backgroundColor: phase.color || "#6366f1",
                            }}
                          />
                        </div>
                      )}
                    </div>

                    {canManage && (
                      <div className="flex shrink-0 items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          disabled={globalIndex <= 0 || reorderMutation.isPending}
                          aria-label={`Move "${phase.name}" up`}
                          title="Move up"
                          onClick={() => handleMove(globalIndex, -1)}
                        >
                          <ArrowUp className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          disabled={
                            globalIndex < 0 ||
                            globalIndex >= phases.length - 1 ||
                            reorderMutation.isPending
                          }
                          aria-label={`Move "${phase.name}" down`}
                          title="Move down"
                          onClick={() => handleMove(globalIndex, 1)}
                        >
                          <ArrowDown className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground"
                          aria-label={`Edit "${phase.name}"`}
                          title="Edit phase"
                          onClick={() => openEditModal(phase)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-8 text-muted-foreground hover:text-destructive"
                          aria-label={`Delete "${phase.name}"`}
                          title="Delete phase"
                          onClick={() => setPhaseToDelete(phase)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>

            {phases.length > 6 && (
              <DataPagination
                compact
                page={pagination.page}
                totalPages={pagination.totalPages}
                totalElements={pagination.totalElements}
                pageSize={pagination.pageSize}
                pageSizeOptions={[6, 12]}
                itemLabel="phases"
                onPageChange={pagination.setPage}
                onPageSizeChange={pagination.setPageSize}
              />
            )}
          </div>
        )}
      </CardContent>

      {/* Create / Edit Phase Dialog */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingPhase ? "Edit Phase / Sprint" : "Create Phase / Sprint"}
            </DialogTitle>
            <DialogDescription>
              Configure the phase timeframe, status, and highlight color for your Gantt timeline.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor="phase-name">Name</FieldLabel>
              <Input
                id="phase-name"
                placeholder="e.g. Sprint 1 — Discovery"
                disabled={isSubmitting}
                {...register("name")}
              />
              {errors.name && <FieldError errors={[errors.name]} />}
            </Field>

            <Field data-invalid={Boolean(errors.description)}>
              <FieldLabel htmlFor="phase-description">Description (optional)</FieldLabel>
              <Textarea
                id="phase-description"
                placeholder="Goals, deliverables, or sprint scope..."
                className="min-h-20 resize-y"
                disabled={isSubmitting}
                {...register("description")}
              />
              {errors.description && <FieldError errors={[errors.description]} />}
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <FieldLabel htmlFor="phase-status">Status</FieldLabel>
                <Controller
                  name="status"
                  control={control}
                  render={({ field }) => (
                    <Select
                      value={field.value}
                      onValueChange={(val) => val && field.onChange(val as PhaseStatus)}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger id="phase-status" className="w-full">
                        <SelectValue placeholder="Select status">
                          {STATUS_BADGE_MAP[field.value]?.label ?? field.value}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="PLANNED">Planned</SelectItem>
                        <SelectItem value="ACTIVE">Active</SelectItem>
                        <SelectItem value="COMPLETED">Completed</SelectItem>
                        <SelectItem value="CANCELLED">Cancelled</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>

              <Field data-invalid={Boolean(errors.color)}>
                <FieldLabel>Color</FieldLabel>
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  {PHASE_COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch}
                      type="button"
                      onClick={() => setValue("color", swatch, { shouldValidate: true })}
                      className={cn(
                        "size-6 rounded-full border-2 transition-transform",
                        selectedColor === swatch
                          ? "scale-110 border-foreground"
                          : "border-transparent hover:scale-105"
                      )}
                      style={{ backgroundColor: swatch }}
                      aria-label={`Select color ${swatch}`}
                    />
                  ))}
                </div>
                {errors.color && <FieldError errors={[errors.color]} />}
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.startDate)}>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>Start date</FieldLabel>
                  {selectedStartDate && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-[11px]"
                      onClick={() => setValue("startDate", "", { shouldValidate: true })}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <Controller
                  name="startDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      minDate={minBoundDate}
                      maxDate={maxBoundDate}
                      placeholder="Select start date"
                      disabled={isSubmitting}
                    />
                  )}
                />
                {errors.startDate && <FieldError errors={[errors.startDate]} />}
              </Field>

              <Field data-invalid={Boolean(errors.endDate)}>
                <div className="flex items-center justify-between gap-2">
                  <FieldLabel>End date</FieldLabel>
                  {selectedEndDate && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-6 px-1.5 text-[11px]"
                      onClick={() => setValue("endDate", "", { shouldValidate: true })}
                    >
                      Clear
                    </Button>
                  )}
                </div>
                <Controller
                  name="endDate"
                  control={control}
                  render={({ field }) => (
                    <DatePicker
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      minDate={minBoundDate}
                      maxDate={maxBoundDate}
                      placeholder="Select end date"
                      disabled={isSubmitting}
                    />
                  )}
                />
                {errors.endDate && <FieldError errors={[errors.endDate]} />}
              </Field>
            </div>

            <DialogFooter className="gap-2 sm:gap-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setModalOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={isSubmitting || createMutation.isPending || updateMutation.isPending}
              >
                {editingPhase ? "Save Changes" : "Create Phase"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Phase Confirmation */}
      <AlertDialog
        open={Boolean(phaseToDelete)}
        onOpenChange={(open) => {
          if (!open) setPhaseToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete phase?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete{" "}
              <span className="font-medium text-foreground">
                {phaseToDelete?.name}
              </span>
              ? Associated tasks will remain in this project as unassigned to any phase.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              disabled={deleteMutation.isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete Phase"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Card>
  )
}
