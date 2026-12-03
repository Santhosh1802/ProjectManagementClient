import { zodResolver } from "@hookform/resolvers/zod"
import { Diamond } from "lucide-react"
import { useEffect, useMemo, useRef } from "react"
import { Controller, useForm, useWatch } from "react-hook-form"
import { submitFormOnModEnter, toAriaKeyShortcuts } from "@/lib/keyboard"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DatePicker } from "@/components/ui/date-picker"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"

import AssigneeSelect from "@/features/tasks/components/create-task/AssigneeSelect"
import CoAssigneesMultiSelect from "@/features/tasks/components/create-task/CoAssigneesMultiSelect"
import ProjectSelect from "@/features/tasks/components/create-task/ProjectSelect"
import TaskDueDateTimePicker from "@/features/tasks/components/create-task/TaskDueDateTimePicker"
import TaskPrioritySelect from "@/features/tasks/components/create-task/TaskPrioritySelect"
import TaskStatusSelect from "@/features/tasks/components/create-task/TaskStatusSelect"

import { createTaskSchema } from "@/features/tasks/schemas/task.schema"
import type { CreateTaskFormValues } from "@/features/tasks/schemas/task.schema"
import type { Task, TaskStatus } from "@/features/tasks/types/task.types"
import { useProjectDetailQuery, useProjectMembersQuery } from "@/features/projects/hooks/useProjectsQuery"
import { useProjectPhasesQuery } from "@/features/projects/hooks/useProjectPhasesQuery"
import { useProjectWorkflowColumnsQuery } from "@/features/workflow/hooks/useWorkflowColumnsQuery"

interface CreateTaskFormProps {
  defaultProjectId?: string
  defaultStatus?: TaskStatus
  defaultColumnId?: string
  onCreated?: (task: Task) => void
  onCancel?: () => void

  projects?: Array<{
    id: string
    name: string
  }>

  projectsLoading?: boolean
  onProjectSearch?: (keyword: string) => void

  onSubmitTask?: (
    values: CreateTaskFormValues,
  ) => Promise<Task>
}

export default function CreateTaskForm({
  defaultProjectId,
  defaultStatus,
  defaultColumnId,
  onCreated,
  onCancel,
  projects = [],
  projectsLoading = false,
  onProjectSearch,
  onSubmitTask,
}: CreateTaskFormProps) {
  const form = useForm<CreateTaskFormValues>({
    resolver: zodResolver(createTaskSchema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: {
      title: "",
      description: "",
      taskStatus: defaultStatus ?? "TODO",
      taskPriority: "MEDIUM",
      projectId: defaultProjectId ?? "",
      assignedToId: "",
      assigneeIds: [],
      phaseId: "",
      workflowColumnId: defaultColumnId ?? "",
      milestone: false,
      estimatedHours: "",
      startDate: "",
      dueDate: "",
    },
  })

  const {
    formState: { isSubmitting, errors },
    reset,
    setValue,
    register,
    control,
  } = form

  const selectedProjectId = useWatch({
    control,
    name: "projectId",
  })

  const selectedPrimaryAssigneeId = useWatch({
    control,
    name: "assignedToId",
  })

  const selectedStartDate = useWatch({
    control,
    name: "startDate",
  })

  const selectedTaskStatus = useWatch({
    control,
    name: "taskStatus",
  })

  const prevProjectIdRef = useRef(selectedProjectId)

  // Fetch project members, project detail (owner), and project phases for the selected project
  const {
    data: projectDetail,
    isLoading: isProjectDetailLoading,
  } = useProjectDetailQuery(selectedProjectId, {
    enabled: Boolean(selectedProjectId),
  })

  const {
    data: membersData,
    isLoading: isMembersLoading,
  } = useProjectMembersQuery(
    { projectId: selectedProjectId || "", page: 0, size: 100 },
    { enabled: Boolean(selectedProjectId) }
  )

  const { data: projectPhases = [] } = useProjectPhasesQuery(selectedProjectId, {
    enabled: Boolean(selectedProjectId),
  })

  const { data: workflowColumns = [] } = useProjectWorkflowColumnsQuery(
    selectedProjectId,
    false,
    { enabled: Boolean(selectedProjectId) }
  )

  // Derive assignable users exclusively from the selected project (owner + members)
  const projectAssignees = useMemo(() => {
    if (!selectedProjectId) {
      return []
    }

    const memberMap = new Map<
      string,
      {
        id: string
        firstName: string
        lastName: string
        email: string
        isActive: boolean
      }
    >()

    // Add project owner
    if (projectDetail?.owner) {
      memberMap.set(projectDetail.owner.id, {
        id: projectDetail.owner.id,
        firstName: projectDetail.owner.firstName,
        lastName: projectDetail.owner.lastName,
        email: projectDetail.owner.email,
        isActive: true,
      })
    }

    // Add project members
    if (membersData?.content) {
      for (const m of membersData.content) {
        if (m.user && !memberMap.has(m.user.id)) {
          memberMap.set(m.user.id, {
            id: m.user.id,
            firstName: m.user.firstName,
            lastName: m.user.lastName,
            email: m.user.email,
            isActive: m.user.isActive ?? true,
          })
        }
      }
    }

    return Array.from(memberMap.values())
  }, [selectedProjectId, projectDetail, membersData])

  // Reset assignees, phase, and workflow column when selected project changes
  useEffect(() => {
    if (prevProjectIdRef.current !== selectedProjectId) {
      if (prevProjectIdRef.current) {
        setValue("assignedToId", "", { shouldValidate: false })
        setValue("assigneeIds", [], { shouldValidate: false })
        setValue("phaseId", "", { shouldValidate: false })
        setValue("workflowColumnId", "", { shouldValidate: false })
      }
      prevProjectIdRef.current = selectedProjectId
    }
  }, [selectedProjectId, setValue])

  useEffect(() => {
    if (!defaultProjectId) return

    setValue("projectId", defaultProjectId, {
      shouldValidate: true,
    })
  }, [defaultProjectId, setValue])

  useEffect(() => {
    if (!defaultStatus) return

    setValue("taskStatus", defaultStatus, {
      shouldValidate: true,
    })
  }, [defaultStatus, setValue])

  useEffect(() => {
    if (!defaultColumnId || workflowColumns.length === 0) return
    const matched = workflowColumns.find((c) => c.id === defaultColumnId)
    if (matched) {
      setValue("workflowColumnId", matched.id, { shouldValidate: true })
      setValue("taskStatus", matched.statusCategory, { shouldValidate: true })
    }
  }, [defaultColumnId, workflowColumns, setValue])

  const handleSubmit = async (
    values: CreateTaskFormValues,
  ) => {
    if (!onSubmitTask) return

    try {
      const task = await onSubmitTask(values)

      onCreated?.(task)

      reset({
        title: "",
        description: "",
        taskStatus: defaultStatus ?? "TODO",
        taskPriority: "MEDIUM",
        projectId: defaultProjectId ?? "",
        assignedToId: "",
        assigneeIds: [],
        phaseId: "",
        workflowColumnId: defaultColumnId ?? "",
        milestone: false,
        startDate: "",
        dueDate: "",
      })
    } catch (error) {
      form.setError("root", {
        type: "server",
        message:
          error instanceof Error
            ? error.message
            : "Unable to create task.",
      })
    }
  }

  return (
    <form
      onSubmit={form.handleSubmit(handleSubmit)}
      onKeyDown={submitFormOnModEnter}
      aria-keyshortcuts={toAriaKeyShortcuts(["mod", "Enter"])}
      className="space-y-6"
      noValidate
    >
      {errors.root?.message && (
        <Alert variant="destructive">
          <AlertTitle>Unable to create task</AlertTitle>

          <AlertDescription>
            {errors.root.message}
          </AlertDescription>
        </Alert>
      )}

      {/* Task title */}
      <Field
        data-invalid={!!errors.title}
      >
        <FieldLabel htmlFor="task-title">
          Task title
        </FieldLabel>

        <Input
          id="task-title"
          placeholder="e.g. Implement authentication"
          autoComplete="off"
          disabled={isSubmitting}
          maxLength={100}
          aria-invalid={!!errors.title}
          {...register("title")}
        />

        <FieldDescription>
          Give the task a title between 1 and 100 characters.
        </FieldDescription>

        {errors.title && (
          <FieldError errors={[errors.title]} />
        )}
      </Field>

      {/* Description */}
      <Field
        data-invalid={!!errors.description}
      >
        <FieldLabel htmlFor="task-description">
          Description
        </FieldLabel>

        <Textarea
          id="task-description"
          placeholder="Describe what needs to be completed..."
          className="min-h-24 resize-y"
          disabled={isSubmitting}
          minLength={10}
          maxLength={300}
          aria-invalid={!!errors.description}
          {...register("description")}
        />

        <FieldDescription>
          Provide description between 10 and 300 characters.
        </FieldDescription>

        {errors.description && (
          <FieldError errors={[errors.description]} />
        )}
      </Field>

      {/* Project + Assignee */}
      <div className="grid gap-6 md:grid-cols-2">
        <ProjectSelect
          control={form.control}
          projects={projects}
          loading={projectsLoading}
          onSearch={onProjectSearch}
          disabled={isSubmitting}
        />

        <AssigneeSelect
          control={form.control}
          users={projectAssignees}
          loading={isProjectDetailLoading || isMembersLoading}
          disabled={isSubmitting || !selectedProjectId}
        />
      </div>

      {/* Additional Co-assignees */}
      <Controller
        name="assigneeIds"
        control={form.control}
        render={({ field }) => (
          <CoAssigneesMultiSelect
            value={field.value ?? []}
            onChange={field.onChange}
            users={projectAssignees}
            excludeUserId={selectedPrimaryAssigneeId}
            loading={isProjectDetailLoading || isMembersLoading}
            disabled={isSubmitting || !selectedProjectId}
          />
        )}
      />

      {/* Status / Workflow Stage + Priority */}
      <div className="grid gap-6 md:grid-cols-2">
        {workflowColumns.length > 0 ? (
          <Field>
            <FieldLabel htmlFor="task-workflow-stage">Workflow stage</FieldLabel>
            <Controller
              name="workflowColumnId"
              control={form.control}
              render={({ field }) => {
                const activeMatch =
                  workflowColumns.find((c) => c.id === field.value) ??
                  workflowColumns.find((c) => c.statusCategory === selectedTaskStatus) ??
                  workflowColumns[0]

                return (
                  <Select
                    value={activeMatch?.id ?? ""}
                    onValueChange={(val) => {
                      const col = workflowColumns.find((c) => c.id === val)
                      if (col) {
                        field.onChange(col.id)
                        setValue("taskStatus", col.statusCategory, {
                          shouldValidate: true,
                        })
                      }
                    }}
                    disabled={isSubmitting || !selectedProjectId}
                  >
                    <SelectTrigger id="task-workflow-stage" className="w-full">
                      <SelectValue placeholder="Select workflow stage">
                        {activeMatch ? activeMatch.name : "Select workflow stage"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {workflowColumns.map((col) => {
                        const strictlyFull =
                          col.enforceWipLimit &&
                          col.wipLimit != null &&
                          col.taskCount >= col.wipLimit
                        return (
                          <SelectItem
                            key={col.id}
                            value={col.id}
                            disabled={strictlyFull}
                          >
                            {col.name}
                            {col.wipLimit != null
                              ? ` (${col.taskCount}/${col.wipLimit}${
                                  strictlyFull ? " — Full" : ""
                                })`
                              : ""}
                          </SelectItem>
                        )
                      })}
                    </SelectContent>
                  </Select>
                )
              }}
            />
          </Field>
        ) : (
          <TaskStatusSelect
            control={form.control}
            disabled={isSubmitting}
          />
        )}

        <TaskPrioritySelect
          control={form.control}
          disabled={isSubmitting}
        />
      </div>

      {/* Schedule Dates + Phase + Milestone */}
      <div className="grid gap-6 md:grid-cols-2">
        <Field data-invalid={!!errors.startDate}>
          <div className="flex items-center justify-between gap-2">
            <FieldLabel htmlFor="task-start-date">Start date (optional)</FieldLabel>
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
            control={form.control}
            render={({ field }) => (
              <DatePicker
                value={field.value ?? ""}
                onChange={field.onChange}
                disabled={isSubmitting}
                minDate={projectDetail?.startDate ? projectDetail.startDate.split("T")[0] : undefined}
                maxDate={projectDetail?.dueDate ? projectDetail.dueDate.split("T")[0] : undefined}
                placeholder="Select start date (optional)"
              />
            )}
          />
          {errors.startDate && <FieldError errors={[errors.startDate]} />}
        </Field>

        <TaskDueDateTimePicker
          control={form.control}
          disabled={isSubmitting}
          minDate={projectDetail?.startDate ? projectDetail.startDate.split("T")[0] : undefined}
          maxDate={projectDetail?.dueDate ? projectDetail.dueDate.split("T")[0] : undefined}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 items-start">
        <Field>
          <FieldLabel htmlFor="task-phase">Phase / Sprint (optional)</FieldLabel>
          <Controller
            name="phaseId"
            control={form.control}
            render={({ field }) => {
              const selectedPhase = projectPhases.find((p) => p.id === field.value)
              return (
                <Select
                  value={field.value || "__NONE__"}
                  onValueChange={(val) =>
                    field.onChange(!val || val === "__NONE__" ? "" : val)
                  }
                  disabled={isSubmitting || !selectedProjectId}
                >
                  <SelectTrigger id="task-phase" className="w-full">
                    <SelectValue placeholder="No phase assigned">
                      {selectedPhase ? selectedPhase.name : "No phase assigned"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__NONE__">No phase assigned</SelectItem>
                    {projectPhases.map((phase) => (
                      <SelectItem key={phase.id} value={phase.id}>
                        {phase.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )
            }}
          />
        </Field>

        <Field data-invalid={!!errors.estimatedHours}>
          <FieldLabel htmlFor="task-estimated-hours">
            Estimated hours (optional)
          </FieldLabel>
          <Input
            id="task-estimated-hours"
            type="number"
            step="0.25"
            min="0"
            max="10000"
            placeholder="e.g. 4.5"
            disabled={isSubmitting}
            aria-invalid={!!errors.estimatedHours}
            {...register("estimatedHours")}
          />
          <FieldDescription>
            Used for time tracking progress and capacity planning.
          </FieldDescription>
          {errors.estimatedHours && (
            <FieldError errors={[errors.estimatedHours]} />
          )}
        </Field>
      </div>

      <div className="flex items-center gap-3 rounded-lg border bg-muted/20 p-3">
        <Controller
          name="milestone"
          control={form.control}
          render={({ field }) => (
            <Checkbox
              id="task-milestone"
              checked={Boolean(field.value)}
              disabled={isSubmitting}
              onCheckedChange={(checked) => field.onChange(Boolean(checked))}
            />
          )}
        />
        <label
          htmlFor="task-milestone"
          className="flex cursor-pointer items-center gap-1.5 text-sm font-medium"
        >
          <Diamond className="size-4 text-amber-500" />
          <span>Mark task as a milestone</span>
        </label>
      </div>

      {/* Actions */}
      <div className="flex flex-col-reverse gap-2 border-t pt-6 sm:flex-row sm:justify-end">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
        )}

        <Button
          type="submit"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Creating..." : "Create task"}
        </Button>
      </div>
    </form>
  )
}