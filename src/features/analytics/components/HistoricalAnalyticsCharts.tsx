import { useMemo } from "react"
import { Link } from "react-router-dom"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  XAxis,
  YAxis,
} from "recharts"
import { AlertTriangle, Clock3, Flame, TrendingDown, Wallet } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import { formatCurrency } from "@/features/timetracking/utils/timeFormat"
import { cn } from "@/lib/utils"
import type { HistoricalAnalytics } from "../types/analytics.types"

const burndownConfig = {
  remainingTasks: {
    label: "Remaining",
    color: "var(--color-chart-1)",
  },
  completedTasks: {
    label: "Completed",
    color: "var(--color-chart-2)",
  },
  idealRemaining: {
    label: "Ideal",
    color: "var(--color-muted-foreground)",
  },
} satisfies ChartConfig

const velocityConfig = {
  createdCount: {
    label: "Created",
    color: "var(--color-chart-4)",
  },
  completedCount: {
    label: "Completed",
    color: "var(--color-chart-2)",
  },
} satisfies ChartConfig

const cyclePriorityConfig = {
  hours: {
    label: "Avg Cycle Hours",
    color: "var(--color-primary)",
  },
} satisfies ChartConfig

function formatAgeHours(hours: number): string {
  if (hours >= 24) {
    const days = Math.round((hours / 24) * 10) / 10
    return `${days}d`
  }
  return `${hours}h`
}

function getHealthBadgeClass(status: string): string {
  switch (status) {
    case "OVER_BUDGET":
      return "bg-destructive/15 text-destructive border-destructive/30"
    case "WARNING":
      return "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30"
    case "HEALTHY":
      return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30"
    default:
      return "bg-muted text-muted-foreground border-border"
  }
}

interface HistoricalAnalyticsChartsProps {
  data: HistoricalAnalytics
}

export function HistoricalAnalyticsCharts({
  data,
}: HistoricalAnalyticsChartsProps) {
  const burndownChartData = useMemo(
    () =>
      data.burndown.map((pt) => ({
        ...pt,
        shortDate: pt.date.slice(5),
      })),
    [data.burndown]
  )

  const priorityCycleData = useMemo(
    () =>
      Object.entries(data.cycleTime.avgCycleTimeByPriority ?? {}).map(
        ([priority, hours]) => ({
          priority,
          hours,
        })
      ),
    [data.cycleTime.avgCycleTimeByPriority]
  )

  return (
    <div className="space-y-6 min-w-0">
      {/* Top Row: Burndown/Burnup + Weekly Velocity */}
      <div className="grid gap-6 lg:grid-cols-2 min-w-0">
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingDown className="size-4 text-primary shrink-0" />
              <CardTitle className="text-base truncate">
                Burndown &amp; Burnup Trend
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Remaining vs. completed tasks against the ideal burndown trajectory ({data.rangeStart} – {data.rangeEnd}).
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {burndownChartData.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                No burndown data available for the selected range.
              </div>
            ) : (
              <ChartContainer config={burndownConfig} className="h-64 w-full">
                <AreaChart
                  data={burndownChartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="shortDate"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    minTickGap={18}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    allowDecimals={false}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Area
                    type="monotone"
                    dataKey="remainingTasks"
                    stroke="var(--color-remainingTasks)"
                    fill="var(--color-remainingTasks)"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="completedTasks"
                    stroke="var(--color-completedTasks)"
                    fill="var(--color-completedTasks)"
                    fillOpacity={0.14}
                    strokeWidth={2}
                  />
                  <Line
                    type="monotone"
                    dataKey="idealRemaining"
                    stroke="var(--color-idealRemaining)"
                    strokeDasharray="5 5"
                    dot={false}
                    strokeWidth={1.5}
                  />
                </AreaChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Flame className="size-4 text-primary shrink-0" />
              <CardTitle className="text-base truncate">
                Weekly Velocity &amp; Throughput
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Weekly tasks created vs. completed across the selected window.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {data.velocity.length === 0 ? (
              <div className="flex h-64 items-center justify-center rounded-lg border border-dashed text-xs text-muted-foreground">
                No velocity data available for the selected range.
              </div>
            ) : (
              <ChartContainer config={velocityConfig} className="h-64 w-full">
                <BarChart
                  data={data.velocity}
                  margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="periodLabel"
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    fontSize={11}
                    allowDecimals={false}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar
                    dataKey="createdCount"
                    fill="var(--color-createdCount)"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="completedCount"
                    fill="var(--color-completedCount)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Middle Row: Cycle Time by Priority + Active Bottlenecks */}
      <div className="grid gap-6 lg:grid-cols-12 min-w-0">
        <Card className="min-w-0 lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Clock3 className="size-4 text-primary shrink-0" />
              <CardTitle className="text-base truncate">
                Avg Cycle Time by Priority
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Mean hours from work start to completion ({data.cycleTime.sampleSize} completed tasks).
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            <ChartContainer config={cyclePriorityConfig} className="h-56 w-full">
              <BarChart
                data={priorityCycleData}
                margin={{ top: 8, right: 12, left: -12, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="priority"
                  tickLine={false}
                  axisLine={false}
                  fontSize={11}
                />
                <YAxis tickLine={false} axisLine={false} fontSize={11} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar
                  dataKey="hours"
                  fill="var(--color-hours)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="min-w-0 lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500 shrink-0" />
              <CardTitle className="text-base truncate">
                Active Bottlenecks (Oldest Open Work)
              </CardTitle>
            </div>
            <CardDescription className="text-xs">
              Open tasks with the longest elapsed time since creation or work start.
            </CardDescription>
          </CardHeader>
          <CardContent className="min-w-0">
            {data.cycleTime.slowestTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed py-10 text-center text-xs text-muted-foreground">
                No open bottlenecks detected.
              </div>
            ) : (
              <div className="w-full overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[520px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b bg-muted/40 text-muted-foreground">
                      <th className="px-3 py-2 text-left font-medium">Task</th>
                      <th className="px-3 py-2 text-left font-medium">Status</th>
                      <th className="px-3 py-2 text-left font-medium">Priority</th>
                      <th className="px-3 py-2 text-left font-medium">Assignee</th>
                      <th className="px-3 py-2 text-right font-medium">Age</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cycleTime.slowestTasks.map((item) => (
                      <tr
                        key={item.taskId}
                        className="border-b last:border-b-0 hover:bg-muted/20"
                      >
                        <td className="max-w-[200px] px-3 py-2">
                          <Link
                            to={`/app/tasks/${item.taskId}`}
                            className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                          >
                            {item.title}
                          </Link>
                        </td>
                        <td className="px-3 py-2">
                          <Badge variant="outline" className="text-[10px]">
                            {item.taskStatus.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {item.taskPriority}
                        </td>
                        <td className="max-w-[130px] truncate px-3 py-2 text-muted-foreground">
                          {item.assignedToName}
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums">
                          <span
                            className={cn(
                              "font-semibold",
                              item.overdue
                                ? "text-destructive"
                                : "text-foreground"
                            )}
                          >
                            {formatAgeHours(item.ageHours)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Bottom Row: Time & Budget Utilization Report */}
      <Card className="min-w-0">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Wallet className="size-4 text-primary shrink-0" />
            <CardTitle className="text-base truncate">
              Time &amp; Budget Utilization Report
            </CardTitle>
          </div>
          <CardDescription className="text-xs">
            Cross-project logged hours, billable effort, financial burn, and budget health status.
          </CardDescription>
        </CardHeader>
        <CardContent className="min-w-0">
          {data.timeBudgetReport.length === 0 ? (
            <div className="rounded-lg border border-dashed py-8 text-center text-xs text-muted-foreground">
              No projects available in the current scope.
            </div>
          ) : (
            <div className="w-full overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[680px] border-collapse text-xs">
                <thead>
                  <tr className="border-b bg-muted/40 text-muted-foreground">
                    <th className="px-3 py-2 text-left font-medium">Project</th>
                    <th className="px-3 py-2 text-left font-medium">Status</th>
                    <th className="px-3 py-2 text-right font-medium">Logged</th>
                    <th className="px-3 py-2 text-right font-medium">Billable</th>
                    <th className="px-3 py-2 text-right font-medium">Budget</th>
                    <th className="px-3 py-2 text-right font-medium">Total Burn</th>
                    <th className="px-3 py-2 text-right font-medium">Burn %</th>
                    <th className="px-3 py-2 text-left font-medium">Health</th>
                  </tr>
                </thead>
                <tbody>
                  {data.timeBudgetReport.map((row) => (
                    <tr
                      key={row.projectId}
                      className="border-b last:border-b-0 hover:bg-muted/20"
                    >
                      <td className="max-w-[200px] px-3 py-2.5">
                        <Link
                          to={`/app/projects/${row.projectId}`}
                          className="block truncate font-medium text-foreground hover:text-primary hover:underline"
                        >
                          {row.projectName}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {row.projectStatus}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.loggedHours}h
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.billableHours}h
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.budgetAmount != null
                          ? formatCurrency(row.budgetAmount, row.budgetCurrency)
                          : "Not set"}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                        {formatCurrency(row.totalBurn, row.budgetCurrency)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                        {row.burnPercent != null ? `${row.burnPercent}%` : "—"}
                      </td>
                      <td className="px-3 py-2.5">
                        <Badge
                          variant="outline"
                          className={cn(
                            "text-[10px] font-semibold",
                            getHealthBadgeClass(row.healthStatus)
                          )}
                        >
                          {row.healthStatus.replace("_", " ")}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
