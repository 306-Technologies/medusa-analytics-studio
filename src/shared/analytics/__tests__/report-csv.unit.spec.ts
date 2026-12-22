import { parseQuery } from "../query-language"
import { exportFilename, reportCsv } from "../report-csv"
import type { ReportColumn, ReportResult, ReportRow } from "../types"

const BOM = "\u{FEFF}"

const COLUMNS: Record<string, ReportColumn> = {
  day: { key: "day", label: "Day", kind: "dimension", format: null },
  product: {
    key: "product",
    label: "Product",
    kind: "dimension",
    format: null,
  },
  country: {
    key: "country",
    label: "Country",
    kind: "dimension",
    format: null,
  },
  hour_of_day: {
    key: "hour_of_day",
    label: "Hour",
    kind: "dimension",
    format: null,
  },
  total_sales: {
    key: "total_sales",
    label: "Total sales",
    kind: "metric",
    format: "money",
  },
  orders: { key: "orders", label: "Orders", kind: "metric", format: "number" },
}

const row = (
  dimensions: Record<string, string>,
  values: Record<string, number>,
  compare: Record<string, number> | null = null,
  compareKey: string | null = null
): ReportRow => ({
  key: Object.values(dimensions).join(" "),
  dimensions,
  values,
  compare,
  compare_key: compareKey,
})

const result = (
  columns: string[],
  rows: ReportRow[],
  change: Partial<ReportResult> = {}
): ReportResult => {
  const parsed = parseQuery("FROM sales SHOW orders SINCE -6d UNTIL today")
  if (!parsed.ok) {
    throw new Error(parsed.error)
  }
  return {
    query: parsed.query,
    columns: columns.map((key) => COLUMNS[key]),
    rows,
    totals: {},
    compare_totals: null,
    range: {
      since: "2026-01-01",
      until: "2026-01-07",
      compare_since: null,
      compare_until: null,
      timezone: "UTC",
    },
    currency_code: "cad",
    unconverted_orders: 0,
    source: "facts",
    rebuilding: false,
    filling: false,
    pending_timezone: null,
    progress: null,
    truncated: false,
    ...change,
  }
}

const lines = (csv: string): string[] => csv.slice(BOM.length).split("\r\n")

describe("reportCsv", () => {
  it("writes raw values under stable headers, with BOM and CRLF", () => {
    const csv = reportCsv(
      result(
        ["product", "total_sales", "orders"],
        [row({ product: "Café" }, { total_sales: 12699, orders: 1200 })]
      )
    )
    expect(csv).toBe(
      `${BOM}product,total_sales,orders,currency\r\nCafé,12699.00,1200,CAD\r\n`
    )
  })

  it("uses the currency's own decimals and leaves it out without money", () => {
    expect(
      lines(
        reportCsv(
          result(
            ["product", "total_sales"],
            [row({ product: "A" }, { total_sales: 12699 })],
            { currency_code: "jpy" }
          )
        )
      )[1]
    ).toBe("A,12699,JPY")
    expect(
      lines(
        reportCsv(
          result(["product", "orders"], [row({ product: "A" }, { orders: 1 })])
        )
      ).slice(0, 2)
    ).toEqual(["product,orders", "A,1"])
  })

  it("puts comparison values and dates next to the current ones", () => {
    const csv = reportCsv(
      result(
        ["day", "orders"],
        [
          row(
            { day: "2026-01-01" },
            { orders: 3 },
            { orders: 2 },
            "2025-12-25"
          ),
          row({ day: "2026-01-02" }, { orders: 1 }, { orders: 0 }),
        ],
        { compare_totals: { orders: 2 } }
      )
    )
    expect(lines(csv).slice(0, 3)).toEqual([
      "day,previous_day,orders,previous_orders",
      "2026-01-01,2025-12-25,3,2",
      "2026-01-02,,1,0",
    ])
  })

  it("has no comparison date when not grouped by time alone", () => {
    const csv = reportCsv(
      result(
        ["product", "orders"],
        [row({ product: "A" }, { orders: 3 }, { orders: 2 })],
        { compare_totals: { orders: 2 } }
      )
    )
    expect(lines(csv)[0]).toBe("product,orders,previous_orders")
  })

  it("writes the totals as one row without a GROUP BY", () => {
    const csv = reportCsv(
      result(["orders"], [], {
        totals: { orders: 7 },
        compare_totals: { orders: 5 },
      })
    )
    expect(lines(csv)).toEqual(["orders,previous_orders", "7,5", ""])
  })

  it("keeps text that looks like a formula as text", () => {
    const cell = (product: string) =>
      lines(
        reportCsv(
          result(["product", "orders"], [row({ product }, { orders: 1 })])
        )
      )[1]
    expect(cell("=1+1")).toBe("'=1+1,1")
    expect(cell("+1")).toBe("'+1,1")
    expect(cell("-1")).toBe("'-1,1")
    expect(cell("@x")).toBe("'@x,1")
    expect(cell("\u{FF1D}1")).toBe("'\u{FF1D}1,1")
    expect(cell('=A("x",1)')).toBe('"\'=A(""x"",1)",1')
    expect(cell("a, b")).toBe('"a, b",1')
  })

  it("does not touch negative numbers, and never writes -0.00", () => {
    const csv = reportCsv(
      result(
        ["product", "total_sales"],
        [
          row({ product: "A" }, { total_sales: -5.5 }),
          row({ product: "B" }, { total_sales: -0.001 }),
        ]
      )
    )
    expect(lines(csv).slice(1, 3)).toEqual(["A,-5.50,CAD", "B,0.00,CAD"])
  })

  it("writes countries as codes, hours as numbers and unknown as empty", () => {
    const csv = reportCsv(
      result(
        ["country", "hour_of_day", "orders"],
        [
          row({ country: "de", hour_of_day: "07" }, { orders: 1 }),
          row({ country: "", hour_of_day: "00" }, { orders: 2 }),
        ]
      )
    )
    expect(lines(csv).slice(1, 3)).toEqual(["DE,7,1", ",0,2"])
  })
})

describe("exportFilename", () => {
  it("names the report and its period", () => {
    expect(exportFilename("Sales by product", "2026-11-23", "2026-12-22")).toBe(
      "sales-by-product_2026-11-23_2026-12-22.csv"
    )
  })

  it("keeps letters of any alphabet and nothing that could be a path", () => {
    expect(exportFilename("../Café / Été", "a", "b")).toBe("café-été_a_b.csv")
    expect(exportFilename("!!!", "a", "b")).toBe("report_a_b.csv")
  })

  it("cuts a long name between characters, never through one", () => {
    const filename = exportFilename(`${"a".repeat(79)}\u{20BB7}bc`, "a", "b")
    expect(filename).toBe(`${"a".repeat(79)}\u{20BB7}_a_b.csv`)
    expect(() => encodeURIComponent(filename)).not.toThrow()
  })
})
