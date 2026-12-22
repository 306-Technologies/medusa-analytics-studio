import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"

import type { ExportAttempt } from "../../modules/analytics-workspace/service"
import {
  exportFailureReason,
  runAnalyticsExports,
} from "../analytics-exports-run"

const claim = jest.fn<Promise<{ result: ExportAttempt | null }>, []>()
const run = jest.fn<
  Promise<{ result: { row_count: number } }>,
  [{ input: ExportAttempt }]
>()
const fail = jest.fn<
  Promise<void>,
  [{ input: { attempt: ExportAttempt; reason: string } }]
>()

jest.mock("../../workflows/claim-analytics-export", () => ({
  claimAnalyticsExportWorkflow: () => ({ run: claim }),
}))
jest.mock("../../workflows/run-analytics-export", () => ({
  runAnalyticsExportWorkflow: () => ({ run }),
}))
jest.mock("../../workflows/fail-analytics-export", () => ({
  failAnalyticsExportWorkflow: () => ({ run: fail }),
}))

const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() }
const container = {
  resolve: () => logger,
} as unknown as MedusaContainer

const attempt = (id: string): ExportAttempt => ({ id, attempt: 1 })

describe("runAnalyticsExports", () => {
  beforeEach(() => [claim, run, fail].forEach((mock) => mock.mockReset()))

  it("works through the queue until nothing can be claimed", async () => {
    claim
      .mockResolvedValueOnce({ result: attempt("a") })
      .mockResolvedValueOnce({ result: attempt("b") })
      .mockResolvedValueOnce({ result: null })
    run.mockResolvedValue({ result: { row_count: 1 } })

    expect(await runAnalyticsExports(container)).toBe(2)
    expect(run.mock.calls.map(([{ input }]) => input.id)).toEqual(["a", "b"])
    expect(fail).not.toHaveBeenCalled()
  })

  it("fails one export with its reason and goes on with the next", async () => {
    claim
      .mockResolvedValueOnce({ result: attempt("a") })
      .mockResolvedValueOnce({ result: attempt("b") })
      .mockResolvedValueOnce({ result: null })
    run
      .mockRejectedValueOnce(
        new MedusaError(MedusaError.Types.NOT_ALLOWED, "Too many rows.")
      )
      .mockResolvedValueOnce({ result: { row_count: 1 } })

    expect(await runAnalyticsExports(container)).toBe(2)
    expect(fail).toHaveBeenCalledTimes(1)
    expect(fail).toHaveBeenCalledWith({
      input: { attempt: attempt("a"), reason: "Too many rows." },
    })
  })
})

describe("exportFailureReason", () => {
  it("explains a timeout", () => {
    expect(
      exportFailureReason(Object.assign(new Error("x"), { code: "57014" }))
    ).toMatch(/took too long/)
  })

  it("does not show internal errors to the user", () => {
    expect(
      exportFailureReason(new Error("connect ECONNREFUSED 10.0.0.1:5432"))
    ).toBe("Something went wrong while making the file. Try again.")
  })
})
