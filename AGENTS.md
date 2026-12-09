# OBCDLE

OBCDLE, React, TypeScript ve Vite ile geliştirilen bir Türkçe kelime zinciri oyunudur. Geliştirme ortamı Windows, PowerShell ve VS Code'dur.

## Mimari

- `src/App.tsx` ana sayfa ve oyun arasındaki geçişi yönetir. `src/games/chain/ChainGame.tsx` bulmaca tahtasını, tahmin akışını, canları, ipuçlarını ve fiziksel ve sanal klavyeyi yönetir. Ortak stiller `src/index.css` dosyasındadır.
- `answerEngine.ts` kelime bağlantı grafiğiyle tahminleri değerlendirir ve zinciri tamamlayan alternatif cevapları kabul eder. `gameSession.ts`, `puzzleGenerator.ts` ve `dailyChallenge.ts` Klasik, Sınırsız ve Günlük oturumlarını ve bulmaca seçimini yönetir. Günlük bulmaca gece yarısı yenilenir.
- `gameStorage.ts` oyun moduna ve zorluğa göre bağımsız kayıt alanlarını ve eski kayıtların geçişini yönetir. `history.ts` bulmaca tekrarlarını önlemeye yardımcı olur. `statistics.ts` oyun sonuçlarını, `feedback.ts` ise bulmaca beğenilerini LocalStorage'da tutar.
- `answerReports.ts` yönlü kelime bağlantılarını ve bulmaca bağlamını ayrı bir LocalStorage anahtarında saklar. `AnswerReportButton.tsx` bildirimi kaydeder. Bildirim, tahminin sonucunu ve kalan canı değiştirmeden incelenmek üzere saklanır.
- `scripts/` dizinindeki Python araçları sözlük, kelime bağlantı grafiği ve bulmaca havuzu üretiminde kullanılır. Oyun, `data/processed/puzzles_playable.json` içindeki onaylı bulmacaları yükler.

## Geliştirme kuralları

- İşe mevcut dosyaları ve Git durumunu inceleyerek başla. Kullanıcının commit edilmemiş değişikliklerini koru. Commit, push ve branch değişikliği için kullanıcıdan izin al.
- Mevcut oyun mekaniklerini, istatistikleri ve LocalStorage kayıtlarıyla geriye dönük uyumu koru.
- Arayüzü sade tut ve teknik çalışma durumlarını oyuncuya gösterme. Gizli `.board-input` programatik olarak odaklanabilmeli ve fare tıklamalarını yakalamamalı.
- ESLint kurallarını etkin tut ve gereksiz bağımlılık ekleme. Lisansı kesinleşmemiş veri dosyalarını Git'e ekleme.
- Kullanıcıyla Türkçe iletişim kur. Değişiklikleri `npm.cmd test`, `npm.cmd run build`, `npm.cmd run lint` ve `git diff --check` ile doğrula.

## Tasarım sistemi

- Midnight Lavender ana tasarım kimliğidir. Dusty Rose ikincil vurgu olarak günlük bulmaca, can ve ipucu gibi detaylarda kullanılır.
- Arka plan `#120F1A`, yüzey `#1A1624`, panel `#221D2E`, kenarlık `#3A314B`.
- Lavender `#8E7CC3`, Soft Lavender `#B7A8E6`, Dusty Rose `#C98FA3`, Soft Rose `#E2B6C3`.
- Ana metin `#F3EEF9`, ikincil metin `#B9B0C9`.
- Ana yazı tipi Plus Jakarta Sans (SIL Open Font License 1.1). `obcdle.` logosu küçük harfli ve kalındır. Noktası Dusty Rose rengindedir.
- Global renk, tipografi, boşluk, yarıçap, gölge, geçiş ve odak değişkenleri `src/index.css` dosyasındadır. Durumları metin veya başka bir görünür işaretle destekle. Hareket azaltma tercihini gözet. Yoğun parlama, cam efektleri ve gereksiz renk geçişlerinden kaçın.
- `src/App.tsx` ortak navigasyonu, hash rotalarını ve istatistik panelini yönetir. `src/HomePage.tsx` oyun kataloğunu gösterir. Günlük rota oyunu mevcut günlük kayıt alanından açar.

## Karşılama mesajları

- `src/welcomeMessages.ts` havuzunda Türk internet ve oyuncu mizahı, gündelik ironi, absürt durumlar ve kelime oyunları kullanılır. Oyuncuya doğrudan seslen ve hafifçe takıl. Reklam sloganlarından, kişisel gelişim cümlelerinden ve birbirini tekrar eden esprilerden kaçın.
- Her tam sayfa yüklemesinde seçim React dışında bir kez yapılır. Son gösterilen mesaj ayrı bir LocalStorage anahtarında tutulur. Normal mesaj art arda gösterilmez.
- Yüzde 10 olasılıkla çıkan gizli mesaj, iki satır büyük harf ve kalın italik Plus Jakarta Sans kullanır. İlk satır Primary Text, ikinci satır Soft Lavender rengindedir. İkinci satırın altında ince Dusty Rose çizgisi vardır. Fotoğraf veya açıklayıcı etiket ekleme. Kısa giriş animasyonunu hareket azaltma tercihinde kapat.

## Açık ve koyu tema

- Varsayılan tercih koyudur. Açık, Koyu ve Sistem seçenekleri ortak Ayarlar panelinden anında uygulanır. Tercih `obcdle_theme_v1` anahtarında saklanır. HTML başındaki betik ilk çizimden önce tercihi uygular. Sistem modu işletim sisteminin renk tercihini canlı izler.
- Açık tema paleti: arka plan `#F6F3FA`, yüzey `#FFFFFF`, panel `#EDE7F5`, Lavender `#7965AE`, Dusty Rose `#AB627E`, ana metin `#292335`, ikincil metin `#70657E` ve kenarlık `#DCD3E8`.
- Açık temada metin vurguları için Lavender `#64518E` ve Rose `#774258` kullanılır. Buton, harf kutusu, can, durum mesajı, odak ve modal renkleri `src/index.css` içindeki semantik değişkenlerden beslenir.

## Proje durumu

- Paket ve kilit dosyası sürümü `0.8.5-alpha`. v0.9.0 Alpha arayüz çalışmaları tamamlandı. Yayın kararı veri denetimindeki engeller kapanana kadar beklemede.
- Ana sayfa, ortak navigasyon, Midnight Lavender ve Dusty Rose tasarım sistemi, 120 karşılama mesajı ve yüzde 10 olasılıklı Easter Egg tamamlandı.
- Kelime Zinciri tahtası, 29 harfli Türkçe klavye, can ve ipucu göstergeleri, yardım paneli ve hareket azaltma desteği hazır. Mobilde `inputMode="none"` kullanılır. Fiziksel klavye, programatik odak ve `.board-input` için `pointer-events: none` korunur.
- İstatistik, bulmaca ve bağlantı değerlendirmesi, cevap bildirme, Açık/Koyu/Sistem tema ayarları, mobil yerleşim ve modal erişilebilirliği tamamlandı.
- Kazanma ve kaybetme ekranları mevcut kayıt metriklerini kullanır. `gameResults.ts` paylaşım metnine çözüm, harf veya dahili bulmaca kimliği koymaz. Yerel paylaşım, pano ve manuel kopyalama akışları desteklenir.
- Son regresyonda 16 test geçti, gerçek veriyle alternatif kabul testi atlandı ve başarısız test olmadı. Yerel havuzdaki 14 Günlük bulmaca ve İstanbul günü değişimi doğrulandı. Chrome ve Firefox emülasyonu kullanıldı. Gerçek cihaz ve WebKit doğrulaması açık.

## Yayına hazırlık

1. [Veri altyapısı denetimindeki](docs/DATA_RELEASE_AUDIT.md) Leipzig arşivi ve KeNet lisans kayıtlarını incele. Kaynak sürümünü, özetini, izin kapsamını ve atıfları kayıt altına al.
2. Yayın için yeniden dağıtım hakkı belgelenmiş, sürümü sabit bir oyun verisi paketi hazırla. `data/raw/`, `data/processed/` ve `dist/` Git dışında kalır. Lisans incelemesi kapanmadan mevcut veri dosyalarını ekleme.
3. Denetimdeki doğal Zor seviye aday çiftlerini editoryal olarak doğrula. Alternatif çözüm için mevcut tek çözüm filtresiyle uyumlu bir yayın kuralı belirle. Gerçek trusted veriyle en az bir alternatif kabul regresyonu sağla.
4. Temiz kurulumda oynanabilir build, üç zorluk ve 14 Günlük bulmaca doğrulandıktan sonra sürüm kararını yeniden değerlendir. Günlük cevap gizliliği gerekirse ayrı bir backend aşamasında ele alınır. Merkezi veri tabanı ve Octordle geliştirmesi bu oturumun kapsamı dışındadır.

## Veri manifesti ve yayın kontrolü

- `data/manifest.json` kaynak künyelerini, SHA-256 değerlerini ve başlıca türevlerin kaynak ilişkilerini kaydeder. Ham veya işlenmiş veri içeriği, kişisel yol ve gizli bilgileri manifeste ekleme.
- Kullanım ve dağıtım durumlarını ayrı değerlendir. Bir kaydı `approved` yapmadan önce ilgili lisans ve kanıtı kaydet. Türevin hakları ayrıca incelenir.
- `npm.cmd run validate:data` geliştirme veri sağlığını, `npm.cmd run validate:release` yayın onaylarını da kontrol eder. Yayın kontrolü çözülmemiş lisans durumunda başarısız olmalı. Normal build bu kontrollere bağlı değildir.

## Merkezi geri bildirim

- Stage 38.4 kapsamı `puzzle_feedback`, `relation_feedback` ve `answer_reports` tabloları ve dar yazma RPC’sidir. Anonim Auth ilk gönderim için kullanılır. Oyun motoru, Günlük, kayıtlar, istatistikler ve oyun verileri yerelde kalır.
- Sadece yeni kullanıcı işlemlerini kuyruğa al. Eski LocalStorage verilerini ve tam zincirleri aktarma. Oyun, yerel kayıt ve kullanıcıya görünen gönderim durumu bağlantı kesintisinde çalışmalı.
- `.env.local` Git dışında kalır. Frontend Supabase için `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` ve halka açık `VITE_TURNSTILE_SITE_KEY` kullanır. Turnstile sırrı yalnız Supabase Dashboard’da saklanır. Yeni anonim geri bildirim oturumu CAPTCHA gerektirir. SQL migration uzak ortama manuel uygulanır. Public beta öncesi anonim kimlik ve yazma RPC’sinin spam/bot korumasını doğrula.

## Kelime bağlantılarında kesin dilsel kalite

1. Her bağlantıyı yönlü değerlendir. Ters yön için ayrı bir dil kararı gerekir.
2. İki kelimeyi oyunda gösterilen tam biçimleriyle incele. Ek çıkarma, ek ekleme, sözcük sırasını değiştirme veya yazımı otomatik düzeltme yoluyla kabul etme.
3. Anlamsal veya tematik yakınlık tek başına yeterli değildir. İki kelime verilen yönde doğal, yaygın ve bağımsız bir Türkçe ifade oluşturmalı.
4. Eksik üçüncü sözcük, belirli bir cümle veya nesne bağlamı gerektiren parçaları karantinaya al.
5. Dilbilgisel olarak kurulabilen zorlama ifadeleri ve yaygınlığı belirsiz çiftleri insan incelemesine bırak. Zinciri uzatması veya ipucuna uyması kalite ölçütünü değiştirmez.
6. Karantinaya alınan çiftler deneysel bulmaca havuzundan ve cevap motorunun eriştiği deneysel graph’tan birlikte çıkarılır. Alternatif çözümlere aynı kurallar uygulanır.
7. Yapay zekâ incelemesi, insan onayı ve dağıtım izni ayrı kaydedilir. Deneysel kabul yayın onayı vermez.

Örnek olarak `deri kapak`, `ekran kartı` ve `karar vermek` verilen yönde doğal kullanımlardır. `kapağı deri`, `kartı ekran` ve `vermek karar` bağımsız bağlantı olarak kabul edilmez. Yerel Günlük oyun mevcut üretim graph’ı ve takvimini kullanır. Sıkı inceleme veri seti yerel Klasik ve Sınırsız’a uygulanır.
