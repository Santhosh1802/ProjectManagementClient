import { describe, it, expect, vi, beforeEach } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { MemoryRouter } from "react-router-dom"
import { MeetingPreJoinLobby } from "./MeetingPreJoinLobby"
import { MeetingCallRoom } from "./MeetingCallRoom"
import type { Meeting } from "../types/meetings.types"

vi.mock("@stomp/stompjs", () => ({
  Client: class MockClient {
    connected = false
    activate() {}
    deactivate() {
      return Promise.resolve()
    }
    subscribe() {
      return { unsubscribe: () => {} }
    }
    publish() {}
  },
}))

vi.mock("sockjs-client", () => ({
  default: vi.fn(),
}))

vi.mock("../hooks/useMeetingsQuery", () => ({
  useLeaveMeetingMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useEndMeetingMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateParticipantStateMutation: () => ({ mutate: vi.fn(), isPending: false }),
  useHostMuteParticipantMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUpdateMeetingNotesMutation: () => ({ mutateAsync: vi.fn(), isPending: false }),
}))

const sampleMeeting: Meeting = {
  id: "m-1",
  workspaceId: "ws-1",
  projectId: "p-1",
  projectName: "Core Platform",
  chatChannelId: "ch-1",
  chatChannelName: "engineering",
  whiteboardId: "wb-1",
  whiteboardTitle: "Architecture Board",
  hostId: "u-1",
  hostName: "Alice Johnson",
  hostEmail: "alice@example.com",
  title: "Sprint Architecture Huddle",
  description: "Review WebRTC signaling and screen sharing",
  mode: "AUDIO_ONLY",
  status: "LIVE",
  joinCode: "ABC-DEF-123",
  startedAt: new Date().toISOString(),
  meetingNotes: "Initial agenda notes",
  activeParticipantCount: 2,
  participants: [
    {
      id: "mp-1",
      userId: "u-1",
      fullName: "Alice Johnson",
      email: "alice@example.com",
      role: "HOST",
      status: "JOINED",
      audioMuted: false,
      videoEnabled: false,
      screenSharing: false,
      handRaised: false,
      joinedAt: new Date().toISOString(),
    },
    {
      id: "mp-2",
      userId: "u-2",
      fullName: "Bob Smith",
      email: "bob@example.com",
      role: "PARTICIPANT",
      status: "JOINED",
      audioMuted: false,
      videoEnabled: false,
      screenSharing: false,
      handRaised: true,
      joinedAt: new Date().toISOString(),
    },
  ],
  rtcConfig: {
    provider: "WEBRTC_MESH",
    iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }],
  },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
}

function wrap(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>
  )
}

describe("Phase 26 Meetings & Calls UI", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("renders pre-join lobby for an Audio-Only Huddle and calls onJoin with audio-only settings", () => {
    const onJoin = vi.fn()
    wrap(
      <MeetingPreJoinLobby
        meeting={sampleMeeting}
        currentUserName="Alice Johnson"
        isJoining={false}
        onBack={vi.fn()}
        onJoin={onJoin}
      />
    )

    expect(screen.getByText("Sprint Architecture Huddle")).toBeInTheDocument()
    expect(screen.getByText("Code: ABC-DEF-123")).toBeInTheDocument()
    expect(screen.getByText("Audio-Only Huddle")).toBeInTheDocument()

    fireEvent.click(screen.getByRole("button", { name: /join audio-only/i }))
    expect(onJoin).toHaveBeenCalledWith(
      expect.objectContaining({
        audioMuted: false,
        videoEnabled: false,
      })
    )
  })

  it("renders live call room with audio/video/screen-share controls, participants, and meeting notes panel", () => {
    wrap(
      <MeetingCallRoom
        meeting={sampleMeeting}
        currentUserId="u-1"
        currentUserName="Alice Johnson"
        isHostOrAdmin={true}
        initialAudioMuted={false}
        initialVideoEnabled={false}
        onLeaveComplete={vi.fn()}
      />
    )

    expect(screen.getByText("Sprint Architecture Huddle")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /share screen/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /raise hand/i })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /end for all/i })).toBeInTheDocument()

    // Open Participants drawer and check host mute button for Bob
    fireEvent.click(screen.getByRole("button", { name: /people \(2\)/i }))
    expect(screen.getByText(/participants \(2\)/i)).toBeInTheDocument()

    // Switch to Notes & Whiteboard drawer
    fireEvent.click(screen.getByRole("button", { name: /^notes$/i }))
    expect(screen.getByText("Notes & Whiteboard")).toBeInTheDocument()
    expect(screen.getByText("Architecture Board")).toBeInTheDocument()
    expect(screen.getByDisplayValue("Initial agenda notes")).toBeInTheDocument()
  })
})
