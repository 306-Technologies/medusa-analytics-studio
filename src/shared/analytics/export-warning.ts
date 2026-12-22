import type { ReportResult } from "./types"

export const exportWarning = (
  result: Pick<
    ReportResult,
    "unconverted_orders" | "rebuilding" | "pending_timezone" | "range"
  >
): string | null => {
  const notes: string[] = []
  if (result.unconverted_orders) {
    notes.push(
      `${result.unconverted_orders.toLocaleString("en")} ${result.unconverted_orders === 1 ? "order" : "orders"} in other currencies left out: no exchange rate for their day yet.`
    )
  }
  if (result.rebuilding) {
    notes.push(
      result.pending_timezone &&
        result.pending_timezone !== result.range.timezone
        ? `Made while switching to ${result.pending_timezone}: days are still in ${result.range.timezone}.`
        : "Made while analytics was being rebuilt: numbers may change."
    )
  }
  return notes.length ? notes.join(" ") : null
}
