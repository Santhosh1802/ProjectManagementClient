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
  UserPlus,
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

  return (
    <span className="font-mono text-xs tabular-nums text-zinc-300">{formatted}</span>
  )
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
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[540px] max-h-[860px] w-full min-w-0 flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 text-zinc-100 shadow-xl">
      {/* Studio Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/80 px-4 py-2.5 backdrop-blur">
        <div className="flex min-w-0 flex-1 items-center gap-2.5">
          <Badge className="shrink-0 gap-1 bg-emerald-600/90 text-white hover:bg-emerald-600">
            <Radio className="h-3 w-3 animate-pulse" />
            LIVE
          </Badge>
          <h2 className="min-w-0 truncate text-sm font-semibold text-zinc-100 sm:text-base">
            {meeting.title}
          </h2>
          <Badge
            variant="outline"
            className="hidden shrink-0 gap-1 border-zinc-700 bg-zinc-800/60 text-zinc-300 md:inline-flex"
          >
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

        <div className="flex shrink-0 items-center gap-2">
          <div className="hidden items-center gap-1.5 rounded-full border border-zinc-800 bg-zinc-950/70 px-2.5 py-1 sm:flex">
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                connectionState === "connected"
                  ? "bg-emerald-400"
                  : connectionState === "connecting"
                    ? "animate-pulse bg-amber-400"
                    : "bg-zinc-500"
              )}
            />
            <CallDurationTimer startedAt={meeting.startedAt} />
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyInvite}
            className="h-8 border-zinc-700 bg-zinc-800/70 text-xs text-zinc-100 hover:bg-zinc-700 hover:text-white"
          >
            {copied ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline font-mono">{meeting.joinCode}</span>
            <span className="sm:hidden">Invite</span>
          </Button>
        </div>
      </header>

      {mediaError && (
        <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-300">
          {mediaError}
        </div>
      )}

      {/* Main Stage + Bounded Side Drawer */}
      <div className="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {/* Stage Canvas */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto bg-gradient-to-b from-zinc-950 via-zinc-900/70 to-zinc-950 p-3 sm:p-4">
          {/* Presenter Spotlight */}
          {hasPresenterSpotlight && (
            <div className="relative flex min-h-[240px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-black">
              <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-1.5rem)] items-center gap-2 rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-medium text-white shadow">
                <Monitor className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {screenSharing && screenStream
                    ? "You are presenting your screen"
                    : `${remotePresenter?.fullName ?? "Participant"} is presenting`}
                </span>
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
                className="h-full max-h-[52vh] w-full object-contain"
              />
            </div>
          )}

          {/* Participant Tiles Grid (or compact filmstrip during screen share) */}
          <div
            className={cn(
              "min-w-0",
              hasPresenterSpotlight
                ? "flex shrink-0 gap-2.5 overflow-x-auto pb-1"
                : cn(
                    "grid flex-1 place-content-center gap-3",
                    activeParticipants.length === 1
                      ? "mx-auto w-full max-w-3xl grid-cols-1"
                      : activeParticipants.length === 2
                        ? "grid-cols-1 sm:grid-cols-2"
                        : activeParticipants.length <= 4
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-2 lg:grid-cols-3"
                  )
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
                    "relative flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border bg-zinc-900/90 text-zinc-100 transition-all",
                    hasPresenterSpotlight
                      ? "h-28 w-44 shrink-0"
                      : activeParticipants.length === 1
                        ? "aspect-video max-h-[56vh] w-full"
                        : "aspect-video min-h-[160px] w-full",
                    participant.handRaised
                      ? "border-amber-400 ring-2 ring-amber-400/40"
                      : !participant.audioMuted
                        ? "border-zinc-700/90"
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
                      {!isSelf && stream && (
                        <StreamVideo stream={stream} muted={false} className="hidden" />
                      )}
                      <div className="flex max-w-full flex-col items-center gap-2 px-3 text-center">
                        <div
                          className={cn(
                            "rounded-full p-1 transition-all",
                            !participant.audioMuted &&
                              "ring-2 ring-emerald-500/60 ring-offset-2 ring-offset-zinc-900"
                          )}
                        >
                          <Avatar
                            className={cn(
                              hasPresenterSpotlight ? "h-10 w-10" : "h-16 w-16 sm:h-20 sm:w-20"
                            )}
                          >
                            <AvatarFallback className="bg-zinc-800 text-base font-semibold text-zinc-100">
                              {getInitials(participant.fullName)}
                            </AvatarFallback>
                          </Avatar>
                        </div>
                        {!hasPresenterSpotlight && (
                          <p className="max-w-full truncate text-sm font-medium text-zinc-200">
                            {participant.fullName}
                            {isSelf ? " (You)" : ""}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {/* Top-right status badges */}
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    {participant.handRaised && (
                      <Badge className="h-5 gap-1 bg-amber-500 px-1.5 text-[10px] text-zinc-950 hover:bg-amber-500">
                        <Hand className="h-3 w-3" />
                        Hand
                      </Badge>
                    )}
                    {participant.screenSharing && (
                      <Badge className="h-5 gap-1 bg-emerald-600 px-1.5 text-[10px] text-white hover:bg-emerald-600">
                        <Monitor className="h-3 w-3" />
                        Presenting
                      </Badge>
                    )}
                  </div>

                  {/* Bottom-left glass nameplate */}
                  <div className="absolute bottom-2 left-2 flex max-w-[calc(100%-1rem)] items-center gap-1.5 rounded-full bg-zinc-950/75 px-2.5 py-1 text-xs backdrop-blur-md">
                    {participant.audioMuted ? (
                      <MicOff className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                    ) : (
                      <Mic className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <span className="truncate font-medium text-zinc-100">
                      {participant.fullName}
                      {isSelf ? " (You)" : ""}
                    </span>
                    {participant.role === "HOST" && !hasPresenterSpotlight && (
                      <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                        Host
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          {/* Helpful solo-call waiting pill */}
          {activeParticipants.length === 1 && !hasPresenterSpotlight && (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-4 py-1.5 text-xs text-zinc-400">
              <UserPlus className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>You’re the first one here. Share invite code</span>
              <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">
                {meeting.joinCode}
              </code>
            </div>
          )}
        </div>

        {/* Bounded Side Drawer: Participants or Notes & Whiteboard */}
        {sidePanel !== "none" && (
          <aside className="flex min-h-0 w-72 shrink-0 flex-col border-l border-zinc-800 bg-background text-foreground sm:w-80">
            <div className="flex shrink-0 items-center justify-between border-b px-3.5 py-2.5">
              <h3 className="flex min-w-0 items-center gap-2 truncate text-sm font-semibold">
                {sidePanel === "participants" ? (
                  <>
                    <Users className="h-4 w-4 shrink-0" />
                    <span className="truncate">Participants ({activeParticipants.length})</span>
                  </>
                ) : (
                  <>
                    <FileText className="h-4 w-4 shrink-0" />
                    <span className="truncate">Notes & Whiteboard</span>
                  </>
                )}
              </h3>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0"
                aria-label="Close side panel"
                onClick={() => setSidePanel("none")}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {sidePanel === "participants" ? (
              <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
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
              <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
                <div className="shrink-0 rounded-lg border bg-muted/30 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <PenTool className="h-3.5 w-3.5 shrink-0" />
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
                      className="inline-flex h-8 shrink-0 items-center justify-center rounded-md border bg-background px-2.5 text-xs font-medium shadow-xs transition-colors hover:bg-accent hover:text-accent-foreground"
                    >
                      Open
                      <ExternalLink className="ml-1 h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>

                <div className="flex min-h-0 flex-1 flex-col gap-2">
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
                    className="min-h-[180px] flex-1 resize-none"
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

      {/* Centered Studio Control Dock */}
      <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-900/95 px-4 py-3 backdrop-blur">
        {/* Left: Quick Mode Indicator (desktop) */}
        <div className="hidden min-w-0 items-center gap-2 text-xs text-zinc-400 lg:flex">
          <span className="truncate font-mono">{meeting.joinCode}</span>
        </div>

        {/* Center: Primary Media Controls */}
        <div className="mx-auto flex flex-wrap items-center justify-center gap-2">
          <Button
            type="button"
            variant={audioMuted ? "destructive" : "secondary"}
            size="sm"
            className={cn(
              "h-10 rounded-full px-3.5",
              !audioMuted && "bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
            )}
            aria-label={audioMuted ? "Unmute microphone" : "Mute microphone"}
            onClick={toggleAudio}
          >
            {audioMuted ? (
              <MicOff className="h-4 w-4 sm:mr-1.5" />
            ) : (
              <Mic className="h-4 w-4 sm:mr-1.5" />
            )}
            <span className="hidden sm:inline">{audioMuted ? "Unmute" : "Mute"}</span>
          </Button>

          <Button
            type="button"
            variant={videoEnabled ? "secondary" : "outline"}
            size="sm"
            className={cn(
              "h-10 rounded-full px-3.5",
              videoEnabled
                ? "bg-zinc-800 text-zinc-100 hover:bg-zinc-700"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            )}
            aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
            onClick={() => void toggleVideo()}
          >
            {videoEnabled ? (
              <Video className="h-4 w-4 sm:mr-1.5" />
            ) : (
              <VideoOff className="h-4 w-4 sm:mr-1.5" />
            )}
            <span className="hidden sm:inline">{videoEnabled ? "Stop Video" : "Camera"}</span>
          </Button>

          <Button
            type="button"
            variant={screenSharing ? "default" : "outline"}
            size="sm"
            className={cn(
              "h-10 rounded-full px-3.5",
              !screenSharing &&
                "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            )}
            aria-label={screenSharing ? "Stop screen sharing" : "Share screen"}
            onClick={() => void toggleScreenShare()}
          >
            {screenSharing ? (
              <MonitorOff className="h-4 w-4 sm:mr-1.5" />
            ) : (
              <Monitor className="h-4 w-4 sm:mr-1.5" />
            )}
            <span className="hidden sm:inline">
              {screenSharing ? "Stop Share" : "Share Screen"}
            </span>
          </Button>

          <Button
            type="button"
            variant={handRaised ? "default" : "outline"}
            size="sm"
            className={cn(
              "h-10 rounded-full px-3.5",
              handRaised
                ? "bg-amber-500 text-zinc-950 hover:bg-amber-400"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            )}
            aria-label={handRaised ? "Lower hand" : "Raise hand"}
            onClick={toggleHandRaise}
          >
            <Hand className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden md:inline">
              {handRaised ? "Lower Hand" : "Raise Hand"}
            </span>
          </Button>

          <Button
            type="button"
            variant="destructive"
            size="sm"
            className="h-10 rounded-full px-4"
            disabled={leaveMutation.isPending}
            onClick={handleLeave}
          >
            <PhoneOff className="h-4 w-4 sm:mr-1.5" />
            <span className="hidden sm:inline">Leave</span>
          </Button>
        </div>

        {/* Right: Side Drawers & Host Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant={sidePanel === "participants" ? "default" : "outline"}
            size="sm"
            className={cn(
              "h-9 rounded-full px-3 text-xs",
              sidePanel !== "participants" &&
                "border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            )}
            onClick={() =>
              setSidePanel((p) => (p === "participants" ? "none" : "participants"))
            }
          >
            <Users className="mr-1.5 h-3.5 w-3.5" />
            People ({activeParticipants.length})
          </Button>

          <Button
            type="button"
            variant={sidePanel === "notes" ? "default" : "outline"}
            size="sm"
            className={cn(
              "h-9 rounded-full px-3 text-xs",
              sidePanel !== "notes" &&
                "border-zinc-700 bg-zinc-900 text-zinc-200 hover:bg-zinc-800"
            )}
            onClick={() => setSidePanel((p) => (p === "notes" ? "none" : "notes"))}
          >
            <FileText className="mr-1.5 h-3.5 w-3.5" />
            Notes
          </Button>

          {isHostOrAdmin && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-full border-rose-500/40 bg-rose-950/40 px-3 text-xs text-rose-300 hover:bg-rose-600 hover:text-white"
              disabled={endMutation.isPending}
              onClick={handleEndForAll}
            >
              <ShieldAlert className="mr-1.5 h-3.5 w-3.5" />
              End for All
            </Button>
          )}
        </div>
      </footer>
    </div>
  )
}
