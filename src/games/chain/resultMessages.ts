const winMessages = [
  'TDK seni takibe alabilir.',
  'Bugün beyin hücreleri mesai yaptı.',
  'Türkçe öğretmenin gurur duyardı.',
  "Bunu CV'ye yazabilir miyiz?",
  'Kelimeler bugün senden korktu.',
  'Bu zincire nazar boncuğu takılır.',
  'Ünlü harfler imza günü düzenliyor.',
  'Klavye ilk kez bu kadar sessiz gurur duydu.',
  'Sözlük biraz hava almaya çıktı.',
  'Son kelimeyi de bağladın. Düğümü kim çözecek?',
  'Beyin lobları iş bölümünü sonunda çözmüş.',
  'Bu galibiyeti aile grubunda duyurmak serbest.',
  'Kelimeler sıraya girdi, kantin kavgası çıkmadı.',
  'Bir sonraki bulmaca özgeçmişini istedi.',
  'Bu kadar düzgün bir zincire kuyumcu kefil olur.',
  'Bugün alfabenin aidatını fazlasıyla ödedin.',
  'Kelime haznesinin kapısı açık kalmış, bereketi ondan.',
  'Klavye bir alkışlayacaktı ama eli yok.',
  'Zincir tamam. Çayı kim koyuyor?',
  'Son harf, görevini tamamlayıp emekliye ayrıldı.',
]

const lossMessages = [
  'Türkçeyle aramız biraz bozuldu.',
  'Beyin bugün izinliymiş.',
  'Kelimeyi biliyorduk da neyse.',
  'TDK ile görüşmelerimiz sürüyor.',
  'Bu oyunu hiç oynamamış sayalım.',
  'Kelimeler bu kez kendi aralarında anlaştı.',
  'Zincir koptu, parçaları poşete koyduk.',
  'Son can terliklerini alıp çıktı.',
  'Alfabe rövanş için takvimine bakıyor.',
  'Bir kelime eksik kaldı. Çay tam.',
  'Klavye hâlâ ifadesini vermedi.',
  'Bazı kelimeler bugün evde yokmuş.',
  'Son tahminimiz bir sonraki otobüsü bekliyor.',
  'Sözlükle çay içip bu meseleyi kapatalım.',
  'Bu zincir biraz fazla esnedi.',
  'Canlar dağıldı, harfler toplantıya devam ediyor.',
  'Cevap ekran açılınca akla gelme geleneğini sürdürdü.',
  'Bu sefer kelimeler deplasmanda kazandı.',
  'Tahminler gitti, çerezleri masada kaldı.',
  'Alfabenin de bazen kapısı içeriden kilitli oluyor.',
]

export function getResultMessage(gameId: string, won: boolean): string {
  const messages = won ? winMessages : lossMessages
  let hash = 2166136261

  for (let index = 0; index < gameId.length; index++) {
    hash = Math.imul(hash ^ gameId.charCodeAt(index), 16777619)
  }

  return messages[(hash >>> 0) % messages.length]
}
