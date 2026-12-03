export interface TaskAttachment {
  id: string
  taskId: string
  uploadedById: string | null
  uploadedByName: string
  uploadedByEmail: string
  fileName: string
  contentType: string
  fileSize: number
  createdAt: string
  attachmentType?: "FILE" | "EXTERNAL_LINK"
  storageProvider?: string
  externalUrl?: string | null
  externalProvider?: string | null
}

export interface CreateExternalLinkAttachmentRequest {
  title: string
  externalUrl: string
  externalProvider?: string
}
