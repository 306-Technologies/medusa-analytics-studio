import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"
import type { ExportAttempt } from "../../../modules/analytics-workspace/service"

export type FailAnalyticsExportStepInput = {
  attempt: ExportAttempt
  reason: string
}

// No compensation: it is the only step.
export const failAnalyticsExportStep = createStep(
  "fail-analytics-export",
  async (input: FailAnalyticsExportStepInput, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    return new StepResponse(
      await service.failExport(input.attempt, input.reason)
    )
  }
)
