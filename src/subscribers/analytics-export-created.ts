import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import { runAnalyticsExports } from "../jobs/analytics-exports-run"
import { ANALYTICS_EXPORT_CREATED } from "../shared/analytics/export-events"
import { analyticsLog } from "../shared/analytics/log"

// Not awaited: the Redis event bus handles one event at a time, so an export would hold up order events.
export default async function analyticsExportCreated({
  container,
}: SubscriberArgs<{ id: string }>) {
  runAnalyticsExports(container).catch((error: unknown) =>
    analyticsLog(
      container.resolve(ContainerRegistrationKeys.LOGGER),
      "export"
    ).error(
      "Working through the export queue failed, the job retries within a minute",
      error
    )
  )
}

export const config: SubscriberConfig = { event: ANALYTICS_EXPORT_CREATED }
