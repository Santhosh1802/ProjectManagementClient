import { useRef, useState } from "react"
import { Controller, useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import {
  Download,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Paperclip,
  Trash2,
  Upload,
} from "lucide-react"
import { formatDistanceToNow } from "date-fns"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { toast } from "@/components/ui/toast"
import { getApiErrorMessage } from "@/lib/apiError"
import DataPagination, {
  useClientPagination,
} from "@/components/common/DataPagination"
import {
  EXTERNAL_LINK_PROVIDERS,
  externalLinkAttachmentSchema,
  type ExternalLinkAttachmentFormValues,
} from "@/features/integrations/schemas/integrations.schema"
import {
  useAttachExternalLinkMutation,
  useDeleteAttachmentMutation,
  useTaskAttachmentsQuery,
  useUploadAttachmentMutation,
} from "../hooks/useAttachmentsQuery"
import { getAttachmentDownloadUrl } from "../services/attachment.service"

interface TaskAttachmentsSectionProps {
  taskId: string
  canUpload?: boolean
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatProviderLabel(provider?: string | null): string {
  if (!provider) return "Link"
  return provider
    .split("_")
    .map((p) => p.charAt(0) + p.slice(1).toLowerCase())
    .join(" ")
}

function AttachExternalLinkDialog({
  open,
  onOpenChange,
  taskId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  taskId: string
}) {
  const attachLinkMutation = useAttachExternalLinkMutation(taskId)
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ExternalLinkAttachmentFormValues>({
    resolver: zodResolver(externalLinkAttachmentSchema),
    mode: "onBlur",
    defaultValues: {
      title: "",
      externalUrl: "",
      externalProvider: "GOOGLE_DRIVE",
    },
  })

  const onSubmit = async (values: ExternalLinkAttachmentFormValues) => {
    try {
      await attachLinkMutation.mutateAsync({
        title: values.title.trim(),
        externalUrl: values.externalUrl.trim(),
        externalProvider: values.externalProvider,
      })
      toast.add({
        type: "success",
        title: "External link attached",
        description: `Linked "${values.title.trim()}" to this task.`,
      })
      reset()
      onOpenChange(false)
    } catch (err) {
      toast.add({
        type: "error",
        title: "Failed to attach link",
        description: getApiErrorMessage(err),
      })
    }
  }

  const isBusy = isSubmitting || attachLinkMutation.isPending

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Link2 className="size-4 text-primary" />
            <DialogTitle>Attach Cloud / External Link</DialogTitle>
          </div>
          <DialogDescription>
            Link a Google Drive document, Dropbox folder, Figma design, or external resource.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4 py-1" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="ext-link-title" className="text-sm font-medium">
              Title <span className="text-destructive">*</span>
            </label>
            <Input
              id="ext-link-title"
              placeholder="e.g. Architecture Spec (Google Doc)"
              maxLength={255}
              disabled={isBusy}
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ext-link-provider" className="text-sm font-medium">
              Provider
            </label>
            <Controller
              name="externalProvider"
              control={control}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(val) => val && field.onChange(val)}
                  disabled={isBusy}
                >
                  <SelectTrigger id="ext-link-provider" className="w-full">
                    <SelectValue>{formatProviderLabel(field.value)}</SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {EXTERNAL_LINK_PROVIDERS.map((p) => (
                      <SelectItem key={p} value={p}>
                        {formatProviderLabel(p)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="ext-link-url" className="text-sm font-medium">
              URL <span className="text-destructive">*</span>
            </label>
            <Input
              id="ext-link-url"
              type="url"
              placeholder="https://drive.google.com/file/d/..."
              disabled={isBusy}
              {...register("externalUrl")}
            />
            {errors.externalUrl && (
              <p className="text-xs text-destructive">
                {errors.externalUrl.message}
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              disabled={isBusy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isBusy} className="gap-2">
              {isBusy && <Loader2 className="size-4 animate-spin" />}
              <span>Attach Link</span>
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export function TaskAttachmentsSection({
  taskId,
  canUpload = true,
}: TaskAttachmentsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [linkDialogOpen, setLinkDialogOpen] = useState(false)
  const { data: attachments = [], isLoading } = useTaskAttachmentsQuery(taskId)
  const uploadMutation = useUploadAttachmentMutation(taskId)
  const deleteMutation = useDeleteAttachmentMutation(taskId)

  const {
    page,
    setPage,
    pageSize,
    setPageSize,
    totalElements,
    totalPages,
    paginatedItems: paginatedAttachments,
  } = useClientPagination(attachments, 5)

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    uploadMutation.mutate(file)
    e.target.value = ""
  }

  return (
    <Card className="border-border/70 min-w-0">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between space-y-0 pb-3">
        <div className="min-w-0">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <Paperclip className="size-4 text-primary shrink-0" />
            Attachments ({attachments.length})
          </CardTitle>
          <CardDescription>
            Share files up to 10 MB or attach cloud links (Drive, Dropbox, Figma).
          </CardDescription>
        </div>

        {canUpload && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              onChange={handleFileChange}
              aria-label="Upload attachment"
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setLinkDialogOpen(true)}
            >
              <Link2 className="mr-1.5 size-3.5" />
              Add Link
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadMutation.isPending ? (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              ) : (
                <Upload className="mr-1.5 size-3.5" />
              )}
              Upload File
            </Button>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-2">
        {uploadMutation.isError && (
          <p className="text-xs text-destructive">
            Failed to upload file. Ensure it is under 10 MB.
          </p>
        )}

        {isLoading ? (
          <p className="text-sm text-muted-foreground py-3">
            Loading attachments...
          </p>
        ) : attachments.length === 0 ? (
          <p className="text-sm text-muted-foreground py-3">
            No files or cloud links attached to this task yet.
          </p>
        ) : (
          <div className="space-y-3 min-w-0">
            <div className="divide-y rounded-md border">
              {paginatedAttachments.map((att) => {
                const isExternal =
                  att.attachmentType === "EXTERNAL_LINK" && Boolean(att.externalUrl)

                return (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-3 p-2.5 text-sm min-w-0"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {isExternal ? (
                        <Link2 className="size-4 shrink-0 text-primary" />
                      ) : (
                        <FileText className="size-4 shrink-0 text-muted-foreground" />
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="truncate font-medium">{att.fileName}</p>
                          {isExternal && (
                            <Badge variant="secondary" className="text-[10px] shrink-0">
                              {formatProviderLabel(att.externalProvider)}
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground truncate">
                          {isExternal ? "External link" : formatBytes(att.fileSize)} ·{" "}
                          {att.uploadedByName} ·{" "}
                          {formatDistanceToNow(new Date(att.createdAt), {
                            addSuffix: true,
                          })}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        size="icon"
                        variant="ghost"
                        nativeButton={false}
                        aria-label={
                          isExternal
                            ? `Open ${att.fileName}`
                            : `Download ${att.fileName}`
                        }
                        render={
                          <a
                            href={
                              isExternal
                                ? att.externalUrl!
                                : getAttachmentDownloadUrl(att.id)
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                          />
                        }
                      >
                        {isExternal ? (
                          <ExternalLink className="size-4" />
                        ) : (
                          <Download className="size-4" />
                        )}
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={`Delete ${att.fileName}`}
                        disabled={deleteMutation.isPending}
                        onClick={() => deleteMutation.mutate(att.id)}
                      >
                        <Trash2 className="size-4 text-destructive" />
                      </Button>
                    </div>
                  </div>
                )
              })}
            </div>

            <DataPagination
              compact
              page={page}
              totalPages={totalPages}
              totalElements={totalElements}
              pageSize={pageSize}
              pageSizeOptions={[5, 10, 20]}
              itemLabel="attachments"
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
            />
          </div>
        )}
      </CardContent>

      {canUpload && (
        <AttachExternalLinkDialog
          open={linkDialogOpen}
          onOpenChange={setLinkDialogOpen}
          taskId={taskId}
        />
      )}
    </Card>
  )
}
