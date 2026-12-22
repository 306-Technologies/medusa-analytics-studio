import {
  createWorkflow,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"

import type { ExportAttempt } from "../../modules/analytics-workspace/service"
import { completeAnalyticsExportStep } from "./steps/complete-analytics-export"
import { writeExportFileStep } from "./steps/write-export-file"

export type RunAnalyticsExportInput = ExportAttempt

export const runAnalyticsExportWorkflow = createWorkflow(
  "run-analytics-export",
  function (input: RunAnalyticsExportInput) {
    const file = writeExportFileStep({ id: input.id })
    completeAnalyticsExportStep({ attempt: input, file })
    return new WorkflowResponse(file)
  }
)
