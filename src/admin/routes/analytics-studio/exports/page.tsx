import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowDownTray, ArrowPath } from "@medusajs/icons"
import {
  Button,
  Container,
  Heading,
  StatusBadge,
  Table,
  Text,
} from "@medusajs/ui"
import { useState } from "react"

import { StateMessage } from "../../../components/state-message"
import { TableSkeleton } from "../../../features/analytics/charts/shared/chart-skeleton"
import {
  EXPORTS_PAGE_SIZE,
  useExportReport,
  useExports,
} from "../../../features/analytics/exports"
import {
  formatDateTime,
  formatNumber,
  formatRange,
} from "../../../features/analytics/format"
import { exportDownloadUrl } from "../../../features/analytics/routes"
import {
  useWorkspaceReadOnly,
  useWorkspaceReady,
} from "../../../features/analytics/storage"
import type { ExportStatus } from "../../../../shared/analytics/types"

const STATUS: Record<
  ExportStatus,
  { label: string; color: "grey" | "blue" | "green" | "red" }
> = {
  queued: { label: "Queued", color: "grey" },
  running: { label: "Running", color: "blue" },
  ready: { label: "Ready", color: "green" },
  failed: { label: "Failed", color: "red" },
}

const ExportsPage = () => {
  const [page, setPage] = useState(0)
  const ready = useWorkspaceReady()
  const readOnly = useWorkspaceReadOnly()
  const { data, isError, isFetching } = useExports(
    page * EXPORTS_PAGE_SIZE,
    ready && !readOnly
  )
  const { exportReport, exporting } = useExportReport()

  if (readOnly) {
    return (
      <StateMessage framed>
        Exports are off because Analytics Studio is read-only here.
      </StateMessage>
    )
  }

  const pageCount = Math.max(
    Math.ceil((data?.count ?? 0) / EXPORTS_PAGE_SIZE),
    1
  )
  // Old exports are deleted daily, which can leave this page past the last one.
  // Only a fresh count tells: a cached one may be from before newer exports.
  if (data && !isFetching && !isError && page >= pageCount) {
    setPage(pageCount - 1)
  }

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-col gap-y-1 px-6 py-4">
        <Heading>Exports</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          CSV files you exported from reports and the dashboard. Only you can
          see them, and they are deleted after 30 days.
        </Text>
      </div>

      {isError && !data ? (
        <StateMessage>Your exports could not be loaded.</StateMessage>
      ) : !data ? (
        <TableSkeleton rows={6} />
      ) : data.count === 0 ? (
        <StateMessage>
          Nothing exported yet. Open a report and choose Export.
        </StateMessage>
      ) : (
        <div>
          <Table>
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Report</Table.HeaderCell>
                <Table.HeaderCell>Period</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell className="text-right">Rows</Table.HeaderCell>
                <Table.HeaderCell>Created</Table.HeaderCell>
                <Table.HeaderCell />
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {data.exports.map((entry) => {
                const note = entry.error ?? entry.warning
                return (
                  <Table.Row key={entry.id}>
                    <Table.Cell className="max-w-sm py-2">
                      <Text size="small" weight="plus" className="truncate">
                        {entry.name}
                      </Text>
                      {note ? (
                        <Text
                          size="xsmall"
                          className={
                            entry.error
                              ? "text-ui-fg-error whitespace-normal"
                              : "text-ui-fg-muted whitespace-normal"
                          }
                        >
                          {note}
                        </Text>
                      ) : null}
                    </Table.Cell>
                    <Table.Cell>
                      {formatRange(entry.since, entry.until)}
                    </Table.Cell>
                    <Table.Cell>
                      <StatusBadge color={STATUS[entry.status].color}>
                        {STATUS[entry.status].label}
                      </StatusBadge>
                    </Table.Cell>
                    <Table.Cell className="text-right">
                      {entry.row_count === null
                        ? ""
                        : formatNumber(entry.row_count)}
                    </Table.Cell>
                    <Table.Cell>{formatDateTime(entry.created_at)}</Table.Cell>
                    <Table.Cell className="text-right">
                      {entry.status === "ready" ? (
                        <Button size="small" variant="secondary" asChild>
                          <a
                            href={exportDownloadUrl(entry.id)}
                            download
                            aria-label={`Download ${entry.name}`}
                          >
                            <ArrowDownTray />
                            Download
                          </a>
                        </Button>
                      ) : entry.status === "failed" ? (
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={exporting}
                          aria-label={`Export ${entry.name} again`}
                          onClick={() => exportReport(entry.name, entry.query)}
                        >
                          <ArrowPath />
                          Try again
                        </Button>
                      ) : null}
                    </Table.Cell>
                  </Table.Row>
                )
              })}
            </Table.Body>
          </Table>
          {pageCount > 1 ? (
            <Table.Pagination
              count={data.count}
              pageSize={EXPORTS_PAGE_SIZE}
              pageIndex={page}
              pageCount={pageCount}
              canPreviousPage={page > 0}
              canNextPage={page < pageCount - 1}
              previousPage={() => setPage(page - 1)}
              nextPage={() => setPage(page + 1)}
            />
          ) : null}
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Exports",
})

export const handle = {
  breadcrumb: () => "Exports",
}

export default ExportsPage
