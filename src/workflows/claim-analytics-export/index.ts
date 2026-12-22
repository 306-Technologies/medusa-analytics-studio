import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import { claimAnalyticsExportStep } from "./steps/claim-analytics-export"
import { recoverStaleExportsStep } from "./steps/recover-stale-exports"

export const claimAnalyticsExportWorkflow = createWorkflow(
  "claim-analytics-export",
  function () {
    recoverStaleExportsStep()
    const claimed = claimAnalyticsExportStep()
    return new WorkflowResponse(claimed)
  }
)
