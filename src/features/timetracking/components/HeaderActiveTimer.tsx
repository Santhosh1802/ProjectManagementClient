import { Square, Trash2 } from "lucide-react"
import { useNavigate } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { useAppSelector } from "@/hooks/redux-hooks"
import {
  useActiveTimerQuery,
  useDiscardTimerMutation,
  useStopTimerMutation,
} from "../hooks/useTimeTrackingQuery"
import { ElapsedTimerText } from "./ElapsedTimerText"
import { formatDurationMinutes } from "../utils/timeFormat"

export function HeaderActiveTimer() {
  const navigate = useNavigate()
  const currentUser = useAppSelector((state) => state.auth.user)
  const { data: activeTimer } = useActiveTimerQuery(Boolean(currentUser))

  const stopMutation = useStopTimerMutation()
  const discardMutation = useDiscardTimerMutation()

  if (!activeTimer || !activeTimer.running) {
    return null
  }

  const isBusy = stopMutation.isPending || discardMutation.isPending

  const handleStop = async () => {
    try {
      const stopped = await stopMutation.mutateAsync({})
      toast.add({
        type: "success",
        title: "Timer stopped",
        description: `Logged ${formatDurationMinutes(stopped.durationMinutes)} on "${stopped.taskTitle}".`,
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Unable to stop timer",
        description: getApiErrorMessage(err),
      })
    }
  }

  const handleDiscard = async () => {
    try {
      await discardMutation.mutateAsync()
      toast.add({
        type: "success",
        title: "Timer discarded",
        description: "The active timer was discarded without logging time.",
      })
    } catch (err) {
      toast.add({
        type: "error",
        title: "Unable to discard timer",
        description: getApiErrorMessage(err),
      })
    }
  }

  return (
    <div
      className="flex min-w-0 max-w-[230px] items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs text-emerald-700 dark:text-emerald-300"
      role="status"
      aria-label={`Running timer on ${activeTimer.taskTitle}`}
    >
      <span
        className="size-2 shrink-0 animate-pulse rounded-full bg-emerald-500"
        aria-hidden="true"
      />
      <button
        type="button"
        onClick={() => navigate(`/app/tasks/${activeTimer.taskId}`)}
        className="min-w-0 flex-1 truncate text-left font-medium hover:underline"
        title={`Open task: ${activeTimer.taskTitle}`}
      >
        {activeTimer.taskTitle}
      </button>
      <ElapsedTimerText
        startedAt={activeTimer.startedAt}
        className="shrink-0 text-[11px] font-semibold"
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={isBusy}
        onClick={() => void handleStop()}
        className="size-6 shrink-0 rounded-full text-emerald-700 hover:bg-emerald-500/20 hover:text-emerald-900 dark:text-emerald-300"
        title="Stop and log time"
        aria-label="Stop and log time"
      >
        <Square className="size-3 fill-current" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        disabled={isBusy}
        onClick={() => void handleDiscard()}
        className="size-6 shrink-0 rounded-full text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
        title="Discard timer"
        aria-label="Discard timer"
      >
        <Trash2 className="size-3" />
      </Button>
    </div>
  )
}
