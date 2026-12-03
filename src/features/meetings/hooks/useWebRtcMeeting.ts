import { useCallback, useEffect, useRef, useState } from "react"
import { Client } from "@stomp/stompjs"
import SockJS from "sockjs-client"
import { useQueryClient } from "@tanstack/react-query"
import { getWebSocketUrl } from "@/config/config"
import { meetingKeys } from "@/lib/queryKeys"
import type {
  IceServerConfig,
  Meeting,
  MeetingParticipant,
  MeetingSignalMessage,
} from "../types/meetings.types"

export interface MediaDeviceOption {
  deviceId: string
  label: string
}

export interface MeetingReactionEvent {
  id: string
  emoji: string
  senderName: string
  timestamp: number
}

interface UseWebRtcMeetingOptions {
  meetingId: string
  currentUserId?: string
  currentUserName?: string
  rtcConfig?: IceServerConfig | null
  joined: boolean
  initialAudioMuted: boolean
  initialVideoEnabled: boolean
  selectedAudioDeviceId?: string
  selectedVideoDeviceId?: string
  onMeetingEnded?: () => void
  onHostMuted?: () => void
  onSyncState?: (state: {
    audioMuted?: boolean
    videoEnabled?: boolean
    screenSharing?: boolean
    handRaised?: boolean
  }) => void
}

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] },
]

function buildIceServers(config?: IceServerConfig | null): RTCIceServer[] {
  if (!config?.iceServers?.length) return DEFAULT_ICE_SERVERS
  return config.iceServers.map((s) => ({
    urls: s.urls,
    ...(s.username ? { username: s.username } : {}),
    ...(s.credential ? { credential: s.credential } : {}),
  }))
}

export function useMediaDevices() {
  const [audioInputs, setAudioInputs] = useState<MediaDeviceOption[]>([])
  const [videoInputs, setVideoInputs] = useState<MediaDeviceOption[]>([])

  const refreshDevices = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.enumerateDevices) {
      return
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      const seenAudio = new Set<string>()
      const seenVideo = new Set<string>()
      const nextAudio: MediaDeviceOption[] = []
      const nextVideo: MediaDeviceOption[] = []

      for (const d of devices) {
        const id = d.deviceId?.trim()
        if (!id || id === "default" || id === "communications") continue
        if (d.kind === "audioinput" && !seenAudio.has(id)) {
          seenAudio.add(id)
          nextAudio.push({
            deviceId: id,
            label: d.label?.trim() || `Microphone ${nextAudio.length + 1}`,
          })
        } else if (d.kind === "videoinput" && !seenVideo.has(id)) {
          seenVideo.add(id)
          nextVideo.push({
            deviceId: id,
            label: d.label?.trim() || `Camera ${nextVideo.length + 1}`,
          })
        }
      }

      setAudioInputs(nextAudio)
      setVideoInputs(nextVideo)
    } catch {
      // Ignore permission-restricted enumeration errors
    }
  }, [])

  useEffect(() => {
    void refreshDevices()
  }, [refreshDevices])

  return { audioInputs, videoInputs, refreshDevices }
}

export function useWebRtcMeeting({
  meetingId,
  currentUserId,
  currentUserName,
  rtcConfig,
  joined,
  initialAudioMuted,
  initialVideoEnabled,
  selectedAudioDeviceId,
  selectedVideoDeviceId,
  onMeetingEnded,
  onHostMuted,
  onSyncState,
}: UseWebRtcMeetingOptions) {
  const queryClient = useQueryClient()

  const [localStream, setLocalStream] = useState<MediaStream | null>(null)
  const [screenStream, setScreenStream] = useState<MediaStream | null>(null)
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({})
  const [audioMuted, setAudioMuted] = useState(initialAudioMuted)
  const [videoEnabled, setVideoEnabled] = useState(initialVideoEnabled)
  const [screenSharing, setScreenSharing] = useState(false)
  const [handRaised, setHandRaised] = useState(false)
  const [recentReactions, setRecentReactions] = useState<MeetingReactionEvent[]>([])
  const [mediaError, setMediaError] = useState<string | null>(null)
  const [connectionState, setConnectionState] = useState<"idle" | "connecting" | "connected">("idle")

  const localStreamRef = useRef<MediaStream | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map())
  const stompRef = useRef<Client | null>(null)

  const onMeetingEndedRef = useRef(onMeetingEnded)
  onMeetingEndedRef.current = onMeetingEnded
  const onHostMutedRef = useRef(onHostMuted)
  onHostMutedRef.current = onHostMuted
  const onSyncStateRef = useRef(onSyncState)
  onSyncStateRef.current = onSyncState

  const sendSignal = useCallback(
    (partial: Omit<MeetingSignalMessage, "meetingId" | "senderUserId" | "senderName">) => {
      const client = stompRef.current
      if (!client?.connected || !currentUserId) return
      const message: MeetingSignalMessage = {
        ...partial,
        meetingId,
        senderUserId: currentUserId,
        senderName: currentUserName ?? "Participant",
      }
      client.publish({
        destination: `/app/meetings/${meetingId}/signal`,
        body: JSON.stringify(message),
      })
    },
    [meetingId, currentUserId, currentUserName]
  )

  const closePeer = useCallback((peerUserId: string) => {
    const pc = peersRef.current.get(peerUserId)
    if (pc) {
      pc.onicecandidate = null
      pc.ontrack = null
      pc.close()
      peersRef.current.delete(peerUserId)
    }
    setRemoteStreams((prev) => {
      if (!(peerUserId in prev)) return prev
      const next = { ...prev }
      delete next[peerUserId]
      return next
    })
  }, [])

  const getOrCreatePeer = useCallback(
    (peerUserId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerUserId)
      if (existing) return existing

      const pc = new RTCPeerConnection({
        iceServers: buildIceServers(rtcConfig),
      })

      // Attach local audio & video (or active screen share) tracks
      const activeLocal = localStreamRef.current
      const activeScreen = screenStreamRef.current
      if (activeLocal) {
        activeLocal.getTracks().forEach((track) => {
          pc.addTrack(track, activeLocal)
        })
      }
      if (activeScreen) {
        const screenVideoTrack = activeScreen.getVideoTracks()[0]
        if (screenVideoTrack) {
          const videoSender = pc.getSenders().find((s) => s.track?.kind === "video")
          if (videoSender) {
            void videoSender.replaceTrack(screenVideoTrack)
          } else {
            pc.addTrack(screenVideoTrack, activeScreen)
          }
        }
      }

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal({
            type: "ICE_CANDIDATE",
            targetUserId: peerUserId,
            candidate: event.candidate.toJSON(),
          })
        }
      }

      pc.ontrack = (event) => {
        const stream = event.streams[0]
        if (stream) {
          setRemoteStreams((prev) => ({ ...prev, [peerUserId]: stream }))
        }
      }

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "closed") {
          closePeer(peerUserId)
        }
      }

      peersRef.current.set(peerUserId, pc)
      return pc
    },
    [rtcConfig, sendSignal, closePeer]
  )

  const initiateOffer = useCallback(
    async (peerUserId: string) => {
      if (typeof RTCPeerConnection === "undefined") return
      try {
        const pc = getOrCreatePeer(peerUserId)
        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        sendSignal({
          type: "OFFER",
          targetUserId: peerUserId,
          sdp: { type: offer.type, sdp: offer.sdp },
        })
      } catch {
        // Ignore transient negotiation errors
      }
    },
    [getOrCreatePeer, sendSignal]
  )

  // Acquire local media stream when joined
  useEffect(() => {
    if (!joined) return
    let cancelled = false

    async function acquireMedia() {
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setMediaError("Media devices are not available in this browser context.")
        return
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: selectedAudioDeviceId ? { deviceId: { ideal: selectedAudioDeviceId } } : true,
          video: initialVideoEnabled
            ? selectedVideoDeviceId
              ? { deviceId: { ideal: selectedVideoDeviceId } }
              : true
            : false,
        })
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        stream.getAudioTracks().forEach((t) => {
          t.enabled = !initialAudioMuted
        })
        localStreamRef.current = stream
        setLocalStream(stream)
        setAudioMuted(initialAudioMuted)
        setVideoEnabled(initialVideoEnabled && stream.getVideoTracks().length > 0)
        setMediaError(null)
      } catch {
        if (!cancelled) {
          setMediaError(
            "Microphone/camera permission denied or unavailable. You are connected in listen-only mode."
          )
          setAudioMuted(true)
          setVideoEnabled(false)
        }
      }
    }

    void acquireMedia()

    return () => {
      cancelled = true
      localStreamRef.current?.getTracks().forEach((t) => t.stop())
      localStreamRef.current = null
      setLocalStream(null)
      screenStreamRef.current?.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
      setScreenStream(null)
      setScreenSharing(false)
    }
  }, [joined, initialAudioMuted, initialVideoEnabled, selectedAudioDeviceId, selectedVideoDeviceId])

  // STOMP signaling subscription
  useEffect(() => {
    if (!joined || !meetingId || !currentUserId) return
    setConnectionState("connecting")

    const client = new Client({
      webSocketFactory: () => new SockJS(getWebSocketUrl()),
      reconnectDelay: 5000,
      debug: () => {},
      onConnect: () => {
        setConnectionState("connected")
        client.subscribe(`/topic/meetings/${meetingId}`, async (frame) => {
          try {
            const signal: MeetingSignalMessage = JSON.parse(frame.body)
            const senderId = signal.senderUserId ?? ""

            if (signal.type === "MEETING_ENDED") {
              void queryClient.invalidateQueries({ queryKey: meetingKeys.detail(meetingId) })
              onMeetingEndedRef.current?.()
              return
            }

            if (signal.type === "REACTION") {
              const emoji = typeof signal.payload?.emoji === "string" ? signal.payload.emoji : "👍"
              const reactionId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
              setRecentReactions((prev) => [
                ...prev.slice(-6),
                {
                  id: reactionId,
                  emoji,
                  senderName: signal.senderName ?? "Participant",
                  timestamp: Date.now(),
                },
              ])
              window.setTimeout(() => {
                setRecentReactions((prev) => prev.filter((r) => r.id !== reactionId))
              }, 3500)
              return
            }

            if (signal.type === "NOTES_UPDATED") {
              const notes = signal.payload?.meetingNotes
              const wbId = signal.payload?.whiteboardId
              const wbTitle = signal.payload?.whiteboardTitle
              queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), (prev) => {
                if (!prev) return prev
                return {
                  ...prev,
                  meetingNotes: typeof notes === "string" ? notes : prev.meetingNotes,
                  whiteboardId: typeof wbId === "string" ? wbId : prev.whiteboardId,
                  whiteboardTitle: typeof wbTitle === "string" ? wbTitle : prev.whiteboardTitle,
                }
              })
              return
            }

            if (signal.type === "HOST_MUTE" && signal.targetUserId === currentUserId) {
              localStreamRef.current?.getAudioTracks().forEach((t) => {
                t.enabled = false
              })
              setAudioMuted(true)
              onHostMutedRef.current?.()
            }

            if (
              signal.type === "PARTICIPANT_JOINED" ||
              signal.type === "STATE_UPDATE" ||
              signal.type === "HOST_MUTE"
            ) {
              const participant = signal.payload?.participant as MeetingParticipant | undefined
              if (participant) {
                queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), (prev) => {
                  if (!prev) return prev
                  const exists = prev.participants.some((p) => p.userId === participant.userId)
                  const nextParticipants = exists
                    ? prev.participants.map((p) =>
                        p.userId === participant.userId ? participant : p
                      )
                    : [...prev.participants, participant]
                  return {
                    ...prev,
                    participants: nextParticipants,
                    activeParticipantCount: nextParticipants.filter(
                      (p) => p.status === "JOINED"
                    ).length,
                  }
                })
              }
              if (signal.type === "PARTICIPANT_JOINED" && senderId && senderId !== currentUserId) {
                await initiateOffer(senderId)
              }
              return
            }

            if (signal.type === "PARTICIPANT_LEFT") {
              const leftUserId = (signal.payload?.userId as string) || senderId
              if (leftUserId) {
                closePeer(leftUserId)
                queryClient.setQueryData<Meeting>(meetingKeys.detail(meetingId), (prev) => {
                  if (!prev) return prev
                  const nextParticipants = prev.participants.map((p) =>
                    p.userId === leftUserId
                      ? { ...p, status: "LEFT" as const, screenSharing: false, handRaised: false }
                      : p
                  )
                  return {
                    ...prev,
                    participants: nextParticipants,
                    activeParticipantCount: nextParticipants.filter(
                      (p) => p.status === "JOINED"
                    ).length,
                  }
                })
              }
              return
            }

            // Peer-to-peer WebRTC signaling
            if (!senderId || senderId === currentUserId) return
            if (signal.targetUserId && signal.targetUserId !== currentUserId) return
            if (typeof RTCPeerConnection === "undefined") return

            if (signal.type === "OFFER" && signal.sdp) {
              const pc = getOrCreatePeer(senderId)
              await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
              const answer = await pc.createAnswer()
              await pc.setLocalDescription(answer)
              sendSignal({
                type: "ANSWER",
                targetUserId: senderId,
                sdp: { type: answer.type, sdp: answer.sdp },
              })
            } else if (signal.type === "ANSWER" && signal.sdp) {
              const pc = peersRef.current.get(senderId)
              if (pc) {
                await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp))
              }
            } else if (signal.type === "ICE_CANDIDATE" && signal.candidate) {
              const pc = peersRef.current.get(senderId)
              if (pc) {
                await pc.addIceCandidate(new RTCIceCandidate(signal.candidate))
              }
            }
          } catch {
            // Ignore malformed STOMP frames
          }
        })
      },
      onDisconnect: () => setConnectionState("idle"),
    })

    stompRef.current = client
    client.activate()

    return () => {
      peersRef.current.forEach((pc) => pc.close())
      peersRef.current.clear()
      setRemoteStreams({})
      void client.deactivate()
      stompRef.current = null
      setConnectionState("idle")
    }
  }, [joined, meetingId, currentUserId, queryClient, initiateOffer, getOrCreatePeer, sendSignal, closePeer])

  const toggleAudio = useCallback(() => {
    const nextMuted = !audioMuted
    localStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !nextMuted
    })
    setAudioMuted(nextMuted)
    onSyncStateRef.current?.({ audioMuted: nextMuted })
  }, [audioMuted])

  const toggleVideo = useCallback(async () => {
    const nextEnabled = !videoEnabled
    const stream = localStreamRef.current

    if (nextEnabled) {
      const existingVideoTrack = stream?.getVideoTracks()[0]
      if (existingVideoTrack) {
        existingVideoTrack.enabled = true
        setVideoEnabled(true)
        onSyncStateRef.current?.({ videoEnabled: true })
        return
      }
      // Upgrade audio-only huddle to camera on demand
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        try {
          const camStream = await navigator.mediaDevices.getUserMedia({
            video: selectedVideoDeviceId
              ? { deviceId: { ideal: selectedVideoDeviceId } }
              : true,
          })
          const camTrack = camStream.getVideoTracks()[0]
          if (camTrack) {
            if (stream) {
              stream.addTrack(camTrack)
              setLocalStream(new MediaStream(stream.getTracks()))
            } else {
              localStreamRef.current = camStream
              setLocalStream(camStream)
            }
            if (!screenStreamRef.current) {
              peersRef.current.forEach((pc) => {
                const videoSender = pc.getSenders().find((s) => s.track?.kind === "video")
                if (videoSender) {
                  void videoSender.replaceTrack(camTrack)
                } else {
                  pc.addTrack(camTrack, localStreamRef.current!)
                }
              })
            }
            setVideoEnabled(true)
            onSyncStateRef.current?.({ videoEnabled: true })
          }
        } catch {
          setMediaError("Unable to access camera. Check browser permissions.")
        }
      }
    } else {
      stream?.getVideoTracks().forEach((track) => {
        track.enabled = false
      })
      setVideoEnabled(false)
      onSyncStateRef.current?.({ videoEnabled: false })
    }
  }, [videoEnabled, selectedVideoDeviceId])

  const stopScreenShare = useCallback(() => {
    const activeScreen = screenStreamRef.current
    if (activeScreen) {
      activeScreen.getTracks().forEach((t) => t.stop())
      screenStreamRef.current = null
      setScreenStream(null)
    }
    const camTrack = localStreamRef.current?.getVideoTracks()[0] ?? null
    peersRef.current.forEach((pc) => {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === "video")
      if (videoSender) {
        void videoSender.replaceTrack(camTrack)
      }
    })
    setScreenSharing(false)
    onSyncStateRef.current?.({ screenSharing: false })
  }, [])

  const toggleScreenShare = useCallback(async () => {
    if (screenSharing) {
      stopScreenShare()
      return
    }
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getDisplayMedia) {
      setMediaError("Screen sharing is not supported in this browser.")
      return
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      })
      const screenTrack = displayStream.getVideoTracks()[0]
      if (!screenTrack) return

      screenTrack.onended = () => {
        stopScreenShare()
      }

      screenStreamRef.current = displayStream
      setScreenStream(displayStream)
      setScreenSharing(true)

      peersRef.current.forEach((pc) => {
        const videoSender = pc.getSenders().find((s) => s.track?.kind === "video")
        if (videoSender) {
          void videoSender.replaceTrack(screenTrack)
        } else {
          pc.addTrack(screenTrack, displayStream)
        }
      })

      onSyncStateRef.current?.({ screenSharing: true })
    } catch {
      // User cancelled screen picker
    }
  }, [screenSharing, stopScreenShare])

  const toggleHandRaise = useCallback(() => {
    const next = !handRaised
    setHandRaised(next)
    onSyncStateRef.current?.({ handRaised: next })
  }, [handRaised])

  const sendReaction = useCallback(
    (emoji: string) => {
      const reactionId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      setRecentReactions((prev) => [
        ...prev.slice(-6),
        {
          id: reactionId,
          emoji,
          senderName: currentUserName ?? "You",
          timestamp: Date.now(),
        },
      ])
      window.setTimeout(() => {
        setRecentReactions((prev) => prev.filter((r) => r.id !== reactionId))
      }, 3500)
      sendSignal({
        type: "REACTION",
        payload: { emoji },
      })
    },
    [currentUserName, sendSignal]
  )

  return {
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
  }
}
