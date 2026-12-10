export type LocalDictionary = {
  version: string
  guesses: string[]
  answers: string[]
  attributionBase: string
  publication: boolean
}

// Vite supplies only the two verified five-letter lists and their attributions.
export const localDictionary: LocalDictionary | null = null
