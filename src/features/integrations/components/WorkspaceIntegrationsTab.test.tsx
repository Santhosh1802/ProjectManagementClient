import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, screen, waitFor } from "@testing-library/react"
import { renderWithProviders } from "@/test/testUtils"
import { WorkspaceIntegrationsTab } from "./WorkspaceIntegrationsTab"
import * as integrationHooks from "../hooks/useIntegrationsQuery"

vi.mock("../hooks/useIntegrationsQuery", () => ({
  useWorkspaceWebhooksQuery: vi.fn(),
  useCreateWebhookMutation: vi.fn(),
  useUpdateWebhookMutation: vi.fn(),
  useDeleteWebhookMutation: vi.fn(),
  useTestWebhookMutation: vi.fn(),
  useReminderPolicyQuery: vi.fn(),
  useUpdateReminderPolicyMutation: vi.fn(),
  useTriggerReminderSweepMutation: vi.fn(),
  useCalendarFeedTokenQuery: vi.fn(),
  useRotateCalendarFeedTokenMutation: vi.fn(),
}))

describe("WorkspaceIntegrationsTab", () => {
  const testMutateAsync = vi.fn()
  const runSweepAsync = vi.fn()

  beforeEach(() => {
    vi.clearAllMocks()

    vi.mocked(integrationHooks.useWorkspaceWebhooksQuery).mockReturnValue({
      data: [
        {
          id: "wh-1",
          workspaceId: "ws-1",
          name: "Engineering Slack",
          provider: "SLACK",
          targetUrl: "https://hooks.slack.com/services/T00/B00/XXX",
          signingSecretPreview: "whsec_abcd••••••••1234",
          eventTypes: ["TASK_CREATED", "TASK_OVERDUE"],
          active: true,
          createdAt: "2026-12-01T10:00:00Z",
          updatedAt: "2026-12-01T10:00:00Z",
        },
      ],
      isLoading: false,
    } as unknown as ReturnType<typeof integrationHooks.useWorkspaceWebhooksQuery>)

    vi.mocked(integrationHooks.useCreateWebhookMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useCreateWebhookMutation>)

    vi.mocked(integrationHooks.useUpdateWebhookMutation).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useUpdateWebhookMutation>)

    vi.mocked(integrationHooks.useDeleteWebhookMutation).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useDeleteWebhookMutation>)

    vi.mocked(integrationHooks.useTestWebhookMutation).mockReturnValue({
      mutateAsync: testMutateAsync,
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useTestWebhookMutation>)

    vi.mocked(integrationHooks.useReminderPolicyQuery).mockReturnValue({
      data: {
        workspaceId: "ws-1",
        dueSoonEnabled: true,
        dueSoonHoursBefore: 24,
        overdueEscalationEnabled: true,
        dailyDigestEnabled: false,
        digestHourUtc: 9,
        lastRunAt: null,
        updatedAt: null,
      },
      isLoading: false,
    } as unknown as ReturnType<typeof integrationHooks.useReminderPolicyQuery>)

    vi.mocked(integrationHooks.useUpdateReminderPolicyMutation).mockReturnValue({
      mutateAsync: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useUpdateReminderPolicyMutation>)

    vi.mocked(integrationHooks.useTriggerReminderSweepMutation).mockReturnValue({
      mutateAsync: runSweepAsync,
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useTriggerReminderSweepMutation>)

    vi.mocked(integrationHooks.useCalendarFeedTokenQuery).mockReturnValue({
      data: {
        feedToken: "tok_secret_123",
        feedPath: "/api/public/calendar/tok_secret_123.ics",
        includeCompleted: false,
        rotatedAt: "2026-12-01T10:00:00Z",
      },
      isLoading: false,
    } as unknown as ReturnType<typeof integrationHooks.useCalendarFeedTokenQuery>)

    vi.mocked(integrationHooks.useRotateCalendarFeedTokenMutation).mockReturnValue({
      mutate: vi.fn(),
      isPending: false,
    } as unknown as ReturnType<typeof integrationHooks.useRotateCalendarFeedTokenMutation>)
  })

  it("renders webhooks, reminder policy, iCal feed URL, and triggers test ping + reminder sweep", async () => {
    testMutateAsync.mockResolvedValueOnce({
      id: "log-1",
      webhookId: "wh-1",
      eventType: "TEST_PING",
      status: "SUCCESS",
      httpStatus: 200,
      responseSnippet: "ok",
      latencyMs: 42,
      deliveredAt: "2026-12-03T12:00:00Z",
    })
    runSweepAsync.mockResolvedValueOnce({
      workspaceId: "ws-1",
      dueSoonCount: 2,
      overdueCount: 1,
      webhooksDispatched: 1,
      executedAt: "2026-12-03T12:00:00Z",
    })

    renderWithProviders(
      <WorkspaceIntegrationsTab workspaceId="ws-1" canManage={true} />
    )

    expect(screen.getByText("Engineering Slack")).toBeInTheDocument()
    expect(
      (screen.getByLabelText("iCal subscription URL") as HTMLInputElement).value
    ).toContain("/api/public/calendar/tok_secret_123.ics")

    fireEvent.click(screen.getByRole("button", { name: /^Test$/i }))
    await waitFor(() => {
      expect(testMutateAsync).toHaveBeenCalledWith("wh-1")
    })

    fireEvent.click(screen.getByRole("button", { name: /Run Sweep Now/i }))
    await waitFor(() => {
      expect(runSweepAsync).toHaveBeenCalledTimes(1)
    })
  })
})
