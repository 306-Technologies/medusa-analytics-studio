import { Text } from "@medusajs/ui"

import { useShowCredit } from "../storage"

const CREDIT_URL =
  "https://www.306technologies.com/?utm_source=medusa-analytics-studio&utm_medium=plugin&utm_campaign=admin-credit"

/** A one-line credit under the dashboard. Hosts can turn it off with the hideCredit option. */
export const Credit = () => {
  if (!useShowCredit()) {
    return null
  }
  return (
    <Text size="xsmall" className="text-ui-fg-muted pt-2 text-center">
      Built by{" "}
      <a
        href={CREDIT_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ui-fg-subtle hover:text-ui-fg-base transition-fg"
      >
        306 Technologies
      </a>
    </Text>
  )
}
