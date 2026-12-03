import type { HistoricalAnalytics } from "../types/analytics.types"
import { formatCurrency } from "@/features/timetracking/utils/timeFormat"

function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
}

function formatAgeHours(hours: number): string {
  if (hours >= 24) {
    const days = Math.round((hours / 24) * 10) / 10
    return `${days}d (${hours}h)`
  }
  return `${hours}h`
}

export function buildExecutiveReportHtml(data: HistoricalAnalytics): string {
  const generatedAt = new Date().toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  })

  const velocityRows = data.velocity
    .map(
      (v) => `
      <tr>
        <td>${escapeHtml(v.periodLabel)} (${escapeHtml(v.periodStart)} – ${escapeHtml(v.periodEnd)})</td>
        <td class="num">${escapeHtml(v.createdCount)}</td>
        <td class="num">${escapeHtml(v.completedCount)}</td>
        <td class="num">${escapeHtml(v.loggedHours)}h</td>
      </tr>`
    )
    .join("")

  const bottleneckRows = data.cycleTime.slowestTasks
    .map(
      (b) => `
      <tr>
        <td>${escapeHtml(b.title)}</td>
        <td>${escapeHtml(b.taskStatus)}</td>
        <td>${escapeHtml(b.taskPriority)}</td>
        <td>${escapeHtml(b.assignedToName)}</td>
        <td class="num">${escapeHtml(formatAgeHours(b.ageHours))}</td>
        <td>${b.overdue ? '<span class="bad">Overdue</span>' : "On Track"}</td>
      </tr>`
    )
    .join("")

  const budgetRows = data.timeBudgetReport
    .map(
      (r) => `
      <tr>
        <td>${escapeHtml(r.projectName)}</td>
        <td>${escapeHtml(r.projectStatus)}</td>
        <td class="num">${escapeHtml(r.loggedHours)}h</td>
        <td class="num">${escapeHtml(r.billableHours)}h</td>
        <td class="num">${r.budgetAmount != null ? escapeHtml(formatCurrency(r.budgetAmount, r.budgetCurrency)) : "Not set"}</td>
        <td class="num">${escapeHtml(formatCurrency(r.totalBurn, r.budgetCurrency))}</td>
        <td class="num">${r.burnPercent != null ? `${escapeHtml(r.burnPercent)}%` : "—"}</td>
        <td>${escapeHtml(r.healthStatus)}</td>
      </tr>`
    )
    .join("")

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>DevFlow Executive Report — ${escapeHtml(data.projectName)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 28px; font-size: 12px; line-height: 1.5; }
    h1 { font-size: 20px; margin: 0 0 4px 0; }
    h2 { font-size: 14px; margin: 22px 0 8px 0; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { color: #64748b; font-size: 11px; margin-bottom: 18px; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 16px; }
    .kpi { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; }
    .kpi-label { font-size: 10px; text-transform: uppercase; color: #64748b; letter-spacing: 0.04em; }
    .kpi-val { font-size: 16px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; }
    th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; font-size: 11px; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .bad { color: #dc2626; font-weight: 600; }
    @media print { body { margin: 12mm; } }
  </style>
</head>
<body>
  <h1>Executive Analytics &amp; Status Report</h1>
  <div class="meta">
    Scope: <strong>${escapeHtml(data.projectName)}</strong> &middot;
    Window: ${escapeHtml(data.rangeStart)} to ${escapeHtml(data.rangeEnd)} (${escapeHtml(data.rangeDays)} days) &middot;
    Generated: ${escapeHtml(generatedAt)}
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Avg Cycle Time</div><div class="kpi-val">${escapeHtml(data.cycleTime.avgCycleTimeHours)}h</div></div>
    <div class="kpi"><div class="kpi-label">Median Cycle Time</div><div class="kpi-val">${escapeHtml(data.cycleTime.medianCycleTimeHours)}h</div></div>
    <div class="kpi"><div class="kpi-label">Avg Lead Time</div><div class="kpi-val">${escapeHtml(data.cycleTime.avgLeadTimeHours)}h</div></div>
    <div class="kpi"><div class="kpi-label">Completed Sample</div><div class="kpi-val">${escapeHtml(data.cycleTime.sampleSize)} tasks</div></div>
  </div>

  <h2>Weekly Velocity &amp; Logged Effort</h2>
  <table>
    <thead><tr><th>Week</th><th class="num">Created</th><th class="num">Completed</th><th class="num">Logged Hours</th></tr></thead>
    <tbody>${velocityRows || '<tr><td colspan="4">No weekly velocity records in window.</td></tr>'}</tbody>
  </table>

  <h2>Active Bottlenecks (Oldest Open Tasks)</h2>
  <table>
    <thead><tr><th>Task</th><th>Status</th><th>Priority</th><th>Assignee</th><th class="num">Age</th><th>Schedule</th></tr></thead>
    <tbody>${bottleneckRows || '<tr><td colspan="6">No open bottleneck tasks detected.</td></tr>'}</tbody>
  </table>

  <h2>Time &amp; Budget Utilization</h2>
  <table>
    <thead><tr><th>Project</th><th>Status</th><th class="num">Logged</th><th class="num">Billable</th><th class="num">Budget</th><th class="num">Total Burn</th><th class="num">Burn %</th><th>Health</th></tr></thead>
    <tbody>${budgetRows || '<tr><td colspan="8">No project budget rows available.</td></tr>'}</tbody>
  </table>
</body>
</html>`
}

export function printExecutiveReport(data: HistoricalAnalytics): void {
  const html = buildExecutiveReportHtml(data)
  const popup = window.open("", "_blank", "width=1024,height=768")
  if (!popup) {
    window.print()
    return
  }
  popup.document.open()
  popup.document.write(html)
  popup.document.close()
  popup.focus()
  popup.print()
}
