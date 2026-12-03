import api from "@/config/api"
import type {
  CreateMeetingRequest,
  IceServerConfig,
  JoinMeetingRequest,
  Meeting,
  MeetingParticipant,
  MeetingStatus,
  UpdateMeetingNotesRequest,
  UpdateParticipantStateRequest,
} from "../types/meetings.types"

interface ApiResponse<T> {
  data: T
  message?: string
}

export async function listMeetings(filters?: {
  status?: MeetingStatus
  projectId?: string
  chatChannelId?: string
}): Promise<Meeting[]> {
  const res = await api.get<ApiResponse<Meeting[]>>("/meetings", {
    params: filters,
  })
  return res.data.data ?? []
}

export async function createMeeting(payload: CreateMeetingRequest): Promise<Meeting> {
  const res = await api.post<ApiResponse<Meeting>>("/meetings", payload)
  return res.data.data
}

export async function getMeeting(meetingId: string): Promise<Meeting> {
  const res = await api.get<ApiResponse<Meeting>>(`/meetings/${meetingId}`)
  return res.data.data
}

export async function getMeetingByJoinCode(joinCode: string): Promise<Meeting> {
  const res = await api.get<ApiResponse<Meeting>>(
    `/meetings/code/${encodeURIComponent(joinCode.trim())}`
  )
  return res.data.data
}

export async function joinMeeting(
  meetingId: string,
  payload?: JoinMeetingRequest
): Promise<Meeting> {
  const res = await api.post<ApiResponse<Meeting>>(
    `/meetings/${meetingId}/join`,
    payload ?? {}
  )
  return res.data.data
}

export async function leaveMeeting(meetingId: string): Promise<void> {
  await api.post(`/meetings/${meetingId}/leave`)
}

export async function endMeeting(meetingId: string): Promise<Meeting> {
  const res = await api.post<ApiResponse<Meeting>>(`/meetings/${meetingId}/end`)
  return res.data.data
}

export async function updateParticipantState(
  meetingId: string,
  payload: UpdateParticipantStateRequest
): Promise<MeetingParticipant> {
  const res = await api.patch<ApiResponse<MeetingParticipant>>(
    `/meetings/${meetingId}/state`,
    payload
  )
  return res.data.data
}

export async function hostMuteParticipant(
  meetingId: string,
  targetUserId: string
): Promise<MeetingParticipant> {
  const res = await api.post<ApiResponse<MeetingParticipant>>(
    `/meetings/${meetingId}/participants/${targetUserId}/mute`
  )
  return res.data.data
}

export async function updateMeetingNotes(
  meetingId: string,
  payload: UpdateMeetingNotesRequest
): Promise<Meeting> {
  const res = await api.patch<ApiResponse<Meeting>>(
    `/meetings/${meetingId}/notes`,
    payload
  )
  return res.data.data
}

export async function getRtcConfig(meetingId?: string): Promise<IceServerConfig> {
  const res = await api.get<ApiResponse<IceServerConfig>>("/meetings/rtc-config", {
    params: meetingId ? { meetingId } : undefined,
  })
  return res.data.data
}
