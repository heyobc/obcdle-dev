declare const __OBCDLE_PAGES__: boolean | undefined
declare const __OBCDLE_PLAYTEST__: boolean | undefined
declare const __OBCDLE_ORIGINAL__: boolean | undefined

export const isPages = typeof __OBCDLE_PAGES__ !== 'undefined' && __OBCDLE_PAGES__
export const isOriginal = typeof __OBCDLE_ORIGINAL__ !== 'undefined' && __OBCDLE_ORIGINAL__
export const isPlaytest = typeof __OBCDLE_PLAYTEST__ !== 'undefined' && __OBCDLE_PLAYTEST__

export function chainStorageKey(key: string): string {
  if (isOriginal) return `obcdle_original_v1:${key}`
  return isPlaytest ? `obcdle_playtest_v1:${key}` : key
}
