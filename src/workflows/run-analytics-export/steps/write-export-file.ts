import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
} from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { MAX_EXPORT_ROWS } from "../../../modules/analytics-reader/engine/run-report"
import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import type { ExportAttempt } from "../../../modules/analytics-workspace/service"
import { exportWarning } from "../../../shared/analytics/export-warning"
import { analyticsLog } from "../../../shared/analytics/log"
import { reportCsv } from "../../../shared/analytics/report-csv"
import {
  getAnalyticsDb,
  resolveReportSettings,
} from "../../../shared/analytics/report-context"
import { keepExportRunning } from "../keep-export-running"

export type WriteExportFileStepInput = ExportAttempt

export const writeExportFileStep = createStep(
  "write-export-file",
  async (input: WriteExportFileStepInput, { container }) => {
    const workspace: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    const { query, currency } = await workspace.retrieveAnalyticsExport(
      input.id
    )
    const settings = await resolveReportSettings(container)

    const reader = getAnalyticsDb(container)
    const report = await reader.prepareReport(query, {
      ...settings,
      currency: currency ?? settings.currency,
    })
    const result = await reader.runPrepared(report, MAX_EXPORT_ROWS)
    if (result.filling) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Analytics is being filled again. Try again once reports show numbers."
      )
    }
    if (result.truncated) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        `The report has more than ${MAX_EXPORT_ROWS.toLocaleString("en")} rows. Use a shorter period or a narrower GROUP BY.`
      )
    }

    const file = await keepExportRunning(
      () =>
        container.resolve(Modules.FILE).createFiles({
          filename: `analytics-export-${input.id}.csv`,
          mimeType: "text/csv",
          content: Buffer.from(reportCsv(result), "utf8").toString("base64"),
          access: "private",
        }),
      () => workspace.touchExport(input),
      (error) =>
        analyticsLog(
          container.resolve(ContainerRegistrationKeys.LOGGER),
          "export"
        ).warn(`Marking export ${input.id} as still running failed`, error)
    )
    return new StepResponse(
      {
        file_id: file.id,
        // A report without GROUP BY is one row, its totals.
        row_count: result.query.dimensions.length ? result.rows.length : 1,
        warning: exportWarning(result),
      },
      file.id
    )
  },
  async (fileId: string | undefined, { container }) => {
    if (!fileId) {
      return
    }
    analyticsLog(
      container.resolve(ContainerRegistrationKeys.LOGGER),
      "export"
    ).warn("Undoing an export: deleting its file")
    await container.resolve(Modules.FILE).deleteFiles(fileId)
  }
)
