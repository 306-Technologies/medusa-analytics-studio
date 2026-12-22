export const HEARTBEAT_MS = 60_000
/** A hung upload must not hold up the queue forever, so the beats stop after this. */
export const HEARTBEAT_LIMIT_MS = 30 * 60_000

/** Calls `beat` every minute while `work` runs, so a slow upload isn't taken for an interrupted one. */
export const keepExportRunning = async <T>(
  work: () => Promise<T>,
  beat: () => Promise<unknown>,
  onBeatError: (error: unknown) => void
): Promise<T> => {
  const started = Date.now()
  const timer = setInterval(() => {
    if (Date.now() - started >= HEARTBEAT_LIMIT_MS) {
      clearInterval(timer)
      return
    }
    beat().catch(onBeatError)
  }, HEARTBEAT_MS)
  try {
    return await work()
  } finally {
    clearInterval(timer)
  }
}
