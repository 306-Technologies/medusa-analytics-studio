import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import {
  deleteOldAnalyticsExportsStep,
  type DeleteOldAnalyticsExportsStepInput,
} from "./steps/delete-old-analytics-exports"

export type DeleteOldAnalyticsExportsInput = DeleteOldAnalyticsExportsStepInput

export const deleteOldAnalyticsExportsWorkflow = createWorkflow(
  "delete-old-analytics-exports",
  function (input: DeleteOldAnalyticsExportsInput) {
    const result = deleteOldAnalyticsExportsStep(input)
    return new WorkflowResponse(result)
  }
)
