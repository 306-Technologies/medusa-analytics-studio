import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import {
  failAnalyticsExportStep,
  type FailAnalyticsExportStepInput,
} from "./steps/fail-analytics-export"

export type FailAnalyticsExportInput = FailAnalyticsExportStepInput

export const failAnalyticsExportWorkflow = createWorkflow(
  "fail-analytics-export",
  function (input: FailAnalyticsExportInput) {
    const failed = failAnalyticsExportStep(input)
    return new WorkflowResponse(failed)
  }
)
