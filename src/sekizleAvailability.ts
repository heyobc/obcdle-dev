declare const __OBCDLE_SEKIZLE_PAGES__: boolean | undefined

export const sekizlePages = typeof __OBCDLE_SEKIZLE_PAGES__ !== 'undefined' && __OBCDLE_SEKIZLE_PAGES__
export const sekizleAvailable = import.meta.env.DEV || sekizlePages
