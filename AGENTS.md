# OBCDLE

OBCDLE, React, TypeScript ve Vite ile geliştirilen bir Türkçe kelime zinciri oyunudur. Geliştirme ortamı Windows, PowerShell ve VS Code'dur.

## Mimari

- `src/App.tsx` oyun arayüzünü açar. `src/games/chain/ChainGame.tsx` bulmaca tahtasını, tahmin akışını, canları, ipuçlarını ve fiziksel ve sanal klavyeyi yönetir. Ortak stiller `src/index.css` dosyasındadır.
- `answerEngine.ts` kelime bağlantı grafiğiyle tahminleri değerlendirir ve zinciri tamamlayan alternatif cevapları kabul eder. `gameSession.ts`, `puzzleGenerator.ts` ve `dailyChallenge.ts` Klasik, Sınırsız ve Günlük oturumlarını ve bulmaca seçimini yönetir. Günlük bulmaca gece yarısı yenilenir.
- `gameStorage.ts` oyun moduna ve zorluğa göre bağımsız kayıt alanlarını ve eski kayıtların geçişini yönetir. `history.ts` bulmaca tekrarlarını önlemeye yardımcı olur. `statistics.ts` oyun sonuçlarını, `feedback.ts` ise bulmaca beğenilerini LocalStorage'da tutar.
- `answerReports.ts` yönlü kelime bağlantılarını ve bulmaca bağlamını ayrı bir LocalStorage anahtarında saklar. `AnswerReportButton.tsx` bildirimi kaydeder. Bildirim, tahminin sonucunu ve kalan canı değiştirmeden incelenmek üzere saklanır.
- `scripts/` dizinindeki Python araçları sözlük, kelime bağlantı grafiği ve bulmaca havuzu üretiminde kullanılır. Oyun, `data/processed/puzzles_playable.json` içindeki onaylı bulmacaları yükler.

## Geliştirme kuralları

- İşe mevcut dosyaları ve Git durumunu inceleyerek başla. Kullanıcının commit edilmemiş değişikliklerini koru. Commit, push ve branch değişikliği için kullanıcıdan izin al.
- Mevcut oyun mekaniklerini, istatistikleri ve LocalStorage kayıtlarıyla geriye dönük uyumu koru.
- Arayüzü sade tut ve teknik çalışma durumlarını oyuncuya gösterme. Gizli `.board-input` programatik olarak odaklanabilmeli ve fare tıklamalarını yakalamamalı.
- ESLint kurallarını etkin tut ve gereksiz bağımlılık ekleme. Lisansı kesinleşmemiş veri dosyalarını Git'e ekleme.
- Kullanıcıyla Türkçe iletişim kur. Değişiklikleri `npm.cmd run build` ve `npm.cmd run lint` ile doğrula.
