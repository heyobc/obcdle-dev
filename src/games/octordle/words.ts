import { localDictionary } from './localDictionary'

// Frozen vocabulary for rounds and date assignments created before RC4.
export const legacyAnswerWords = [
  'armut', 'elmas', 'incir', 'kavun', 'kiraz', 'limon', 'mango', 'hurma',
  'biber', 'salça', 'ayran', 'reçel', 'şeker', 'lokum', 'simit', 'börek',
  'kekik', 'köfte', 'ekmek', 'çorba', 'pilav', 'makas', 'kalem', 'kitap',
  'silgi', 'dosya', 'tahta', 'çanta', 'fırça', 'havlu', 'tabak', 'çanak',
  'kaşık', 'çatal', 'bıçak', 'perde', 'halat', 'duvar', 'kapak', 'kilit',
  'dolap', 'sehpa', 'teker', 'pedal', 'vites', 'motor', 'deniz', 'nehir',
  'gölet', 'bulut', 'güneş', 'yağış', 'orman', 'tohum', 'çiçek', 'çimen',
  'kayık', 'sahil', 'koyun', 'manda', 'zebra', 'geyik', 'aslan', 'tavuk',
  'horoz', 'ördek', 'balık', 'yunus', 'martı', 'karga', 'serçe', 'sinek',
  'böcek', 'pazar', 'çarşı', 'durak', 'sokak', 'cadde', 'şehir', 'bölge',
  'köprü', 'tünel', 'liman', 'sabah', 'öğlen', 'akşam', 'bugün', 'yarın',
  'zaman', 'tarih', 'çağrı', 'hafta', 'kazak', 'çorap', 'kemer', 'yelek',
  'ceket', 'şapka', 'terzi', 'sepet', 'çelik', 'demir', 'bakır', 'altın',
  'gümüş', 'kömür', 'beton', 'sahne', 'müzik', 'şarkı', 'türkü', 'ritim',
  'roman', 'yazar', 'resim', 'çizgi', 'kalıp', 'tablo', 'motif', 'forma',
] as const

const additionalGuesses = [
  'dilim', 'takım', 'rakip', 'tekme', 'güreş', 'kayak', 'başka', 'küçük',
  'büyük', 'geniş', 'derin', 'sıcak', 'soğuk', 'temiz', 'kirli', 'beyaz',
  'siyah', 'yeşil', 'pembe', 'kızıl',
] as const

export const legacyVersion = 'mvp-v1'
export const dictionaryVersion = localDictionary?.version ?? legacyVersion
export const answerWords: readonly string[] = localDictionary?.answers ?? legacyAnswerWords
export const legacyGuessWords: ReadonlySet<string> = new Set([...legacyAnswerWords, ...additionalGuesses])
export const guessWords: ReadonlySet<string> = localDictionary ? new Set(localDictionary.guesses) : legacyGuessWords

export function vocabularyFor(version: string) {
  if (version === legacyVersion) return legacyGuessWords
  return version === dictionaryVersion ? guessWords : undefined
}
