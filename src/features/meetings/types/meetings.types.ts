export type MeetingMode = "AUDIO_ONLY" | "VIDEO"
export type MeetingStatus = "SCHEDULED" | "LIVE" | "ENDED"
export type MeetingParticipantRole = "HOST" | "CO_HOST" | "PARTICIPANT"
export type MeetingParticipantStatus = "JOINED" | "LEFT"

export interface IceServerEntry {
  urls: string[]
  username?: string | null
  credential?: string | null
}

export interface IceServerConfig {
  provider: string
  sfuUrl?: string | null
  iceServers: IceServerEntry[]
}

export interface MeetingParticipant {
  id: string
  userId: string
  fullName: string
  email: string
  profileImageUrl?: string | null
  role: MeetingParticipantRole
  status: MeetingParticipantStatus
  audioMuted: boolean
  videoEnabled: boolean
  screenSharing: boolean
  handRaised: boolean
  joinedAt: string
  leftAt?: string | null
}

export interface Meeting {
  id: string
  workspaceId: string
  projectId?: string | null
  projectName?: string | null
  chatChannelId?: string | null
  chatChannelName?: string | null
  whiteboardId?: string | null
  whiteboardTitle?: string | null
  hostId: string
  hostName: string
  hostEmail: string
  title: string
  description?: string | null
  mode: MeetingMode
  status: MeetingStatus
  joinCode: string
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
  startedAt?: string | null
  endedAt?: string | null
  meetingNotes: string
  activeParticipantCount: number
  participants: MeetingParticipant[]
  rtcConfig?: IceServerConfig | null
  createdAt: string
  updatedAt: string
}

export interface CreateMeetingRequest {
  title: string
  description?: string
  mode: MeetingMode
  projectId?: string | null
  chatChannelId?: string | null
  whiteboardId?: string | null
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
  instant?: boolean
}

export interface JoinMeetingRequest {
  audioMuted?: boolean
  videoEnabled?: boolean
}

export interface UpdateParticipantStateRequest {
  audioMuted?: boolean
  videoEnabled?: boolean
  screenSharing?: boolean
  handRaised?: boolean
}

export interface UpdateMeetingNotesRequest {
  meetingNotes?: string
  whiteboardId?: string | null
}

export interface MeetingSignalMessage {
  type:
    | "OFFER"
    | "ANSWER"
    | "ICE_CANDIDATE"
    | "PARTICIPANT_JOINED"
    | "PARTICIPANT_LEFT"
    | "STATE_UPDATE"
    | "HOST_MUTE"
    | "MEETING_ENDED"
    | "NOTES_UPDATED"
    | "REACTION"
  meetingId: string
  senderUserId?: string | null
  senderName?: string | null
  targetUserId?: string | null
  sdp?: RTCSessionDescriptionInit | null
  candidate?: RTCIceCandidateInit | null
  payload?: Record<string, unknown> | null
  timestamp?: string
}
