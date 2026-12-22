import { toast } from "@medusajs/ui"
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"

import type { ReportExport } from "../../../shared/analytics/types"
import { analyticsApi } from "./api"
import { analyticsKeys } from "./query-keys"
import { DASHBOARD_HREF, EXPORTS_HREF } from "./routes"
import { useWorkspaceMode, useWorkspaceReadOnly } from "./storage"

export const EXPORTS_PAGE_SIZE = 20

const REFRESH_MS = 3_000
const MAX_NAME_LENGTH = 120

export const isPending = (entry: Pick<ReportExport, "status">): boolean =>
  entry.status === "queued" || entry.status === "running"

export const useExports = (offset: number, enabled: boolean) =>
  useQuery({
    queryKey: analyticsKeys.exportsPage(offset),
    queryFn: () => analyticsApi.exports({ limit: EXPORTS_PAGE_SIZE, offset }),
    enabled,
    placeholderData: keepPreviousData,
    staleTime: 0,
    refetchInterval: (query) =>
      query.state.data?.exports.some(isPending) ? REFRESH_MS : false,
  })

const watched = new Set<string>()
let watching = false

/** Says when an export is done, for as long as the user stays in Analytics Studio. */
const watchExport = async (
  id: string,
  onDone: (entry: ReportExport) => void
): Promise<void> => {
  watched.add(id)
  if (watching) {
    return
  }
  watching = true
  try {
    while (watched.size && window.location.pathname.includes(DASHBOARD_HREF)) {
      await new Promise((resolve) => setTimeout(resolve, REFRESH_MS))
      const { exports } = await analyticsApi.exports({
        limit: EXPORTS_PAGE_SIZE,
        offset: 0,
      })
      const listed = new Set(exports.map((entry) => entry.id))
      exports
        .filter((entry) => watched.has(entry.id) && !isPending(entry))
        .forEach((entry) => {
          watched.delete(entry.id)
          onDone(entry)
        })
      // Pushed off the first page by newer ones: the Exports page still shows it.
      watched.forEach((entry) => {
        if (!listed.has(entry)) {
          watched.delete(entry)
        }
      })
    }
  } catch {
    // Only the notice is lost; the Exports page has the result.
  } finally {
    watched.clear()
    watching = false
  }
}

export const useExportReport = () => {
  const navigate = useNavigate()
  const client = useQueryClient()
  const mode = useWorkspaceMode()
  const readOnly = useWorkspaceReadOnly()

  const openExports = {
    label: "Open exports",
    altText: "Open the Exports page",
    onClick: () => navigate(EXPORTS_HREF),
  }

  const { mutate, isPending: exporting } = useMutation({
    mutationFn: ({ name, query }: { name: string; query: string }) =>
      analyticsApi.createExport({
        name: name.trim().slice(0, MAX_NAME_LENGTH) || "Untitled report",
        query,
      }),
    onSuccess: ({ export: created }) => {
      const refresh = () =>
        client.invalidateQueries({ queryKey: analyticsKeys.exports() })
      void refresh()
      toast.success("Export started", {
        description: created.name,
        action: openExports,
      })
      void watchExport(created.id, (entry) => {
        void refresh()
        if (entry.status === "ready") {
          toast.success("Ready to download", {
            description: entry.name,
            action: openExports,
          })
        } else {
          toast.error(`${entry.name} was not exported`, {
            description: entry.error ?? undefined,
          })
        }
      })
    },
    onError: (error) =>
      toast.error("The export was not started", { description: error.message }),
  })

  return {
    canExport: mode !== "loading" && !readOnly,
    exporting,
    exportReport: (name: string, query: string) => mutate({ name, query }),
  }
}
