import { MedusaError } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { formatQuery } from "../../../shared/analytics/query-language"
import {
  getAnalyticsDb,
  resolveReportSettings,
} from "../../../shared/analytics/report-context"

export type FixExportPeriodStepInput = { query: string }

/** Turns "today" and "-30d" into dates and notes the currency, so neither can shift while the export waits. */
export const fixExportPeriodStep = createStep(
  "fix-export-period",
  async (input: FixExportPeriodStepInput, { container }) => {
    const report = await getAnalyticsDb(container).prepareReport(
      input.query,
      await resolveReportSettings(container)
    )
    if (!report.state.ready) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Analytics is still being filled for the first time. Export once reports show numbers."
      )
    }
    const { since_day: since, until_day: until } = report.bounds
    return new StepResponse({
      query: formatQuery({ ...report.query, since, until }),
      since,
      until,
      currency: report.currency,
    })
  }
)
