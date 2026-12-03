import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { analyticsKeys } from "@/lib/queryKeys"
import {
  captureProjectSnapshot,
  getHistoricalAnalytics,
  getOverviewAnalytics,
  getProjectAnalytics,
  getWorkloadAnalytics,
} from "../services/analytics.service"

export function useOverviewAnalyticsQuery() {
  return useQuery({
    queryKey: analyticsKeys.overview(),
    queryFn: getOverviewAnalytics,
    staleTime: 60 * 1000,
  })
}

export function useProjectAnalyticsQuery(projectId?: string | null) {
  return useQuery({
    queryKey: analyticsKeys.project(projectId),
    queryFn: () => getProjectAnalytics(projectId!),
    enabled: Boolean(projectId),
    staleTime: 60 * 1000,
  })
}

export function useWorkloadAnalyticsQuery(projectId?: string | null) {
  return useQuery({
    queryKey: analyticsKeys.workload(projectId),
    queryFn: () => getWorkloadAnalytics(projectId),
    staleTime: 60 * 1000,
  })
}

export function useHistoricalAnalyticsQuery(
  projectId?: string | null,
  days = 30,
  enabled = true
) {
  return useQuery({
    queryKey: analyticsKeys.historical(projectId, days),
    queryFn: () => getHistoricalAnalytics(projectId, days),
    enabled,
    staleTime: 60 * 1000,
  })
}

export function useCaptureSnapshotMutation(projectId?: string | null) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (targetProjectId?: string) => {
      const id = targetProjectId ?? projectId
      if (!id) {
        return Promise.reject(new Error("Project ID is required to capture snapshot"))
      }
      return captureProjectSnapshot(id)
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: [...analyticsKeys.all, "historical"],
      })
    },
  })
}
