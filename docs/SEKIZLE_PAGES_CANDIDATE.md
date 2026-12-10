# OBCDLE Sekizle · Yerel Pages yayın adayı

Bu aday, mevcut Kelime Zinciri yayın paketini ve Sekizle RC4’ün 8.497 tahmin ile 1.295 cevap listesini içerir. RC4 AI ön incelemesi insan onayı olarak kaydedilmedi.

## Kullanıcı yayın kararları

- Kullanıcı RC4 için yayın onayı verdi.
- Sekizle Günlük başlangıcı **12 Aralık 2026**, saat dilimi **Europe/Istanbul**. Bu kayıt yayın kararını belgeler. Mevcut adayın Günlük yapılandırması henüz güncellenmedi.
- Merkezi kelime bildirimi güvenlik kurulumu tamamlandıktan sonra üretimde etkinleştirilecek.
- Stage 42.6C.6 henüz başlamadı. Cloudflare Turnstile ve Supabase CAPTCHA kurulumu bekliyor.

## Yerel doğrulama

```powershell
npm.cmd ci
npm.cmd test
npm.cmd run build:pages
npm.cmd run lint
npm.cmd run preview
```

Vite’ın gösterdiği adresin `/obcdle/` yolunu aç. Ana sayfadan iki oyuna da ulaşılabilir. Sekizle’nin üretim Günlük takvimi başlangıç kararı verilene kadar boş. Tarih kararı `src/games/octordle/dailyCalendar.ts` dosyasına İstanbul takvim tarihi ve sözlük sürümüyle eklenebilir. Yeni bir sürümde önceki tarih aralıklarının donmuş cevap havuzlarını sakla. Sekizle üretim kayıtları geliştirmeden ayrı anahtarlarla saklanır.

## Veri ve lisans

`release/pages/` mevcut Kelime Zinciri paketinin doğrulanmış kopyasıdır. `release/sekizle-dictionary/` yalnız Sekizle listelerini, BOUN ve Türkçe Wikisözlük için CC BY-SA 4.0 lisans ve atıf kayıtlarını içerir. Wikisözlük atıf tablosu kullanılan biçimlerle sınırlıdır ve kök madde bağlantılarını korur. Uygulama içi **Sözlük ve Kaynaklar** ekranı dosyaları `/obcdle/__sekizle_dictionary__/` altından açar. Veri lisansı oyun kodunun lisansından ayrı değerlendirilir. `FILES.json` ve `SHA256SUMS` temiz kaynak adayını tanımlar.

## Merkezi bildirim

Varsayılan akış cihazda kayıt ve kopyalamadır. Merkezi gönderim, build sürecine açıkça aktarılan üç değişkenle etkinleşir. GitHub’da **Settings → Secrets and variables → Actions → Variables** altında `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` ve `VITE_WORD_REPORTS_ENABLED=true` değerlerini tanımla. Workflow bu değerleri yalnız build adımına verir ve inceleme için işlenmiş çıktı üretir. Service role anahtarı, veri tabanı parolası, secret key ve `.env.local` pakete girmez. [GitHub Actions değişkenleri](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables) · [Supabase anahtarları](https://supabase.com/docs/guides/api/api-keys)

Canlı projede kelime bildirme migration’ı kullanıcı tarafından uygulandı. Bu aday için canlı ayar değişikliği yapılmadı. Merkezi bildirimden önce Supabase **Authentication → Providers** alanındaki anonim girişi ve **Rate Limits** alanındaki anonim kayıt sınırını kontrol et. RPC oyuncu başına dakikada 5, 24 saatte 30 yeni bildirim kabul eder. Çoklu anonim kimliklerle yapılan kötüye kullanıma karşı yükü izle. CAPTCHA etkinleştirilecekse önce istemcinin anonim girişte sağlayıcı token’ını başarıyla ilettiğini bir test ortamında doğrula. Mevcut Sekizle akışı CAPTCHA token’ı iletmiyor. Bu doğrulama tamamlanana kadar genel erişimde merkezi gönderimi kapalı tutabilirsin. [Supabase anonim oturumları](https://supabase.com/docs/guides/auth/auth-anonymous) · [Auth hız sınırları](https://supabase.com/docs/guides/auth/rate-limits)

## Yayın öncesi

Yayın sırasında kaynak ve atıf kapsamı doğrulanmalı. Kullanıcı yayın onayı, AI inceleme kayıtlarının insan onayı durumunu değiştirmez. Aday iş akışı manuel build ve indirilebilir çıktı üretir. Canlı yayın iş akışı bu adımda değiştirilmez.
