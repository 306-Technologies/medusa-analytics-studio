import type { ReportColumn, ReportResult } from "./types"

/** Excel reads UTF-8 correctly only with it. */
const BYTE_ORDER_MARK = "\u{FEFF}"
const LINE_END = "\r\n"

// The last four are the full-width forms of = + - @.
const FORMULA_START = /^[=+\-@\t\r\n\u{FF1D}\u{FF0B}\u{FF0D}\u{FF20}]/u

/** A product called "=1+1" must stay text when a spreadsheet opens the file. */
const textCell = (value: string): string => {
  const safe = FORMULA_START.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const currencyDigits = (currencyCode: string): number =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: currencyCode.toUpperCase(),
  }).resolvedOptions().maximumFractionDigits ?? 2

const fixed = (value: number, digits: number): string => {
  const text = value.toFixed(digits)
  // Never "-0.00".
  return Number(text) === 0 ? (0).toFixed(digits) : text
}

// Six decimals at most: sums of quantities can carry floating point noise.
const plainNumber = (value: number): string => String(Number(fixed(value, 6)))

const dimensionCell = (dimension: string, value: string): string => {
  switch (dimension) {
    case "hour_of_day":
      return value === "" ? "" : String(Number(value))
    case "country":
      return textCell(value.toUpperCase())
    default:
      return textCell(value)
  }
}

const TIME_DIMENSIONS = ["day", "week", "month"]

export const reportCsv = (result: ReportResult): string => {
  const dimensions = result.columns.filter(
    (column) => column.kind === "dimension"
  )
  const metrics = result.columns.filter((column) => column.kind === "metric")
  const compared = result.compare_totals !== null
  const comparedTime =
    compared &&
    dimensions.length === 1 &&
    TIME_DIMENSIONS.includes(dimensions[0].key)
  const hasMoney = metrics.some((column) => column.format === "money")
  const digits = currencyDigits(result.currency_code)
  const currency = result.currency_code.toUpperCase()

  const metricCell = (
    column: ReportColumn,
    values: Record<string, number> | null
  ): string => {
    const value = values?.[column.key] ?? 0
    return column.format === "money" ? fixed(value, digits) : plainNumber(value)
  }

  const header = [
    ...dimensions.map((column) => column.key),
    ...(comparedTime ? [`previous_${dimensions[0].key}`] : []),
    ...metrics.flatMap((column) =>
      compared ? [column.key, `previous_${column.key}`] : [column.key]
    ),
    ...(hasMoney ? ["currency"] : []),
  ]

  const line = (
    keys: string[],
    values: Record<string, number>,
    compare: Record<string, number> | null
  ): string =>
    [
      ...keys,
      ...metrics.flatMap((column) =>
        compared
          ? [metricCell(column, values), metricCell(column, compare)]
          : [metricCell(column, values)]
      ),
      ...(hasMoney ? [currency] : []),
    ].join(",")

  const lines = dimensions.length
    ? result.rows.map((row) =>
        line(
          [
            ...dimensions.map((column) =>
              dimensionCell(column.key, row.dimensions[column.key] ?? "")
            ),
            ...(comparedTime ? [textCell(row.compare_key ?? "")] : []),
          ],
          row.values,
          row.compare
        )
      )
    : [line([], result.totals, result.compare_totals)]

  return (
    BYTE_ORDER_MARK +
    [header.join(","), ...lines].map((entry) => entry + LINE_END).join("")
  )
}

const MAX_NAME_LENGTH = 80

export const exportFilename = (
  name: string,
  since: string,
  until: string
): string => {
  const letters = name
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
  // By character: a cut through a surrogate pair makes encodeURIComponent throw.
  const slug = Array.from(letters)
    .slice(0, MAX_NAME_LENGTH)
    .join("")
    .replace(/^-+|-+$/g, "")
  return `${slug || "report"}_${since}_${until}.csv`
}
