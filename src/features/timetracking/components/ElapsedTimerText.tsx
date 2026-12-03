import { memo, useEffect, useState } from "react"
import { cn } from "@/lib/utils"
import { formatElapsedSeconds } from "../utils/timeFormat"

interface ElapsedTimerTextProps {
  startedAt: string
  className?: string
}

function computeElapsedSeconds(startedAt: string): number {
  const startMs = Date.parse(startedAt)
  if (Number.isNaN(startMs)) return 0
  return Math.max(0, Math.floor((Date.now() - startMs) / 1000))
}

/**
 * Leaf-scoped memoized 1s ticker so parent headers, task pages, and timesheet
 * views never re-render every second while a stopwatch is running.
 */
export const ElapsedTimerText = memo(function ElapsedTimerText({
  startedAt,
  className,
}: ElapsedTimerTextProps) {
  const [seconds, setSeconds] = useState<number>(() =>
    computeElapsedSeconds(startedAt)
  )

  useEffect(() => {
    setSeconds(computeElapsedSeconds(startedAt))
    const interval = window.setInterval(() => {
      setSeconds(computeElapsedSeconds(startedAt))
    }, 1000)
    return () => window.clearInterval(interval)
  }, [startedAt])

  return (
    <span className={cn("font-mono tabular-nums", className)}>
      {formatElapsedSeconds(seconds)}
    </span>
  )
})
