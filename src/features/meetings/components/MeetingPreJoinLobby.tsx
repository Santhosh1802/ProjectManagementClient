import { useEffect, useRef, useState } from "react"
import {
  ArrowLeft,
  Check,
  Copy,
  Headphones,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Users,
  Video,
  VideoOff,
} from "lucide-react"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "@/components/ui/toast"
import { useMediaDevices } from "../hooks/useWebRtcMeeting"
import type { Meeting } from "../types/meetings.types"

interface MeetingPreJoinLobbyProps {
  meeting: Meeting
  currentUserName: string
  isJoining: boolean
  onBack: () => void
  onJoin: (options: {
    audioMuted: boolean
    videoEnabled: boolean
    audioDeviceId?: string
    videoDeviceId?: string
  }) => void
}

export function MeetingPreJoinLobby({
  meeting,
  currentUserName,
  isJoining,
  onBack,
  onJoin,
}: MeetingPreJoinLobbyProps) {
  const isAudioOnly = meeting.mode === "AUDIO_ONLY"
  const [audioMuted, setAudioMuted] = useState(false)
  const [videoEnabled, setVideoEnabled] = useState(!isAudioOnly)
  const [selectedAudioId, setSelectedAudioId] = useState<string>("")
  const [selectedVideoId, setSelectedVideoId] = useState<string>("")
  const [previewError, setPreviewError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  const videoRef = useRef<HTMLVideoElement | null>(null)
  const previewStreamRef = useRef<MediaStream | null>(null)

  const { audioInputs, videoInputs, refreshDevices } = useMediaDevices()

  // Live camera preview in lobby when videoEnabled is true
  useEffect(() => {
    let cancelled = false

    async function startPreview() {
      previewStreamRef.current?.getTracks().forEach((t) => t.stop())
      previewStreamRef.current = null
      if (videoRef.current) {
        videoRef.current.srcObject = null
      }

      if (!videoEnabled) {
        setPreviewError(null)
        return
      }
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setPreviewError("Camera preview unavailable in this environment.")
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: selectedVideoId ? { deviceId: { ideal: selectedVideoId } } : true,
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        previewStreamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
        }
        setPreviewError(null)
        void refreshDevices()
      } catch {
        if (!cancelled) {
          setPreviewError("Camera permission denied or no camera detected.")
        }
      }
    }

    void startPreview()

    return () => {
      cancelled = true
      previewStreamRef.current?.getTracks().forEach((t) => t.stop())
      previewStreamRef.current = null
    }
  }, [videoEnabled, selectedVideoId, refreshDevices])

  const handleCopyInvite = async () => {
    const inviteUrl = `${window.location.origin}/app/meetings/${meeting.id}`
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      toast.add({ title: "Meeting invite link copied", type: "success" })
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.add({ title: "Failed to copy link", type: "error" })
    }
  }

  const initials = currentUserName
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "ME"

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="mr-1.5 h-4 w-4" />
          Back to Meetings
        </Button>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="font-mono text-xs">
            Code: {meeting.joinCode}
          </Badge>
          <Button variant="outline" size="sm" onClick={handleCopyInvite}>
            {copied ? (
              <Check className="mr-1.5 h-3.5 w-3.5 text-emerald-500" />
            ) : (
              <Copy className="mr-1.5 h-3.5 w-3.5" />
            )}
            Copy Invite Link
          </Button>
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left: Live Media Preview */}
        <Card className="min-w-0 overflow-hidden border-zinc-800/40 lg:col-span-3">
          <div className="relative flex aspect-video w-full items-center justify-center overflow-hidden bg-gradient-to-b from-zinc-950 via-zinc-900 to-zinc-950 text-zinc-100">
            {/* Live Status Pill */}
            <div className="absolute left-3 top-3 z-10 flex items-center gap-1.5 rounded-full bg-zinc-950/75 px-2.5 py-1 text-[11px] font-medium text-zinc-200 backdrop-blur">
              {audioMuted ? (
                <MicOff className="h-3 w-3 text-rose-400" />
              ) : (
                <Mic className="h-3 w-3 text-emerald-400" />
              )}
              <span>{audioMuted ? "Mic muted" : "Mic ready"}</span>
              <span className="text-zinc-500">•</span>
              <span>{videoEnabled ? "Camera on" : "Audio-only"}</span>
            </div>
            {videoEnabled && !previewError ? (
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center gap-3 px-4 text-center">
                <Avatar className="h-20 w-20 border-2 border-primary/40">
                  <AvatarFallback className="bg-primary/20 text-xl font-semibold text-primary-foreground">
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-1">
                  <p className="text-sm font-medium">{currentUserName}</p>
                  <p className="text-xs text-zinc-400">
                    {isAudioOnly && !videoEnabled
                      ? "Audio-Only Huddle — camera is off (screen share available in room)"
                      : previewError || "Camera is turned off"}
                  </p>
                </div>
              </div>
            )}

            <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full bg-zinc-900/90 px-3 py-1.5 backdrop-blur">
              <Button
                type="button"
                size="icon"
                variant={audioMuted ? "destructive" : "secondary"}
                className="h-10 w-10 rounded-full"
                aria-label={audioMuted ? "Unmute microphone" : "Mute microphone"}
                onClick={() => setAudioMuted((v) => !v)}
              >
                {audioMuted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Button
                type="button"
                size="icon"
                variant={videoEnabled ? "secondary" : "destructive"}
                className="h-10 w-10 rounded-full"
                aria-label={videoEnabled ? "Turn camera off" : "Turn camera on"}
                onClick={() => setVideoEnabled((v) => !v)}
              >
                {videoEnabled ? (
                  <Video className="h-4 w-4" />
                ) : (
                  <VideoOff className="h-4 w-4" />
                )}
              </Button>
            </div>
          </div>

          <CardContent className="grid grid-cols-1 gap-3 pt-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <Label className="text-xs text-muted-foreground">Microphone</Label>
              <Select
                value={selectedAudioId || "__default__"}
                onValueChange={(v) => setSelectedAudioId(!v || v === "__default__" ? "" : v)}
              >
                <SelectTrigger aria-label="Select microphone" className="w-full min-w-0">
                  <SelectValue placeholder="System Default">
                    {selectedAudioId
                      ? audioInputs.find((d) => d.deviceId === selectedAudioId)?.label ??
                        "Selected Microphone"
                      : "System Default"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__default__">System Default</SelectItem>
                  {audioInputs.map((d) => (
                    <SelectItem key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="min-w-0 space-y-1.5">
              <Label className="text-xs text-muted-foreground">Camera</Label>
              <Select
                value={selectedVideoId || "__default__"}
                onValueChange={(v) => setSelectedVideoId(!v || v === "__default__" ? "" : v)}
              >
                <SelectTrigger aria-label="Select camera" className="w-full min-w-0">
                  <SelectValue placeholder="System Default">
                    {selectedVideoId
                      ? videoInputs.find((d) => d.deviceId === selectedVideoId)?.label ??
                        "Selected Camera"
                      : "System Default"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__default__">System Default</SelectItem>
                  {videoInputs.map((d) => (
                    <SelectItem key={d.deviceId} value={d.deviceId}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        {/* Right: Meeting Details & Join CTA */}
        <Card className="flex min-w-0 flex-col justify-between lg:col-span-2">
          <CardHeader className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={meeting.status === "LIVE" ? "default" : "secondary"}>
                {meeting.status}
              </Badge>
              <Badge variant="outline" className="gap-1">
                {isAudioOnly ? (
                  <>
                    <Headphones className="h-3 w-3" /> Audio-Only Huddle
                  </>
                ) : (
                  <>
                    <Video className="h-3 w-3" /> Video Meeting
                  </>
                )}
              </Badge>
            </div>
            <CardTitle className="break-words text-xl">{meeting.title}</CardTitle>
            {meeting.description && (
              <CardDescription className="break-words">
                {meeting.description}
              </CardDescription>
            )}
          </CardHeader>

          <CardContent className="space-y-4">
            <div className="space-y-2 rounded-lg border bg-muted/30 p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Host</span>
                <span className="truncate font-medium">{meeting.hostName}</span>
              </div>
              {meeting.projectName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Project</span>
                  <span className="truncate font-medium">{meeting.projectName}</span>
                </div>
              )}
              {meeting.chatChannelName && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Chat Channel</span>
                  <span className="truncate font-medium">#{meeting.chatChannelName}</span>
                </div>
              )}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">In Call Now</span>
                <span className="flex items-center gap-1 font-medium">
                  <Users className="h-3.5 w-3.5" />
                  {meeting.activeParticipantCount}
                </span>
              </div>
            </div>

            {meeting.status === "ENDED" ? (
              <div className="rounded-lg border border-destructive/30 bg-destructive/10 p-3 text-center text-sm text-destructive">
                This meeting has already ended.
              </div>
            ) : (
              <div className="space-y-2">
                <Button
                  className="w-full"
                  size="lg"
                  disabled={isJoining}
                  onClick={() => {
                    previewStreamRef.current?.getTracks().forEach((t) => t.stop())
                    onJoin({
                      audioMuted,
                      videoEnabled,
                      audioDeviceId: selectedAudioId || undefined,
                      videoDeviceId: selectedVideoId || undefined,
                    })
                  }}
                >
                  {isJoining ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <PhoneCall className="mr-2 h-4 w-4" />
                  )}
                  {videoEnabled ? "Join with Video" : "Join Audio-Only"}
                </Button>
                {videoEnabled && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    disabled={isJoining}
                    onClick={() => {
                      previewStreamRef.current?.getTracks().forEach((t) => t.stop())
                      onJoin({
                        audioMuted,
                        videoEnabled: false,
                        audioDeviceId: selectedAudioId || undefined,
                        videoDeviceId: selectedVideoId || undefined,
                      })
                    }}
                  >
                    <Headphones className="mr-2 h-4 w-4" />
                    Join Audio-Only Instead
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
