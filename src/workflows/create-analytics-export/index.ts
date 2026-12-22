import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import { emitEventStep } from "@medusajs/medusa/core-flows"

import { ANALYTICS_EXPORT_CREATED } from "../../shared/analytics/export-events"
import { createAnalyticsExportStep } from "./steps/create-analytics-export"
import { fixExportPeriodStep } from "./steps/fix-export-period"

export type CreateAnalyticsExportInput = {
  user_id: string
  name: string
  query: string
}

export const createAnalyticsExportWorkflow = createWorkflow(
  "create-analytics-export",
  function (input: CreateAnalyticsExportInput) {
    const period = fixExportPeriodStep({ query: input.query })
    const created = createAnalyticsExportStep({
      user_id: input.user_id,
      name: input.name,
      query: period.query,
      since: period.since,
      until: period.until,
      currency: period.currency,
    })
    emitEventStep({
      eventName: ANALYTICS_EXPORT_CREATED,
      data: { id: created.id },
    })
    return new WorkflowResponse(created)
  }
)
