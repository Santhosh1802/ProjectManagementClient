import { useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { format } from "date-fns"
import {
  CalendarClock,
  Headphones,
  History,
  KeyRound,
  Loader2,
  PhoneCall,
  Plus,
  Radio,
  Users,
  Video,
} from "lucide-react"

import PageContainer from "@/components/common/PageContainer"
import PageHeader from "@/components/common/PageHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { toast } from "@/components/ui/toast"
import { useAppSelector } from "@/hooks/redux-hooks"
import { getApiErrorMessage } from "@/lib/apiError"
import { CreateMeetingDialog } from "@/features/meetings/components/CreateMeetingDialog"
import { MeetingCallRoom } from "@/features/meetings/components/MeetingCallRoom"
import { MeetingPreJoinLobby } from "@/features/meetings/components/MeetingPreJoinLobby"
import {
  useCreateMeetingMutation,
  useJoinMeetingMutation,
  useLookupMeetingByCodeMutation,
  useMeetingQuery,
  useMeetingsQuery,
} from "@/features/meetings/hooks/useMeetingsQuery"
import {
  joinByCodeSchema,
  type JoinByCodeFormValues,
} from "@/features/meetings/schemas/meetings.schema"
import type { Meeting, MeetingMode } from "@/features/meetings/types/meetings.types"

function JoinByCodeBar({ onFound }: { onFound: (meetingId: string) => void }) {
  const lookupMutation = useLookupMeetingByCodeMutation()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<JoinByCodeFormValues>({
    resolver: zodResolver(joinByCodeSchema),
    defaultValues: { joinCode: "" },
  })

  const onSubmit = async (values: JoinByCodeFormValues) => {
    try {
      const meeting = await lookupMutation.mutateAsync(values.joinCode)
      reset()
      onFound(meeting.id)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "No meeting found with that join code"),
        type: "error",
      })
    }
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-start"
    >
      <div className="min-w-0 flex-1 sm:w-56">
        <div className="relative">
          <KeyRound className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Join code (e.g. ABC-DEF-123)"
            className="pl-8 uppercase"
            aria-label="Meeting join code"
            {...register("joinCode")}
          />
        </div>
        {errors.joinCode && (
          <p className="mt-1 text-xs text-destructive">{errors.joinCode.message}</p>
        )}
      </div>
      <Button type="submit" variant="outline" disabled={lookupMutation.isPending}>
        {lookupMutation.isPending && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
        Join Code
      </Button>
    </form>
  )
}

function MeetingCard({
  meeting,
  onOpen,
}: {
  meeting: Meeting
  onOpen: (id: string) => void
}) {
  const isAudioOnly = meeting.mode === "AUDIO_ONLY"

  return (
    <Card className="flex min-w-0 flex-col justify-between overflow-hidden transition-colors hover:border-primary/40">
      <CardHeader className="min-w-0 space-y-2 pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {meeting.status === "LIVE" ? (
              <Badge className="gap-1 bg-emerald-600 text-white hover:bg-emerald-600">
                <Radio className="h-3 w-3 animate-pulse" />
                LIVE
              </Badge>
            ) : meeting.status === "SCHEDULED" ? (
              <Badge variant="secondary" className="gap-1">
                <CalendarClock className="h-3 w-3" />
                Scheduled
              </Badge>
            ) : (
              <Badge variant="outline">Ended</Badge>
            )}
            <Badge variant="outline" className="gap-1">
              {isAudioOnly ? (
                <>
                  <Headphones className="h-3 w-3" /> Audio
                </>
              ) : (
                <>
                  <Video className="h-3 w-3" /> Video
                </>
              )}
            </Badge>
          </div>
          <span className="font-mono text-xs text-muted-foreground">
            {meeting.joinCode}
          </span>
        </div>

        <CardTitle className="line-clamp-1 text-base">{meeting.title}</CardTitle>
        {meeting.description && (
          <CardDescription className="line-clamp-2">{meeting.description}</CardDescription>
        )}
      </CardHeader>

      <CardContent className="space-y-3 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="truncate">Host: {meeting.hostName}</span>
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" />
            {meeting.activeParticipantCount} active
          </span>
        </div>

        {(meeting.projectName || meeting.chatChannelName || meeting.scheduledStartAt) && (
          <div className="flex flex-wrap gap-1.5 text-xs">
            {meeting.projectName && (
              <Badge variant="secondary" className="max-w-full truncate font-normal">
                {meeting.projectName}
              </Badge>
            )}
            {meeting.chatChannelName && (
              <Badge variant="secondary" className="max-w-full truncate font-normal">
                #{meeting.chatChannelName}
              </Badge>
            )}
            {meeting.scheduledStartAt && (
              <Badge variant="outline" className="font-normal">
                {format(new Date(meeting.scheduledStartAt), "MMM d, h:mm a")}
              </Badge>
            )}
          </div>
        )}

        <Button
          size="sm"
          className="w-full"
          variant={meeting.status === "ENDED" ? "outline" : "default"}
          onClick={() => onOpen(meeting.id)}
        >
          <PhoneCall className="mr-1.5 h-3.5 w-3.5" />
          {meeting.status === "LIVE"
            ? "Join Call"
            : meeting.status === "SCHEDULED"
              ? "Open Lobby"
              : "View Summary"}
        </Button>
      </CardContent>
    </Card>
  )
}

function MeetingRoomContainer({ meetingId }: { meetingId: string }) {
  const navigate = useNavigate()
  const user = useAppSelector((state) => state.auth.user)
  const { data: meeting, isLoading, error } = useMeetingQuery(meetingId)
  const joinMutation = useJoinMeetingMutation(meetingId)

  const [inCall, setInCall] = useState(false)
  const [joinOptions, setJoinOptions] = useState<{
    audioMuted: boolean
    videoEnabled: boolean
    audioDeviceId?: string
    videoDeviceId?: string
  }>({ audioMuted: false, videoEnabled: true })

  const currentUserId = user?.id ?? ""
  const currentUserName =
    [user?.firstName, user?.lastName].filter(Boolean).join(" ").trim() ||
    user?.email ||
    "You"

  const isHostOrAdmin = useMemo(() => {
    if (!meeting || !user) return false
    const role = user.user_role?.toUpperCase()
    return (
      meeting.hostId === user.id ||
      role === "ADMIN" ||
      role === "SUPER_ADMIN"
    )
  }, [meeting, user])

  if (isLoading) {
    return (
      <PageContainer>
        <div className="space-y-4">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-[460px] w-full rounded-xl" />
        </div>
      </PageContainer>
    )
  }

  if (error || !meeting) {
    return (
      <PageContainer>
        <Card className="mx-auto max-w-lg">
          <CardHeader>
            <CardTitle>Meeting unavailable</CardTitle>
            <CardDescription>
              {getApiErrorMessage(error, "This meeting could not be found or you do not have access.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate("/app/meetings")}>Back to Meetings</Button>
          </CardContent>
        </Card>
      </PageContainer>
    )
  }

  const handleJoin = async (opts: {
    audioMuted: boolean
    videoEnabled: boolean
    audioDeviceId?: string
    videoDeviceId?: string
  }) => {
    try {
      await joinMutation.mutateAsync({
        audioMuted: opts.audioMuted,
        videoEnabled: opts.videoEnabled,
      })
      setJoinOptions(opts)
      setInCall(true)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to join meeting"),
        type: "error",
      })
    }
  }

  return (
    <PageContainer>
      {inCall ? (
        <MeetingCallRoom
          meeting={meeting}
          currentUserId={currentUserId}
          currentUserName={currentUserName}
          isHostOrAdmin={isHostOrAdmin}
          initialAudioMuted={joinOptions.audioMuted}
          initialVideoEnabled={joinOptions.videoEnabled}
          selectedAudioDeviceId={joinOptions.audioDeviceId}
          selectedVideoDeviceId={joinOptions.videoDeviceId}
          onLeaveComplete={() => {
            setInCall(false)
            navigate("/app/meetings")
          }}
        />
      ) : (
        <MeetingPreJoinLobby
          meeting={meeting}
          currentUserName={currentUserName}
          isJoining={joinMutation.isPending}
          onBack={() => navigate("/app/meetings")}
          onJoin={handleJoin}
        />
      )}
    </PageContainer>
  )
}

export default function MeetingsPage() {
  const { meetingId } = useParams<{ meetingId?: string }>()
  const navigate = useNavigate()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [dialogDefaults, setDialogDefaults] = useState<{
    mode: MeetingMode
    instant: boolean
  }>({ mode: "VIDEO", instant: true })

  const { data: meetings = [], isLoading } = useMeetingsQuery()
  const quickCreateMutation = useCreateMeetingMutation()

  if (meetingId) {
    return <MeetingRoomContainer meetingId={meetingId} />
  }

  const liveMeetings = meetings.filter((m) => m.status === "LIVE")
  const scheduledMeetings = meetings.filter((m) => m.status === "SCHEDULED")
  const endedMeetings = meetings.filter((m) => m.status === "ENDED")

  const handleQuickStart = async (mode: MeetingMode) => {
    try {
      const created = await quickCreateMutation.mutateAsync({
        title:
          mode === "AUDIO_ONLY"
            ? `Quick Audio Huddle (${format(new Date(), "h:mm a")})`
            : `Instant Video Meeting (${format(new Date(), "h:mm a")})`,
        mode,
        instant: true,
      })
      navigate(`/app/meetings/${created.id}`)
    } catch (err) {
      toast.add({
        title: getApiErrorMessage(err, "Failed to start meeting"),
        type: "error",
      })
    }
  }

  return (
    <PageContainer>
      <div className="space-y-6">
        <PageHeader
          title="Meetings & Huddles"
          description="Host instant audio-only huddles, audio+video calls, and screen sharing with live meeting notes."
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={quickCreateMutation.isPending}
                onClick={() => void handleQuickStart("AUDIO_ONLY")}
              >
                <Headphones className="mr-1.5 h-4 w-4" />
                Quick Audio Huddle
              </Button>
              <Button
                size="sm"
                disabled={quickCreateMutation.isPending}
                onClick={() => void handleQuickStart("VIDEO")}
              >
                <Video className="mr-1.5 h-4 w-4" />
                Instant Video Call
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setDialogDefaults({ mode: "VIDEO", instant: false })
                  setDialogOpen(true)
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" />
                Schedule
              </Button>
            </div>
          }
        />

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-3">
          <button
            type="button"
            disabled={quickCreateMutation.isPending}
            onClick={() => void handleQuickStart("VIDEO")}
            className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/60 hover:bg-primary/5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Video className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Instant Video Meeting</p>
              <p className="truncate text-xs text-muted-foreground">
                HD video, audio & screen share
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={quickCreateMutation.isPending}
            onClick={() => void handleQuickStart("AUDIO_ONLY")}
            className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-emerald-500/60 hover:bg-emerald-500/5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Headphones className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Quick Audio Huddle</p>
              <p className="truncate text-xs text-muted-foreground">
                Low-latency voice + screen share
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setDialogDefaults({ mode: "VIDEO", instant: false })
              setDialogOpen(true)
            }}
            className="flex min-w-0 items-center gap-3 rounded-xl border bg-card p-4 text-left transition-all hover:border-primary/60 hover:bg-muted/40"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
              <CalendarClock className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">Schedule Meeting</p>
              <p className="truncate text-xs text-muted-foreground">
                Link project, agenda & invite code
              </p>
            </div>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-muted/20 p-4">
          <div className="min-w-0">
            <p className="text-sm font-medium">Have an invite code?</p>
            <p className="text-xs text-muted-foreground">
              Enter a workspace meeting code to jump straight into the pre-join lobby.
            </p>
          </div>
          <JoinByCodeBar onFound={(id) => navigate(`/app/meetings/${id}`)} />
        </div>

        <Tabs defaultValue="live" className="space-y-4">
          <TabsList>
            <TabsTrigger value="live" className="gap-1.5">
              <Radio className="h-3.5 w-3.5" />
              Live ({liveMeetings.length})
            </TabsTrigger>
            <TabsTrigger value="scheduled" className="gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              Scheduled ({scheduledMeetings.length})
            </TabsTrigger>
            <TabsTrigger value="history" className="gap-1.5">
              <History className="h-3.5 w-3.5" />
              Past ({endedMeetings.length})
            </TabsTrigger>
          </TabsList>

          {isLoading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-44 rounded-xl" />
              ))}
            </div>
          ) : (
            <>
              <TabsContent value="live" className="mt-0">
                {liveMeetings.length === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                      <Headphones className="h-10 w-10 text-muted-foreground/60" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium">No live calls right now</p>
                        <p className="text-xs text-muted-foreground">
                          Start an instant audio huddle or video meeting with your team.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {liveMeetings.map((m) => (
                      <MeetingCard
                        key={m.id}
                        meeting={m}
                        onOpen={(id) => navigate(`/app/meetings/${id}`)}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="scheduled" className="mt-0">
                {scheduledMeetings.length === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                      <CalendarClock className="h-10 w-10 text-muted-foreground/60" />
                      <div className="space-y-1">
                        <p className="text-sm font-medium">No scheduled meetings</p>
                        <p className="text-xs text-muted-foreground">
                          Schedule standups, sprint reviews, or project check-ins.
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {scheduledMeetings.map((m) => (
                      <MeetingCard
                        key={m.id}
                        meeting={m}
                        onOpen={(id) => navigate(`/app/meetings/${id}`)}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="history" className="mt-0">
                {endedMeetings.length === 0 ? (
                  <Card>
                    <CardContent className="flex flex-col items-center justify-center gap-3 py-12 text-center">
                      <History className="h-10 w-10 text-muted-foreground/60" />
                      <p className="text-sm font-medium">No past meetings yet</p>
                    </CardContent>
                  </Card>
                ) : (
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {endedMeetings.map((m) => (
                      <MeetingCard
                        key={m.id}
                        meeting={m}
                        onOpen={(id) => navigate(`/app/meetings/${id}`)}
                      />
                    ))}
                  </div>
                )}
              </TabsContent>
            </>
          )}
        </Tabs>

        <CreateMeetingDialog
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          defaultMode={dialogDefaults.mode}
          defaultInstant={dialogDefaults.instant}
          onCreated={(created) => {
            if (created.status === "LIVE") {
              navigate(`/app/meetings/${created.id}`)
            }
          }}
        />
      </div>
    </PageContainer>
  )
}
