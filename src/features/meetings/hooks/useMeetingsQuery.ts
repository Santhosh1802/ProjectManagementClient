import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { meetingKeys } from "@/lib/queryKeys"
import {
  createMeeting,
  endMeeting,
  getMeeting,
  getMeetingByJoinCode,
  hostMuteParticipant,
  joinMeeting,
  leaveMeeting,
  listMeetings,
  updateMeetingNotes,
  updateParticipantState,
} from "../services/meetings.service"
import type {
  CreateMeetingRequest,
  JoinMeetingRequest,
  Meeting,
  MeetingStatus,
  UpdateMeetingNotesRequest,
  UpdateParticipantStateRequest,
} from "../types/meetings.types"

export function useMeetingsQuery(filters?: {
  status?: MeetingStatus
  projectId?: string
  chatChannelId?: string
}) {
  return useQuery({
    queryKey: meetingKeys.list(filters),
    queryFn: () => listMeetings(filters),
    staleTime: 15_000,
  })
}

export function useMeetingQuery(meetingId?: string) {
  return useQuery({
    queryKey: meetingKeys.detail(meetingId ?? ""),
    queryFn: () => getMeeting(meetingId!),
    enabled: Boolean(meetingId),
    staleTime: 10_000,
  })
}

export function useCreateMeetingMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateMeetingRequest) => createMeeting(payload),
    onSuccess: (created) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(created.id), created)
      void queryClient.invalidateQueries({ queryKey: meetingKeys.lists() })
    },
  })
}

export function useLookupMeetingByCodeMutation() {
  return useMutation({
    mutationFn: (joinCode: string) => getMeetingByJoinCode(joinCode),
  })
}

export function useJoinMeetingMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload?: JoinMeetingRequest) => joinMeeting(meetingId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), updated)
      void queryClient.invalidateQueries({ queryKey: meetingKeys.lists() })
    },
  })
}

export function useLeaveMeetingMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => leaveMeeting(meetingId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: meetingKeys.detail(meetingId) })
      void queryClient.invalidateQueries({ queryKey: meetingKeys.lists() })
    },
  })
}

export function useEndMeetingMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => endMeeting(meetingId),
    onSuccess: (updated) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), updated)
      void queryClient.invalidateQueries({ queryKey: meetingKeys.lists() })
    },
  })
}

export function useUpdateParticipantStateMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateParticipantStateRequest) =>
      updateParticipantState(meetingId, payload),
    onSuccess: (updatedParticipant) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          participants: prev.participants.map((p) =>
            p.userId === updatedParticipant.userId ? updatedParticipant : p
          ),
        }
      })
    },
  })
}

export function useHostMuteParticipantMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (targetUserId: string) => hostMuteParticipant(meetingId, targetUserId),
    onSuccess: (updatedParticipant) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), (prev) => {
        if (!prev) return prev
        return {
          ...prev,
          participants: prev.participants.map((p) =>
            p.userId === updatedParticipant.userId ? updatedParticipant : p
          ),
        }
      })
    },
  })
}

export function useUpdateMeetingNotesMutation(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateMeetingNotesRequest) =>
      updateMeetingNotes(meetingId, payload),
    onSuccess: (updated) => {
      queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), updated)
    },
  })
}
