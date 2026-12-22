import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

import { ANALYTICS_WORKSPACE_MODULE } from "../../../modules/analytics-workspace"
import type AnalyticsWorkspaceService from "../../../modules/analytics-workspace/service"

// No compensation: it is the last step, and a claim nobody finishes is recovered as stale.
export const claimAnalyticsExportStep = createStep(
  "claim-analytics-export",
  async (_: void, { container }) => {
    const service: AnalyticsWorkspaceService = container.resolve(
      ANALYTICS_WORKSPACE_MODULE
    )
    return new StepResponse(await service.claimNextExport())
  }
)
