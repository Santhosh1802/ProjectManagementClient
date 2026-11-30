import { useMemo, useState } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  AlertTriangle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Columns3,
  Lock,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react"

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
import { Checkbox } from "@/components/ui/checkbox"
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
import type { TaskStatus } from "@/features/tasks/types/task.types"
import {
  useApplyWorkflowTemplateMutation,
  useCreateWorkflowColumnMutation,
  useDeleteWorkflowColumnMutation,
  useProjectWorkflowColumnsQuery,
  useReorderWorkflowColumnsMutation,
  useUpdateWorkflowColumnMutation,
} from "../hooks/useWorkflowColumnsQuery"
import {
  workflowColumnSchema,
  type WorkflowColumnFormValues,
} from "../schemas/workflowColumn.schema"
import type {
  WorkflowColumn,
  WorkflowTemplateType,
} from "../types/workflowColumn.types"
import { getApiErrorMessage } from "@/lib/apiError"
import { cn } from "@/lib/utils"

interface WorkflowColumnsConfigSectionProps {
  projectId: string
  canManage: boolean
  embedded?: boolean
}

const COLUMN_COLOR_SWATCHES = [
  "#64748b",
  "#0ea5e9",
  "#3b82f6",
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#f59e0b",
  "#10b981",
  "#ef4444",
] as const

const CATEGORY_META: Record<
  TaskStatus,
  { label: string; description: string; badgeClass: string; defaultColor: string }
> = {
  TODO: {
    label: "To Do (Backlog)",
    description: "Unstarted work items queued for execution",
    badgeClass: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20",
    defaultColor: "#64748b",
  },
  IN_PROGRESS: {
    label: "In Progress (Active)",
    description: "Active work, review, QA, or blocked stages",
    badgeClass: "bg-blue-500/10 text-blue-700 dark:text-blue-300 border-blue-500/25",
    defaultColor: "#3b82f6",
  },
  DONE: {
    label: "Completed (Done)",
    description: "Counts toward sprint/project completion and clears overdue status",
    badgeClass: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/25",
    defaultColor: "#10b981",
  },
  CANCELLED: {
    label: "Cancelled (Closed)",
    description: "Dropped or closed work excluded from overdue alerts",
    badgeClass: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20",
    defaultColor: "#ef4444",
  },
}

const TEMPLATE_PRESETS: Array<{
  id: WorkflowTemplateType
  title: string
  subtitle: string
  columnsSummary: string
}> = [
  {
    id: "STANDARD",
    title: "Standard 4-Stage",
    subtitle: "Clean default flow",
    columnsSummary: "To Do → In Progress → Completed → Cancelled",
  },
  {
    id: "SOFTWARE_DEV",
    title: "Software Engineering",
    subtitle: "Dev + Code Review + QA with WIP limits",
    columnsSummary:
      "Backlog → Ready (8) → In Progress (5) → Code Review (3 strict) → QA (4) → Completed → Cancelled",
  },
  {
    id: "PRODUCT_DISCOVERY",
    title: "Product Discovery",
    subtitle: "Research & prototyping pipeline",
    columnsSummary:
      "Opportunity Backlog → Discovery (4) → Prototyping (3 strict) → Validated → Parked",
  },
  {
    id: "LEAN_KANBAN",
    title: "Lean Kanban",
    subtitle: "Strict pull-based WIP discipline",
    columnsSummary:
      "To Do (10) → Doing (4 strict) → Blocked / Waiting (2) → Done → Cancelled",
  },
]

export default function WorkflowColumnsConfigSection({
  projectId,
  canManage,
  embedded = false,
}: WorkflowColumnsConfigSectionProps) {
  const [showArchived, setShowArchived] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingColumn, setEditingColumn] = useState<WorkflowColumn | null>(null)
  const [pendingTemplate, setPendingTemplate] =
    useState<WorkflowTemplateType | null>(null)

  const [pendingRemoval, setPendingRemoval] = useState<{
    mode: "archive" | "delete"
    column: WorkflowColumn
    fallbackColumnId: string
  } | null>(null)

  const { data: allColumns = [], isLoading } = useProjectWorkflowColumnsQuery(
    projectId,
    true
  )

  const createMutation = useCreateWorkflowColumnMutation(projectId)
  const updateMutation = useUpdateWorkflowColumnMutation(projectId)
  const reorderMutation = useReorderWorkflowColumnsMutation(projectId)
  const applyTemplateMutation = useApplyWorkflowTemplateMutation(projectId)
  const deleteMutation = useDeleteWorkflowColumnMutation(projectId)

  const activeColumns = useMemo(
    () => allColumns.filter((c) => !c.archived),
    [allColumns]
  )
  const archivedColumns = useMemo(
    () => allColumns.filter((c) => c.archived),
    [allColumns]
  )

  const {
    register,
    control,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<WorkflowColumnFormValues>({
    resolver: zodResolver(workflowColumnSchema),
    defaultValues: {
      name: "",
      description: "",
      statusCategory: "IN_PROGRESS",
      color: "#3b82f6",
      wipLimit: "",
      enforceWipLimit: false,
    },
  })

  const watchedColor = useWatch({ control, name: "color" })
  const watchedWipLimit = useWatch({ control, name: "wipLimit" })
  const watchedCategory = useWatch({ control, name: "statusCategory" })

  const openCreateModal = () => {
    setEditingColumn(null)
    reset({
      name: "",
      description: "",
      statusCategory: "IN_PROGRESS",
      color: "#3b82f6",
      wipLimit: "",
      enforceWipLimit: false,
    })
    setEditorOpen(true)
  }

  const openEditModal = (col: WorkflowColumn) => {
    setEditingColumn(col)
    reset({
      name: col.name,
      description: col.description ?? "",
      statusCategory: col.statusCategory,
      color: col.color || CATEGORY_META[col.statusCategory].defaultColor,
      wipLimit: col.wipLimit != null ? String(col.wipLimit) : "",
      enforceWipLimit: Boolean(col.enforceWipLimit),
    })
    setEditorOpen(true)
  }

  const onSubmitColumn = async (values: WorkflowColumnFormValues) => {
    const parsedWip =
      values.wipLimit && values.wipLimit.trim() !== ""
        ? Number(values.wipLimit.trim())
        : null

    try {
      if (editingColumn) {
        await updateMutation.mutateAsync({
          columnId: editingColumn.id,
          data: {
            name: values.name.trim(),
            description: values.description?.trim() || null,
            clearDescription:
              !values.description?.trim() && Boolean(editingColumn.description),
            statusCategory: values.statusCategory,
            color: values.color.trim(),
            wipLimit: parsedWip,
            clearWipLimit: parsedWip === null && editingColumn.wipLimit != null,
            enforceWipLimit: parsedWip !== null ? values.enforceWipLimit : false,
          },
        })
        toast.add({
          type: "success",
          title: "Workflow column updated",
          description: `"${values.name.trim()}" configuration saved.`,
        })
      } else {
        await createMutation.mutateAsync({
          name: values.name.trim(),
          description: values.description?.trim() || null,
          statusCategory: values.statusCategory,
          color: values.color.trim(),
          wipLimit: parsedWip,
          enforceWipLimit: parsedWip !== null ? values.enforceWipLimit : false,
        })
        toast.add({
          type: "success",
          title: "Workflow column created",
          description: `"${values.name.trim()}" added to the board.`,
        })
      }
      setEditorOpen(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: editingColumn ? "Failed to update column" : "Failed to create column",
        description: getApiErrorMessage(err, "Unable to save workflow column."),
      })
    }
  }

  const handleMove = async (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction
    if (nextIndex < 0 || nextIndex >= activeColumns.length) return

    const reordered = [...activeColumns]
    const [moved] = reordered.splice(index, 1)
    reordered.splice(nextIndex, 0, moved)

    try {
      await reorderMutation.mutateAsync(reordered.map((c) => c.id))
    } catch (err) {
      toast.add({
        type: "error",
        title: "Reorder failed",
        description: getApiErrorMessage(err, "Could not reorder workflow columns."),
      })
    }
  }

  const initiateArchiveOrDelete = (mode: "archive" | "delete", column: WorkflowColumn) => {
    const candidates = activeColumns.filter((c) => c.id !== column.id)
    const defaultTarget =
      candidates.find((c) => c.statusCategory === column.statusCategory)?.id ??
      candidates[0]?.id ??
      ""

    setPendingRemoval({
      mode,
      column,
      fallbackColumnId: defaultTarget,
    })
  }

  const handleConfirmRemoval = async () => {
    if (!pendingRemoval) return
    const { mode, column, fallbackColumnId } = pendingRemoval

    try {
      if (mode === "archive") {
        await updateMutation.mutateAsync({
          columnId: column.id,
          data: {
            archived: true,
            fallbackColumnId: column.taskCount > 0 ? fallbackColumnId || null : null,
          },
        })
        toast.add({
          type: "success",
          title: "Column archived",
          description: `"${column.name}" was archived.`,
        })
      } else {
        await deleteMutation.mutateAsync({
          columnId: column.id,
          fallbackColumnId:
            column.taskCount > 0 && fallbackColumnId ? fallbackColumnId : undefined,
        })
        toast.add({
          type: "success",
          title: "Column deleted",
          description: `"${column.name}" was removed from the workflow.`,
        })
      }
      setPendingRemoval(null)
    } catch (err) {
      toast.add({
        type: "error",
        title: mode === "archive" ? "Archive failed" : "Delete failed",
        description: getApiErrorMessage(err, `Failed to ${mode} column.`),
      })
    }
  }

  const handleRestoreArchived = async (column: WorkflowColumn) => {
    try {
      await updateMutation.mutateAsync({
        columnId: column.id,
        data: { archived: false },
      })
      toast.add({
        type: "success",
        title: "Column restored",
        description: `"${column.name}" is active on the Kanban board again.`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Restore failed",
        description: getApiErrorMessage(err, "Unable to restore column."),
      })
    }
  }

  const handleConfirmTemplate = async () => {
    if (!pendingTemplate) return
    try {
      await applyTemplateMutation.mutateAsync(pendingTemplate)
      const preset = TEMPLATE_PRESETS.find((t) => t.id === pendingTemplate)
      toast.add({
        type: "success",
        title: "Workflow template applied",
        description: `Applied "${preset?.title ?? pendingTemplate}" and mapped existing tasks seamlessly.`,
      })
      setPendingTemplate(null)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Template apply failed",
        description: getApiErrorMessage(err, "Unable to apply workflow template."),
      })
    }
  }

  const bodyContent = (
    <div className="space-y-5">
      {/* Preset Templates Bar */}
      {canManage && (
        <div className="rounded-xl border bg-muted/20 p-3.5">
          <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
            <Sparkles className="size-3.5 text-primary" />
            <span>Enterprise Workflow Templates</span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
            {TEMPLATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={applyTemplateMutation.isPending}
                onClick={() => setPendingTemplate(preset.id)}
                className="flex flex-col items-start gap-1 rounded-lg border bg-card p-2.5 text-left transition-colors hover:border-primary/50 hover:bg-primary/5 disabled:opacity-50"
              >
                <span className="text-xs font-semibold text-foreground">
                  {preset.title}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {preset.subtitle}
                </span>
                <span className="line-clamp-2 text-[10px] text-muted-foreground/80">
                  {preset.columnsSummary}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Active Columns List */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="h-16 animate-pulse rounded-lg border bg-muted/40"
            />
          ))}
        </div>
      ) : activeColumns.length === 0 ? (
        <div className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No active workflow columns configured.
        </div>
      ) : (
        <ul className="divide-y rounded-xl border bg-card" role="list">
          {activeColumns.map((col, idx) => {
            const catMeta = CATEGORY_META[col.statusCategory] ?? CATEGORY_META.TODO
            return (
              <li
                key={col.id}
                className="flex flex-col gap-3 p-3.5 transition-colors hover:bg-muted/25 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="inline-block size-3 shrink-0 rounded-full ring-2 ring-background"
                      style={{ backgroundColor: col.color || catMeta.defaultColor }}
                      aria-hidden="true"
                    />
                    <span className="truncate text-sm font-semibold text-foreground">
                      {col.name}
                    </span>
                    <Badge
                      variant="outline"
                      className={cn("text-[10px] font-medium", catMeta.badgeClass)}
                    >
                      {catMeta.label}
                    </Badge>

                    {col.wipLimit != null && (
                      <Badge
                        variant="outline"
                        className={cn(
                          "gap-1 text-[10px] font-medium",
                          col.wipExceeded
                            ? "border-destructive/40 bg-destructive/10 text-destructive"
                            : col.enforceWipLimit
                              ? "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                              : "bg-muted/60 text-muted-foreground"
                        )}
                      >
                        {col.enforceWipLimit && <Lock className="size-2.5" />}
                        {col.wipExceeded && <AlertTriangle className="size-2.5" />}
                        <span>
                          {col.enforceWipLimit ? "Strict WIP" : "Soft WIP"}:{" "}
                          {col.taskCount}/{col.wipLimit}
                        </span>
                      </Badge>
                    )}

                    <span className="text-xs text-muted-foreground">
                      {col.taskCount} {col.taskCount === 1 ? "task" : "tasks"}
                    </span>
                  </div>

                  {col.description && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {col.description}
                    </p>
                  )}
                </div>

                {canManage && (
                  <div className="flex shrink-0 items-center justify-end gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      disabled={idx === 0 || reorderMutation.isPending}
                      aria-label={`Move "${col.name}" left`}
                      title="Move earlier"
                      onClick={() => handleMove(idx, -1)}
                    >
                      <ArrowUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      disabled={
                        idx === activeColumns.length - 1 || reorderMutation.isPending
                      }
                      aria-label={`Move "${col.name}" right`}
                      title="Move later"
                      onClick={() => handleMove(idx, 1)}
                    >
                      <ArrowDown className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground"
                      aria-label={`Edit "${col.name}"`}
                      title="Edit column"
                      onClick={() => openEditModal(col)}
                    >
                      <Pencil className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-amber-600"
                      disabled={activeColumns.length <= 1}
                      aria-label={`Archive "${col.name}"`}
                      title="Archive column"
                      onClick={() => initiateArchiveOrDelete("archive", col)}
                    >
                      <Archive className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-muted-foreground hover:text-destructive"
                      disabled={activeColumns.length <= 1}
                      aria-label={`Delete "${col.name}"`}
                      title="Delete column"
                      onClick={() => initiateArchiveOrDelete("delete", col)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* Archived Columns Drawer/List */}
      {archivedColumns.length > 0 && (
        <div className="space-y-2.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
            onClick={() => setShowArchived((prev) => !prev)}
          >
            <Archive className="size-3.5" />
            <span>
              {showArchived ? "Hide" : "Show"} Archived Columns ({archivedColumns.length})
            </span>
          </Button>

          {showArchived && (
            <ul className="divide-y rounded-xl border border-dashed bg-muted/15" role="list">
              {archivedColumns.map((col) => {
                const catMeta = CATEGORY_META[col.statusCategory] ?? CATEGORY_META.TODO
                return (
                  <li
                    key={col.id}
                    className="flex flex-wrap items-center justify-between gap-3 p-3 opacity-85"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="inline-block size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: col.color || catMeta.defaultColor }}
                      />
                      <span className="truncate text-sm font-medium line-through">
                        {col.name}
                      </span>
                      <Badge variant="secondary" className="text-[10px]">
                        Archived
                      </Badge>
                    </div>
                    {canManage && (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 text-xs"
                          onClick={() => handleRestoreArchived(col)}
                        >
                          <ArchiveRestore className="size-3.5" />
                          Restore
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          className="size-7 text-muted-foreground hover:text-destructive"
                          aria-label={`Permanently delete "${col.name}"`}
                          onClick={() => initiateArchiveOrDelete("delete", col)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}

      {/* Create / Edit Column Modal */}
      <Dialog open={editorOpen} onOpenChange={setEditorOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editingColumn ? "Edit Workflow Column" : "Add Workflow Column"}
            </DialogTitle>
            <DialogDescription>
              Configure stage name, canonical lifecycle category, color, and WIP limit governance.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit(onSubmitColumn)} className="space-y-4">
            <Field data-invalid={Boolean(errors.name)}>
              <FieldLabel htmlFor="wf-col-name">Column Name</FieldLabel>
              <Input
                id="wf-col-name"
                placeholder="e.g. Code Review, QA Verification, Ready for Release"
                disabled={isSubmitting}
                {...register("name")}
              />
              {errors.name && <FieldError errors={[errors.name]} />}
            </Field>

            <Field data-invalid={Boolean(errors.description)}>
              <FieldLabel htmlFor="wf-col-desc">Stage Guidelines (optional)</FieldLabel>
              <Textarea
                id="wf-col-desc"
                placeholder="Entry/exit criteria for tasks in this column..."
                rows={2}
                disabled={isSubmitting}
                {...register("description")}
              />
              {errors.description && <FieldError errors={[errors.description]} />}
            </Field>

            <Field data-invalid={Boolean(errors.statusCategory)}>
              <FieldLabel htmlFor="wf-col-category">Lifecycle Status Category</FieldLabel>
              <Controller
                name="statusCategory"
                control={control}
                render={({ field }) => (
                  <Select
                    value={field.value}
                    onValueChange={(val) => {
                      if (!val) return
                      const nextCat = val as TaskStatus
                      field.onChange(nextCat)
                      if (!editingColumn) {
                        setValue("color", CATEGORY_META[nextCat].defaultColor, {
                          shouldValidate: true,
                        })
                      }
                    }}
                    disabled={isSubmitting}
                  >
                    <SelectTrigger id="wf-col-category" className="w-full">
                      <SelectValue placeholder="Select category">
                        {CATEGORY_META[field.value]?.label ?? field.value}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.keys(CATEGORY_META) as TaskStatus[]).map((cat) => (
                        <SelectItem key={cat} value={cat}>
                          <div className="flex flex-col">
                            <span className="font-medium">{CATEGORY_META[cat].label}</span>
                            <span className="text-[11px] text-muted-foreground">
                              {CATEGORY_META[cat].description}
                            </span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {CATEGORY_META[watchedCategory]?.description}
              </p>
              {errors.statusCategory && <FieldError errors={[errors.statusCategory]} />}
            </Field>

            <Field data-invalid={Boolean(errors.color)}>
              <FieldLabel>Column Accent Color</FieldLabel>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {COLUMN_COLOR_SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => setValue("color", swatch, { shouldValidate: true })}
                    className={cn(
                      "size-6 rounded-full border-2 transition-transform",
                      watchedColor === swatch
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

            <div className="grid gap-4 rounded-xl border bg-muted/20 p-3.5 sm:grid-cols-2">
              <Field data-invalid={Boolean(errors.wipLimit)}>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="wf-col-wip">WIP Limit (optional)</FieldLabel>
                  {watchedWipLimit && (
                    <button
                      type="button"
                      className="text-[11px] text-muted-foreground hover:text-foreground"
                      onClick={() => {
                        setValue("wipLimit", "", { shouldValidate: true })
                        setValue("enforceWipLimit", false)
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <Input
                  id="wf-col-wip"
                  type="number"
                  min={1}
                  max={500}
                  placeholder="Unlimited"
                  disabled={isSubmitting}
                  {...register("wipLimit")}
                />
                {errors.wipLimit && <FieldError errors={[errors.wipLimit]} />}
              </Field>

              <div className="flex flex-col justify-center gap-1.5 pt-1">
                <Controller
                  name="enforceWipLimit"
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs">
                      <Checkbox
                        checked={field.value && Boolean(watchedWipLimit?.trim())}
                        disabled={!watchedWipLimit?.trim() || isSubmitting}
                        onCheckedChange={(checked) => field.onChange(Boolean(checked))}
                      />
                      <span className="space-y-0.5">
                        <span className="block font-medium text-foreground">
                          Strict WIP enforcement
                        </span>
                        <span className="block text-[11px] text-muted-foreground">
                          Block moving new tasks into this column once capacity is reached.
                        </span>
                      </span>
                    </label>
                  )}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditorOpen(false)}
                disabled={isSubmitting}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isSubmitting}>
                {editingColumn ? "Save Changes" : "Create Column"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Safe Reassignment Confirmation Dialog for Archive / Delete */}
      <AlertDialog
        open={Boolean(pendingRemoval)}
        onOpenChange={(open) => !open && setPendingRemoval(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingRemoval?.mode === "archive"
                ? `Archive "${pendingRemoval.column.name}"?`
                : `Delete "${pendingRemoval?.column.name}"?`}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingRemoval && pendingRemoval.column.taskCount > 0
                ? `This column currently holds ${pendingRemoval.column.taskCount} task(s). Choose which active column they should move into.`
                : pendingRemoval?.mode === "archive"
                  ? "Archived columns are hidden from the Kanban board and can be restored anytime."
                  : "This workflow column will be permanently removed."}
            </AlertDialogDescription>
          </AlertDialogHeader>

          {pendingRemoval && pendingRemoval.column.taskCount > 0 && (
            <div className="space-y-2 py-2">
              <FieldLabel>Move existing tasks to</FieldLabel>
              <Select
                value={pendingRemoval.fallbackColumnId}
                onValueChange={(val) =>
                  val &&
                  setPendingRemoval((prev) =>
                    prev ? { ...prev, fallbackColumnId: val } : null
                  )
                }
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select target column">
                    {activeColumns.find((c) => c.id === pendingRemoval.fallbackColumnId)
                      ?.name ?? "Select target column"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {activeColumns
                    .filter((c) => c.id !== pendingRemoval.column.id)
                    .map((candidate) => (
                      <SelectItem key={candidate.id} value={candidate.id}>
                        {candidate.name} ({CATEGORY_META[candidate.statusCategory].label})
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmRemoval}
              className={
                pendingRemoval?.mode === "delete"
                  ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  : ""
              }
            >
              {pendingRemoval?.mode === "archive" ? "Archive Column" : "Delete Column"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Template Confirmation Dialog */}
      <AlertDialog
        open={Boolean(pendingTemplate)}
        onOpenChange={(open) => !open && setPendingTemplate(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apply Workflow Template?</AlertDialogTitle>
            <AlertDialogDescription>
              Applying the{" "}
              <strong>
                {TEMPLATE_PRESETS.find((t) => t.id === pendingTemplate)?.title}
              </strong>{" "}
              template will replace current board columns and automatically preserve and map
              all existing project tasks into the matching status category stages.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmTemplate}>
              Apply Template
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )

  if (embedded) {
    return (
      <div className="space-y-4">
        {canManage && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              {activeColumns.length} active{" "}
              {activeColumns.length === 1 ? "column" : "columns"}
            </p>
            <Button size="sm" onClick={openCreateModal} className="h-8 gap-1.5 text-xs">
              <Plus className="size-3.5" />
              Add Column
            </Button>
          </div>
        )}
        {bodyContent}
      </div>
    )
  }

  return (
    <Card>
      <CardHeader className="flex flex-col gap-3 border-b sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Columns3 className="size-4 text-primary" />
            <CardTitle className="text-base">Kanban Workflow &amp; WIP Governance</CardTitle>
            <Badge variant="outline" className="text-xs">
              {activeColumns.length} stages
            </Badge>
          </div>
          <CardDescription className="mt-1 text-xs">
            Customize board columns, map stages to canonical completion categories, and enforce soft or strict WIP limits.
          </CardDescription>
        </div>

        {canManage && (
          <Button size="sm" onClick={openCreateModal} className="h-8 gap-1.5 text-xs shrink-0">
            <Plus className="size-3.5" />
            Add Column
          </Button>
        )}
      </CardHeader>

      <CardContent className="pt-5">{bodyContent}</CardContent>
    </Card>
  )
}
