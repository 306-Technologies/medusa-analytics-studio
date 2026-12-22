import {
  HEARTBEAT_LIMIT_MS,
  HEARTBEAT_MS,
  keepExportRunning,
} from "../keep-export-running"

describe("keepExportRunning", () => {
  beforeEach(() => {
    jest.useFakeTimers()
  })
  afterEach(() => {
    jest.useRealTimers()
  })

  it("beats while the work runs and stops when it is done", async () => {
    const beat = jest.fn(async () => true)
    let finish: (value: string) => void = () => undefined
    const running = keepExportRunning(
      () => new Promise<string>((resolve) => (finish = resolve)),
      beat,
      jest.fn()
    )
    await jest.advanceTimersByTimeAsync(HEARTBEAT_MS * 6)
    expect(beat).toHaveBeenCalledTimes(6)

    finish("done")
    expect(await running).toBe("done")
    await jest.advanceTimersByTimeAsync(HEARTBEAT_MS * 6)
    expect(beat).toHaveBeenCalledTimes(6)
  })

  it("stops when the work fails", async () => {
    const beat = jest.fn(async () => true)
    await expect(
      keepExportRunning(
        () => Promise.reject(new Error("upload")),
        beat,
        jest.fn()
      )
    ).rejects.toThrow("upload")
    await jest.advanceTimersByTimeAsync(HEARTBEAT_MS * 2)
    expect(beat).not.toHaveBeenCalled()
  })

  it("carries on after a failed beat, and gives up on hung work", async () => {
    const onBeatError = jest.fn()
    const beat = jest
      .fn(async () => true)
      .mockRejectedValueOnce(new Error("database"))
    void keepExportRunning(
      () => new Promise(() => undefined),
      beat,
      onBeatError
    )

    await jest.advanceTimersByTimeAsync(HEARTBEAT_LIMIT_MS * 2)
    expect(onBeatError).toHaveBeenCalledTimes(1)
    expect(beat).toHaveBeenCalledTimes(HEARTBEAT_LIMIT_MS / HEARTBEAT_MS - 1)
  })
})
