import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Check,
  Copy,
  ExternalLink,
  FileText,
  Hand,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PenTool,
  PhoneOff,
  Radio,
  Save,
  ShieldAlert,
  Users,
  Video,
  VideoOff,
  X,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import { cn } from "@/lib/utils"
import {
  useEndMeetingMutation,
  useHostMuteParticipantMutation,
  useLeaveMeetingMutation,
  useUpdateMeetingNotesMutation,
  useUpdateParticipantStateMutation,
} from "../hooks/useMeetingsQuery"
import { useWebRtcMeeting } from "../hooks/useWebRtcMeeting"
import type { Meeting, MeetingParticipant } from "../types/meetings.types"

interface MeetingCallRoomProps {
  meeting: Meeting
  currentUserId: string
  currentUserName: string
  isHostOrAdmin: boolean
  initialAudioMuted: boolean
  initialVideoEnabled: boolean
  selectedAudioDeviceId?: string
  selectedVideoDeviceId?: string
  onLeaveComplete: () => void
}

/**
 * Isolated 1s ticking duration display so parent call room and video tiles
 * never re-render every second.
 */
const CallDurationTimer = React.memo(function CallDurationTimer({
  startedAt,
}: {
  startedAt?: string | null
}) {
  const [elapsedSec, setElapsedSec] = useState(() => {
    if (!startedAt) return 0
    return Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000))
  })

  useEffect(() => {
    const startMs = startedAt ? new Date(startedAt).getTime() : Date.now()
    const timer = window.setInterval(() => {
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [startedAt])

  const hrs = Math.floor(elapsedSec / 3600)
  const mins = Math.floor((elapsedSec % 3600) / 60)
  const secs = elapsedSec % 60
  const formatted =
    hrs > 0
      ? `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`
      : `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`

  return <span className="font-mono text-xs tabular-nums text-muted-foreground">{formatted}</span>
})

const StreamVideo = React.memo(function StreamVideo({
  stream,
  muted = false,
  className,
}: {
  stream: MediaStream | null
  muted?: boolean
  className?: string
}) {
  const ref = useRef<HTMLVideoElement | null>(null)

  useEffect(() => {
    if (ref.current) {
      ref.current.srcObject = stream
    }
  }, [stream])

  return <video ref={ref} autoPlay muted={muted} playsInline className={className} />
})

function getInitials(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?"
  )
}

export function MeetingCallRoom({
  meeting,
  currentUserId,
  currentUserName,
  isHostOrAdmin,
  initialAudioMuted,
  initialVideoEnabled,
  selectedAudioDeviceId,
  selectedVideoDeviceId,
  onLeaveComplete,
}: MeetingCallRoomProps) {
  const [sidePanel, setSidePanel] = useState<"none" | "participants" | "notes">("none")
  const [notesDraft, setNotesDraft] = useState(meeting.meetingNotes ?? "")
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setNotesDraft(meeting.meetingNotes ?? "")
  }, [meeting.meetingNotes])

  const leaveMutation = useLeaveMeetingMutation(meeting.id)
  const endMutation = useEndMeetingMutation(meeting.id)
  const updateStateMutation = useUpdateParticipantStateMutation(meeting.id)
  const hostMuteMutation = useHostMuteParticipantMutation(meeting.id)
  const updateNotesMutation = useUpdateMeetingNotesMutation(meeting.id)

  const handleSyncState = useCallback(
    (state: {
      audioMuted?: boolean
      videoEnabled?: boolean
      screenSharing?: boolean
      handRaised?: boolean
    }) => {
      updateStateMutation.mutate(state)
    },
    [updateStateMutation]
  )

  const handleMeetingEnded = useCallback(() => {
    toast.add({ title: "The host ended this meeting.", type: "info" })
    onLeaveComplete()
  }, [onLeaveComplete])

  const handleHostMuted = useCallback(() => {
    toast.add({ title: "You were muted by the meeting host.", type: "info" })
  }, [])

  const {
    localStream,
    screenStream,
    remoteStreams,
    audioMuted,
    videoEnabled,
    screenSharing,
    handRaised,
    mediaError,
    connectionState,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    toggleHandRaise,
  } = useWebRtcMeeting({
    meetingId: meeting.id,
    currentUserId,
    currentUserName,
    rtcConfig: meeting.rtcConfig,
    joined: true,
    initialAudioMuted,
    initialVideoEnabled,
    selectedAudioDeviceId,
    selectedVideoDeviceId,
    onMeetingEnded: handleMeetingEnded,
    onHostMuted: handleHostMuted,
    onSyncState: handleSyncState,
  })

  const activeParticipants = useMemo(() => {
    const joinedList = meeting.participants.filter((p) => p.status === "JOINED")
    const hasSelf = joinedList.some((p) => p.userId === currentUserId)
    if (!hasSelf) {
      return [
        {
          id: "self",
          userId: currentUserId,
          fullName: currentUserName,
          email: "",
          role: isHostOrAdmin ? "HOST" : "PARTICIPANT",
          status: "JOINED",
          audioMuted,
          videoEnabled,
          screenSharing,
          handRaised,
          joinedAt: new Date().toISOString(),
        } as MeetingParticipant,
        ...joinedList,
      ]
    }
    return joinedList.map((p) =>
      p.userId === currentUserId
        ? { ...p, audioMuted, videoEnabled, screenSharing, handRaised }
        : p
    )
  }, [
    meeting.participants,
    currentUserId,
    currentUserName,
    isHostOrAdmin,
    audioMuted,
    videoEnabled,
    screenSharing,
    handRaised,
  ])

  const remotePresenter = useMemo(
    () =>
      activeParticipants.find(
        (p) => p.userId !== currentUserId && p.screenSharing && Boolean(remoteStreams[p.userId])
      ) ?? null,
    [activeParticipants, currentUserId, remoteStreams]
  )

  const handleLeave = async () => {
    try {
      await leaveMutation.mutateAsync()
    } catch {
      // Proceed leaving even if network call fails
    }
    onLeaveComplete()
  }

  const handleEndForAll = async () => {
    try {
      await endMutation.mutateAsync()
      toast.add({ title: "Meeting ended for all participants", type: "success" })
      onLeaveComplete()
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to end meeting"),
        type: "error",
      })
    }
  }

  const handleHostMute = async (targetUserId: string) => {
    try {
      await hostMuteMutation.mutateAsync(targetUserId)
      toast.add({ title: "Participant muted", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to mute participant"),
        type: "error",
      })
    }
  }

  const handleSaveNotes = async () => {
    try {
      await updateNotesMutation.mutateAsync({ meetingNotes: notesDraft })
      toast.add({ title: "Meeting notes saved", type: "success" })
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to save meeting notes"),
        type: "error",
      })
    }
  }

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/app/meetings/${meeting.id}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      toast.add({ title: "Invite link copied", type: "success" })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.add({ title: "Failed to copy link", type: "error" })
    }
  }

  const hasPresenterSpotlight = Boolean(screenSharing && screenStream) || Boolean(remotePresenter)

  return (
    <div className="flex min-h-[75vh] w-full flex-col overflow-hidden rounded-xl border bg-background shadow-sm">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Badge variant="default" className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE
          </Badge>
          <h2 className="truncate text-sm font-semibold sm:text-base">{meeting.title}</h2>
          <Badge variant="outline" className="hidden gap-1 sm:inline-flex">
            {meeting.mode === "AUDIO_ONLY" ? (
              <>
                <Headphones className="h-3 w-3" /> Audio Huddle
              </>
            ) : (
              <>
                <Video className="h-3 w-3" /> Video Call
              </>
            )}
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CallDurationTimer startedAt={meeting.startedAt} />
          <Badge variant="secondary" className="font-mono text-xs">
            {meeting.joinCode}
          </Badge>
          <Badge variant="outline" className="text-xs capitalize">
            {connectionState}
          </Badge>
          <Button variant="outline" size="sm" onClick={handleCopyInvite}>
            {copied ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            Invite
          </Button>
        </div>
      </div>

      {mediaError && (
        <div className="border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-700 dark:text-amber-300">
          {mediaError}
        </div>
      )}

      {/* Main Stage + Optional Side Drawer */}
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Stage */}
        <div className="flex min-w-0 flex-1 flex-col gap-3 bg-zinc-950 p-3 sm:p-4">
          {/* Presenter Spotlight (works in BOTH Audio-Only and Video modes) */}
          {hasPresenterSpotlight && (
            <div className="relative overflow-hidden rounded-xl border border-zinc-800 bg-black">
              <div className="absolute left-3 top-3 z-10 flex items-center gap-2 rounded-full bg-zinc-900/85 px-3 py-1 text-xs font-medium text-white">
                <Monitor className="h-3.5 w-3.5 text-emerald-400" />
                {screenSharing && screenStream
                  ? "You are presenting your screen"
                  : `${remotePresenter?.fullName ?? "Participant"} is presenting`}
              </div>
              <StreamVideo
                stream={
                  screenSharing && screenStream
                    ? screenStream
                    : remotePresenter
                      ? remoteStreams[remotePresenter.userId] ?? null
                      : null
                }
                muted={Boolean(screenSharing && screenStream)}
                className="max-h-[48vh] w-full object-contain"
              />
            </div>
          )}

          {/* Participant Tiles Grid */}
          <div
            className={cn(
              "grid min-w-0 flex-1 gap-3",
              hasPresenterSpotlight
                ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4"
                : activeParticipants.length <= 1
                  ? "grid-cols-1"
                  : activeParticipants.length <= 4
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-2 lg:grid-cols-3"
            )}
          >
            {activeParticipants.map((participant) => {
              const isSelf = participant.userId === currentUserId
              const stream = isSelf ? localStream : remoteStreams[participant.userId] ?? null
              const showVideo =
                Boolean(stream) &&
                participant.videoEnabled &&
                stream!.getVideoTracks().some((t) => t.enabled)

              return (
                <div
                  key={participant.userId}
                  className={cn(
                    "relative flex min-h-[160px] flex-col items-center justify-center overflow-hidden rounded-xl border bg-zinc-900 text-zinc-100",
                    participant.handRaised
                      ? "border-amber-400 ring-1 ring-amber-400/50"
                      : "border-zinc-800"
                  )}
                >
                  {showVideo ? (
                    <StreamVideo
                      stream={stream}
                      muted={isSelf}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <>
                      {/* Still attach hidden audio element for remote audio-only streams */}
                      {!isSelf && stream && (
                        <StreamVideo stream={stream} muted={false} className="hidden" />
                      )}
                      <div className="flex flex-col items-center gap-2.5 p-4 text-center">
                        <Avatar
                          className={cn(
                            "h-16 w-16 border-2",
                            participant.audioMuted
                              ? "border-zinc-700"
                              : "border-emerald-500/70"
                          )}
                        >
                          <AvatarFallback className="bg-zinc-800 text-base font-semibold text-zinc-100">
                            {getInitials(participant.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <p className="max-w-full truncate text-sm font-medium">
                          {participant.fullName} {isSelf ? "(You)" : ""}
                        </p>
                      </div>
                    </>
                  )}

                  {/* Top-right badges (Hand Raised / Screen Sharing) */}
                  <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                    {participant.handRaised && (
                      <Badge className="gap-1 bg-amber-500 text-zinc-950 hover:bg-amber-500">
                        <Hand className="h-3 w-3" />
                        Hand
                      </Badge>
                    )}
                    {participant.screenSharing && (
                      <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                        <Monitor className="h-3 w-3" />
                        Presenting
                      </Badge>
                    )}
                  </div>

                  {/* Bottom-left Name & Mic Indicator */}
                  <div className="absolute bottom-2.5 left-2.5 flex max-w-[calc(100%-1.25rem)] items-center gap-1.5 rounded-md bg-zinc-950/80 px-2 py-1 text-xs backdrop-blur">
                    {participant.audioMuted ? (
                      <MicOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <span className="truncate">
                      {participant.fullName}
                      {isSelf ? " (You)" : ""}
                    </span>
                    {participant.role === "HOST" && (
                      <Badge variant="secondary" className="h-4 px-1 text-[10px]">
                        Host
                      </Badge>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Side Drawer: Participants or Notes & Whiteboard */}
        {sidePanel !== "none" && (
          <aside className="flex w-full shrink-0 flex-col border-t bg-background lg:w-80 lg:border-l lg:border-t-0">
            <div className="flex items-center justify-between border-b px-4 py-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                {sidePanel === "participants" ? (
                  <>
                    <Users className="h-4 w-4" />
                    Participants ({activeParticipants.length})
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4" />
                    Notes & Whiteboard
                  </>
                )}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                aria-label="Close side panel"
                onClick={() => setSidePanel("none")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {sidePanel === "participants" ? (
              <div className="flex-1 space-y-2 overflow-y-auto p-3">
                {activeParticipants.map((p) => {
                  const isSelf = p.userId === currentUserId
                  return (
                    <div
                      key={p.userId}
                      className="flex items-center justify-between gap-2 rounded-lg border p-2.5"
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar className="h-8 w-8 shrink-0">
                          <AvatarFallback className="text-xs">
                            {getInitials(p.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">
                            {p.fullName} {isSelf ? "(You)" : ""}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {p.role === "HOST" ? "Host" : "Participant"}
                            {p.handRaised ? " • Hand raised" : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {p.audioMuted ? (
                          <MicOff className="h-4 w-4 text-muted-foreground" />
                        ) : (
                          <Mic className="h-4 w-4 text-emerald-500" />
                        )}
                        {isHostOrAdmin && !isSelf && !p.audioMuted && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 px-2 text-xs"
                            disabled={hostMuteMutation.isPending}
                            onClick={() => handleHostMute(p.userId)}
                          >
                            Mute
                          </Button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-3">
                <div className="rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <PenTool className="h-3.5 w-3.5" />
                        Collaborative Whiteboard
                      </p>
                      <p className="truncate text-sm font-medium">
                        {meeting.whiteboardTitle || "Workspace Whiteboards"}
                      </p>
                    </div>
                    <Link
                      to="/app/whiteboards"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-8 items-center justify-center rounded-md border bg-background px-3 text-xs font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      Open
                      <ExternalLink className="ml-1.5 h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="flex flex-1 flex-col gap-2">
                  <label
                    htmlFor="live-meeting-notes"
                    className="text-xs font-medium text-muted-foreground"
                  >
                    Shared Meeting Notes (synced in real time)
                  </label>
                  <Textarea
                    id="live-meeting-notes"
                    value={notesDraft}
                    onChange={(e) => setNotesDraft(e.target.value)}
                    placeholder="Capture decisions, action items, and follow-ups..."
                    className="min-h-[220px] flex-1 resize-none"
                  />
                  <Button
                    size="sm"
                    onClick={handleSaveNotes}
                    disabled={updateNotesMutation.isPending}
                  >
                    {updateNotesMutation.isPending ? (
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Save className="mr-1.5 h-3.5 w-3.5" />
                    )}
                    Save & Sync Notes
                  </Button>
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* Bottom Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/40 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={audioMuted ? "destructive" : "secondary"}
            size="sm"
            aria-label={audioMuted ? "Unmute microphone" : "Mute microphone"}
            onClick={toggleAudio}
          >
            {audioMuted ? (
              <MicOff className="mr-1.5 h-4 w-4" />
            ) : (
              <Mic className="mr-1.5 h-4 w-4" />
            )}
            {audioMuted ? "Unmute" : "Mute"}
          </Button>

          <Button
            type="button"
            variant={videoEnabled ? "secondary" : "outline"}
            size="sm"
            aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
            onClick={() => void toggleVideo()}
          >
            {videoEnabled ? (
              <Video className="mr-1.5 h-4 w-4" />
            ) : (
              <VideoOff className="mr-1.5 h-4 w-4" />
            )}
            {videoEnabled ? "Stop Video" : "Start Video"}
          </Button>

          <Button
            type="button"
            variant={screenSharing ? "default" : "outline"}
            size="sm"
            aria-label={screenSharing ? "Stop screen sharing" : "Share screen"}
            onClick={() => void toggleScreenShare()}
          >
            {screenSharing ? (
              <MonitorOff className="mr-1.5 h-4 w-4" />
            ) : (
              <Monitor className="mr-1.5 h-4 w-4" />
            )}
            {screenSharing ? "Stop Share" : "Share Screen"}
          </Button>

          <Button
            type="button"
            variant={handRaised ? "default" : "outline"}
            size="sm"
            aria-label={handRaised ? "Lower hand" : "Raise hand"}
            onClick={toggleHandRaise}
          >
            <Hand className="mr-1.5 h-4 w-4" />
            {handRaised ? "Lower Hand" : "Raise Hand"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={sidePanel === "participants" ? "default" : "outline"}
            size="sm"
            onClick={() =>
              setSidePanel((p) => (p === "participants" ? "none" : "participants"))
            }
          >
            <Users className="mr-1.5 h-4 w-4" />
            People ({activeParticipants.length})
          </Button>

          <Button
            type="button"
            variant={sidePanel === "notes" ? "default" : "outline"}
            size="sm"
            onClick={() => setSidePanel((p) => (p === "notes" ? "none" : "notes"))}
          >
            <FileText className="mr-1.5 h-4 w-4" />
            Notes
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            disabled={leaveMutation.isPending}
            onClick={handleLeave}
          >
            <PhoneOff className="mr-1.5 h-4 w-4" />
            Leave
          </Button>

          {isHostOrAdmin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="border-destructive/40 text-destructive hover:bg-destructive hover:text-destructive-foreground"
              disabled={endMutation.isPending}
              onClick={handleEndForAll}
            >
              <ShieldAlert className="mr-1.5 h-4 w-4" />
              End for All
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
