import React, { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  Hand,
  Headphones,
  LayoutGrid,
  Loader2,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Monitor,
  MonitorOff,
  PanelBottomClose,
  PanelBottomOpen,
  PenTool,
  PhoneOff,
  Pin,
  PinOff,
  Radio,
  Save,
  ShieldAlert,
  Smile,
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

const REACTION_EMOJIS = ["👍", "👏", "🎉", "❤️", "🔥"]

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
  const roomContainerRef = useRef<HTMLDivElement | null>(null)

  const [sidePanel, setSidePanel] = useState<"none" | "participants" | "notes">("none")
  const [notesDraft, setNotesDraft] = useState(meeting.meetingNotes ?? "")
  const [copied, setCopied] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [isTheaterMode, setIsTheaterMode] = useState(false)
  const [pinnedUserId, setPinnedUserId] = useState<string | null>(null)
  const [hideSelfScreenPreview, setHideSelfScreenPreview] = useState(false)
  const [showFilmstrip, setShowFilmstrip] = useState(true)
  const [showReactionTray, setShowReactionTray] = useState(false)

  useEffect(() => {
    setNotesDraft(meeting.meetingNotes ?? "")
  }, [meeting.meetingNotes])

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }
    document.addEventListener("fullscreenchange", onFsChange)
    return () => document.removeEventListener("fullscreenchange", onFsChange)
  }, [])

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
    recentReactions,
    mediaError,
    connectionState,
    toggleAudio,
    toggleVideo,
    toggleScreenShare,
    stopScreenShare,
    toggleHandRaise,
    sendReaction,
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

  const toggleFullscreen = useCallback(async () => {
    const el = roomContainerRef.current
    if (!el) return
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen()
      } else {
        setIsTheaterMode((v) => !v)
      }
    } catch {
      setIsTheaterMode((v) => !v)
    }
  }, [])

  // In-call keyboard shortcuts (M = mute, V = camera, H = hand, F = fullscreen)
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const key = e.key.toLowerCase()
      if (key === "m") {
        e.preventDefault()
        toggleAudio()
      } else if (key === "v") {
        e.preventDefault()
        void toggleVideo()
      } else if (key === "h") {
        e.preventDefault()
        toggleHandRaise()
      } else if (key === "f") {
        e.preventDefault()
        void toggleFullscreen()
      }
    }
    window.addEventListener("keydown", handleKey)
    return () => window.removeEventListener("keydown", handleKey)
  }, [toggleAudio, toggleVideo, toggleHandRaise, toggleFullscreen])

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

  const pinnedParticipant = useMemo(
    () =>
      pinnedUserId
        ? activeParticipants.find((p) => p.userId === pinnedUserId) ?? null
        : null,
    [activeParticipants, pinnedUserId]
  )

  const handleLeave = async () => {
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        // Ignore fullscreen exit errors
      }
    }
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

  const hasScreenShareSpotlight =
    Boolean(screenSharing && screenStream) || Boolean(remotePresenter)
  const hasSpotlight = hasScreenShareSpotlight || Boolean(pinnedParticipant)
  const isExpanded = isFullscreen || isTheaterMode

  return (
    <div
      ref={roomContainerRef}
      className={cn(
        "flex w-full min-w-0 flex-col overflow-hidden bg-zinc-950 text-zinc-100 shadow-xl transition-all",
        isExpanded
          ? "fixed inset-0 z-50 h-screen w-screen rounded-none border-0"
          : "h-[calc(100vh-8.5rem)] min-h-[540px] max-h-[860px] rounded-2xl border border-zinc-800"
      )}
    >
      {/* Studio Top Bar */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-zinc-800/80 bg-zinc-900/85 px-4 py-2.5 backdrop-blur">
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

          {hasSpotlight && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowFilmstrip((v) => !v)}
              title={showFilmstrip ? "Hide participant strip" : "Show participant strip"}
              className="h-8 border-zinc-700 bg-zinc-800/70 px-2.5 text-xs text-zinc-100 hover:bg-zinc-700 hover:text-white"
            >
              {showFilmstrip ? (
                <PanelBottomClose className="h-3.5 w-3.5 sm:mr-1.5" />
              ) : (
                <PanelBottomOpen className="h-3.5 w-3.5 sm:mr-1.5" />
              )}
              <span className="hidden md:inline">
                {showFilmstrip ? "Hide Strip" : "Show Strip"}
              </span>
            </Button>
          )}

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
            <span className="hidden font-mono sm:inline">{meeting.joinCode}</span>
            <span className="sm:hidden">Invite</span>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => void toggleFullscreen()}
            aria-label={isExpanded ? "Exit full screen" : "Enter full screen"}
            title={isExpanded ? "Exit full screen (F)" : "Full screen (F)"}
            className="h-8 w-8 border-zinc-700 bg-zinc-800/70 text-zinc-100 hover:bg-zinc-700 hover:text-white"
          >
            {isExpanded ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </Button>
        </div>
      </header>

      {/* Active Screen-Sharing Control Banner */}
      {screenSharing && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-emerald-500/30 bg-emerald-600/15 px-4 py-2 text-xs text-emerald-200">
          <div className="flex min-w-0 items-center gap-2">
            <Monitor className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="truncate font-medium">
              You are presenting your screen to everyone in this meeting
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setHideSelfScreenPreview((v) => !v)}
              className="h-7 border-emerald-500/40 bg-zinc-900/70 px-2.5 text-xs text-emerald-200 hover:bg-zinc-800"
            >
              {hideSelfScreenPreview ? (
                <>
                  <Eye className="mr-1 h-3.5 w-3.5" />
                  Show Preview
                </>
              ) : (
                <>
                  <EyeOff className="mr-1 h-3.5 w-3.5" />
                  Hide Preview
                </>
              )}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="destructive"
              onClick={stopScreenShare}
              className="h-7 px-2.5 text-xs"
            >
              <MonitorOff className="mr-1 h-3.5 w-3.5" />
              Stop Presenting
            </Button>
          </div>
        </div>
      )}

      {mediaError && (
        <div className="shrink-0 border-b border-amber-500/30 bg-amber-500/10 px-4 py-1.5 text-xs text-amber-300">
          {mediaError}
        </div>
      )}

      {/* Main Stage + Bounded Side Drawer */}
      <div className="relative flex min-h-0 min-w-0 flex-1 overflow-hidden">
        {/* Stage Canvas */}
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto bg-gradient-to-b from-zinc-950 via-zinc-900/70 to-zinc-950 p-3 sm:p-4">
          {/* Floating Live Reactions Overlay */}
          {recentReactions.length > 0 && (
            <div className="pointer-events-none absolute bottom-4 left-4 z-20 flex flex-col gap-1.5">
              {recentReactions.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center gap-1.5 rounded-full border border-zinc-700/70 bg-zinc-900/90 px-3 py-1 text-xs text-zinc-100 shadow-lg backdrop-blur animate-in fade-in slide-in-from-bottom-2"
                >
                  <span className="text-base leading-none">{r.emoji}</span>
                  <span className="max-w-[140px] truncate font-medium">{r.senderName}</span>
                </div>
              ))}
            </div>
          )}

          {/* Screen-Share Presenter Spotlight */}
          {hasScreenShareSpotlight && (
            <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-zinc-800 bg-black">
              <div className="absolute left-3 top-3 z-10 flex max-w-[calc(100%-5rem)] items-center gap-2 rounded-full bg-zinc-900/90 px-3 py-1 text-xs font-medium text-white shadow backdrop-blur">
                <Monitor className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate">
                  {screenSharing && screenStream
                    ? "Your Shared Screen"
                    : `${remotePresenter?.fullName ?? "Participant"}'s Screen`}
                </span>
              </div>

              <Button
                type="button"
                size="icon"
                variant="secondary"
                onClick={() => void toggleFullscreen()}
                aria-label="Toggle presenter full screen"
                className="absolute right-3 top-3 z-10 h-8 w-8 rounded-full bg-zinc-900/80 text-zinc-100 hover:bg-zinc-800"
              >
                {isExpanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </Button>

              {screenSharing && hideSelfScreenPreview ? (
                <div className="flex flex-col items-center gap-3 px-6 text-center">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                    <Monitor className="h-7 w-7" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-100">
                      Screen preview hidden to avoid mirror effect
                    </p>
                    <p className="text-xs text-zinc-400">
                      Other participants still see your shared screen clearly.
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setHideSelfScreenPreview(false)}
                    className="border-zinc-700 bg-zinc-900 text-zinc-100 hover:bg-zinc-800"
                  >
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    Show Local Preview
                  </Button>
                </div>
              ) : (
                <StreamVideo
                  stream={
                    screenSharing && screenStream
                      ? screenStream
                      : remotePresenter
                        ? remoteStreams[remotePresenter.userId] ?? null
                        : null
                  }
                  muted={Boolean(screenSharing && screenStream)}
                  className="h-full w-full object-contain"
                />
              )}
            </div>
          )}

          {/* Pinned Participant Spotlight (when no screen share is active) */}
          {!hasScreenShareSpotlight && pinnedParticipant && (
            <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden rounded-xl border border-primary/50 bg-zinc-900">
              {(() => {
                const isSelf = pinnedParticipant.userId === currentUserId
                const stream = isSelf
                  ? localStream
                  : remoteStreams[pinnedParticipant.userId] ?? null
                const showVideo =
                  Boolean(stream) &&
                  pinnedParticipant.videoEnabled &&
                  stream!.getVideoTracks().some((t) => t.enabled)

                return (
                  <>
                    {showVideo ? (
                      <StreamVideo
                        stream={stream}
                        muted={isSelf}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 p-6 text-center">
                        <Avatar className="h-24 w-24 border-2 border-primary/50">
                          <AvatarFallback className="bg-zinc-800 text-2xl font-semibold">
                            {getInitials(pinnedParticipant.fullName)}
                          </AvatarFallback>
                        </Avatar>
                        <p className="text-base font-semibold">
                          {pinnedParticipant.fullName} {isSelf ? "(You)" : ""}
                        </p>
                      </div>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setPinnedUserId(null)}
                      className="absolute right-3 top-3 z-10 h-8 gap-1 rounded-full bg-zinc-900/85 text-xs text-zinc-100 hover:bg-zinc-800"
                    >
                      <PinOff className="h-3.5 w-3.5" />
                      Unpin
                    </Button>
                  </>
                )
              })()}
            </div>
          )}

          {/* Participant Tiles Grid (or collapsible compact filmstrip during spotlight) */}
          {(!hasSpotlight || showFilmstrip) && (
            <div
              className={cn(
                "min-w-0",
                hasSpotlight
                  ? "flex shrink-0 gap-2.5 overflow-x-auto pb-1"
                  : cn(
                      "grid flex-1 place-content-center gap-3",
                      activeParticipants.length === 1
                        ? "mx-auto w-full max-w-4xl grid-cols-1"
                        : activeParticipants.length <= 4
                          ? "grid-cols-1 sm:grid-cols-2"
                          : "grid-cols-2 lg:grid-cols-3"
                    )
              )}
            >
              {activeParticipants.map((participant) => {
                const isSelf = participant.userId === currentUserId
                const isPinned = pinnedUserId === participant.userId
                const stream = isSelf ? localStream : remoteStreams[participant.userId] ?? null
                const showVideo =
                  Boolean(stream) &&
                  participant.videoEnabled &&
                  stream!.getVideoTracks().some((t) => t.enabled)

                return (
                  <div
                    key={participant.userId}
                    className={cn(
                      "group relative flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl border bg-zinc-900/90 text-zinc-100 transition-all",
                      hasSpotlight
                        ? "h-28 w-44 shrink-0"
                        : activeParticipants.length === 1
                          ? isExpanded
                            ? "aspect-video max-h-[72vh] w-full"
                            : "aspect-video max-h-[56vh] w-full"
                          : "aspect-video min-h-[160px] w-full",
                      participant.handRaised
                        ? "border-amber-400 ring-2 ring-amber-400/40"
                        : isPinned
                          ? "border-primary ring-1 ring-primary/50"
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
                                hasSpotlight ? "h-10 w-10" : "h-16 w-16 sm:h-20 sm:w-20"
                              )}
                            >
                              <AvatarFallback className="bg-zinc-800 text-base font-semibold text-zinc-100">
                                {getInitials(participant.fullName)}
                              </AvatarFallback>
                            </Avatar>
                          </div>
                          {!hasSpotlight && (
                            <p className="max-w-full truncate text-sm font-medium text-zinc-200">
                              {participant.fullName}
                              {isSelf ? " (You)" : ""}
                            </p>
                          )}
                        </div>
                      </>
                    )}

                    {/* Pin button on hover */}
                    <button
                      type="button"
                      onClick={() =>
                        setPinnedUserId((curr) =>
                          curr === participant.userId ? null : participant.userId
                        )
                      }
                      aria-label={isPinned ? "Unpin participant" : "Pin participant"}
                      title={isPinned ? "Unpin" : "Pin to spotlight"}
                      className="absolute left-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-zinc-950/75 text-zinc-200 opacity-0 backdrop-blur transition-opacity hover:bg-zinc-800 group-hover:opacity-100 focus:opacity-100"
                    >
                      {isPinned ? (
                        <PinOff className="h-3.5 w-3.5 text-primary" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </button>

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
                      {participant.role === "HOST" && !hasSpotlight && (
                        <span className="shrink-0 rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                          Host
                        </span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {/* Helpful solo-call waiting pill */}
          {activeParticipants.length === 1 && !hasSpotlight && (
            <div className="mx-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/80 px-4 py-1.5 text-xs text-zinc-400">
              <UserPlus className="h-3.5 w-3.5 shrink-0 text-primary" />
              <span>Waiting for others • Invite code:</span>
              <code className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-zinc-200">
                {meeting.joinCode}
              </code>
              <span className="hidden text-zinc-500 md:inline">
                • Shortcuts: M Mute · V Camera · H Hand · F Fullscreen
              </span>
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
      <footer className="relative flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-zinc-800/80 bg-zinc-900/95 px-4 py-3 backdrop-blur">
        {/* Floating Quick Reactions Tray */}
        {showReactionTray && (
          <div className="absolute bottom-16 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full border border-zinc-700 bg-zinc-900/95 px-2.5 py-1.5 shadow-xl backdrop-blur">
            {REACTION_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  sendReaction(emoji)
                  setShowReactionTray(false)
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full text-lg transition-transform hover:scale-125 hover:bg-zinc-800"
                aria-label={`React with ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Left: Layout & Code Indicator (desktop) */}
        <div className="hidden min-w-0 items-center gap-2 text-xs text-zinc-400 lg:flex">
          <LayoutGrid className="h-3.5 w-3.5 shrink-0" />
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
            title="Mute / Unmute (M)"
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
            title="Toggle Camera (V)"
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
              screenSharing
                ? "bg-emerald-600 text-white hover:bg-emerald-500"
                : "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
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
            variant={showReactionTray ? "default" : "outline"}
            size="icon"
            className={cn(
              "h-10 w-10 rounded-full",
              !showReactionTray &&
                "border-zinc-700 bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            )}
            aria-label="Send reaction"
            title="Send reaction"
            onClick={() => setShowReactionTray((v) => !v)}
          >
            <Smile className="h-4 w-4" />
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
            title="Raise / Lower Hand (H)"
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
