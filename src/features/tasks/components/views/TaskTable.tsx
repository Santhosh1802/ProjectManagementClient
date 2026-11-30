import {
  CalendarDays,
  Clock3,
  Diamond,
  MoreHorizontal,
} from "lucide-react"

import type { Task } from "@/features/tasks/types/task.types"

import StatusBadge from "@/components/common/StatusBadge"
import {
  getEffectiveAssignees,
  SubtaskProgressBadge,
  TaskAssigneeAvatars,
} from "@/features/tasks/components/views/TaskAssigneeAvatars"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

interface TaskTableProps {
  tasks: Task[]
  onView?: (task: Task) => void
  onEdit?: (task: Task) => void
  onDelete?: (task: Task) => void
  onStatusChange?: (task: Task) => void
}

function formatDate(date: string | null) {
  if (!date) return "No due date"

  const parsedDate = new Date(date)

  if (Number.isNaN(parsedDate.getTime())) {
    return "Invalid date"
  }

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(parsedDate)
}

function isOverdue(date: string | null, status: string) {
  if (!date || status === "DONE" || status === "COMPLETED" || status === "CANCELLED") {
    return false
  }

  return new Date(date).getTime() < Date.now()
}

function getInitials(firstName: string, lastName: string) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()
}

export default function TaskTable({
  tasks,
  onView,
  onEdit,
  onDelete,
  onStatusChange,
}: TaskTableProps) {
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="min-w-70">
              Task
            </TableHead>

            <TableHead>Status</TableHead>

            <TableHead>Priority</TableHead>

            <TableHead>Assigned To</TableHead>

            <TableHead>Due Date</TableHead>

            <TableHead>Created By</TableHead>

            <TableHead className="w-15 text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {tasks.map((task) => {
            const overdue = isOverdue(
              task.dueDate,
              task.taskStatus,
            )

            return (
              <TableRow
                key={task.id}
                className="group"
              >
                {/* Task */}
                <TableCell>
                  <button
                    type="button"
                    disabled={!onView}
                    onClick={() => onView?.(task)}
                    className="max-w-[320px] text-left"
                  >
                    <p className="line-clamp-1 font-medium transition-colors group-hover:text-primary">
                      {task.title}
                    </p>

                    {task.description && (
                      <p className="mt-1 line-clamp-1 text-sm text-muted-foreground">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                      {task.milestone && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          <Diamond className="size-2.5 shrink-0" />
                          Milestone
                        </span>
                      )}
                      {task.phaseName && (
                        <span className="inline-flex max-w-[140px] items-center gap-1 truncate rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-foreground">
                          <span
                            className="size-2 shrink-0 rounded-full"
                            style={{ backgroundColor: task.phaseColor || "#6366f1" }}
                          />
                          <span className="truncate">{task.phaseName}</span>
                        </span>
                      )}
                      <SubtaskProgressBadge
                        subtaskCount={task.subtaskCount}
                        completedSubtaskCount={task.completedSubtaskCount}
                      />
                    </div>
                  </button>
                </TableCell>

                {/* Status */}
                <TableCell>
                  <StatusBadge status={task.taskStatus} showDot />
                </TableCell>

                {/* Priority */}
                <TableCell>
                  <StatusBadge status={task.taskPriority} />
                </TableCell>

                {/* Assignee */}
                <TableCell>
                  {(() => {
                    const effectiveAssignees = getEffectiveAssignees(task)
                    const coAssigneeCount = Math.max(0, effectiveAssignees.length - 1)
                    return (
                      <div className="flex min-w-37.5 items-center gap-2">
                        {coAssigneeCount > 0 ? (
                          <TaskAssigneeAvatars task={task} size="md" maxVisible={3} />
                        ) : (
                          <Avatar className="size-8">
                            <AvatarFallback className="text-xs">
                              {getInitials(
                                task.assignedTo.firstName,
                                task.assignedTo.lastName,
                              )}
                            </AvatarFallback>
                          </Avatar>
                        )}

                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {task.assignedTo.firstName}{" "}
                            {task.assignedTo.lastName}
                            {coAssigneeCount > 0 ? ` +${coAssigneeCount}` : ""}
                          </p>

                          <p className="max-w-40 truncate text-xs text-muted-foreground">
                            {coAssigneeCount > 0
                              ? `${effectiveAssignees.length} assignees`
                              : task.assignedTo.email}
                          </p>
                        </div>
                      </div>
                    )
                  })()}
                </TableCell>

                {/* Due date */}
                <TableCell>
                  <div
                    className={`flex min-w-30 items-center gap-2 text-sm ${
                      overdue
                        ? "font-medium text-destructive"
                        : "text-muted-foreground"
                    }`}
                  >
                    {overdue ? (
                      <Clock3 className="size-4 shrink-0" />
                    ) : (
                      <CalendarDays className="size-4 shrink-0" />
                    )}

                    <span>{formatDate(task.dueDate)}</span>
                  </div>
                </TableCell>

                {/* Created by */}
                <TableCell>
                  <div className="flex min-w-35 items-center gap-2">
                    <Avatar className="size-8">
                      <AvatarFallback className="text-xs">
                        {getInitials(
                          task.createdBy.firstName,
                          task.createdBy.lastName,
                        )}
                      </AvatarFallback>
                    </Avatar>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {task.createdBy.firstName}{" "}
                        {task.createdBy.lastName}
                      </p>
                    </div>
                  </div>
                </TableCell>

                {/* Actions */}
                <TableCell className="text-right">
                  <DropdownMenu>
                    <DropdownMenuTrigger render={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8"
                      >
                        <MoreHorizontal className="size-4" />

                        <span className="sr-only">
                          Open task actions
                        </span>
                      </Button>
                    } />

                    <DropdownMenuContent align="end">
                      {onView && (
                        <DropdownMenuItem
                          onClick={() => onView(task)}
                        >
                          View task
                        </DropdownMenuItem>
                      )}

                      {onEdit && (
                        <DropdownMenuItem
                          onClick={() => onEdit(task)}
                        >
                          Edit task
                        </DropdownMenuItem>
                      )}

                      {onStatusChange && (
                        <DropdownMenuItem
                          onClick={() => onStatusChange(task)}
                        >
                          Change status
                        </DropdownMenuItem>
                      )}

                      {onDelete && (
                        <>
                          <DropdownMenuSeparator />

                          <DropdownMenuItem
                            variant="destructive"
                            onClick={() => onDelete(task)}
                          >
                            Delete task
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>
    </div>
  )
}