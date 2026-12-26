export type Snapshot = {
  /** $.clock.now() at the moment this snapshot was taken; forces a redraw each tick. */
  tick: number
  /** Context window fill, whole percent, or null before the first response. */
  contextPercent: number | null
  /** 5-hour usage-limit fill, percent, or null when no window has reported. */
  fiveHour: number | null
  /** 7-day usage-limit fill, percent, or null when no window has reported. */
  sevenDay: number | null
  /** Whether the prompt cache is warm (last request cached and not yet expired). */
  cacheWarm: boolean
  /** Whole minutes until the cache expires while warm, else null. */
  cacheMinutesLeft: number | null
}

declare module 'claude-code' {
  interface PluginState {
    'cockpit-for-claude-code': { snapshot: Snapshot | null; busy: boolean }
  }
}
