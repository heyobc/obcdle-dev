# OBCDLE — Sekizle yayın denetimi

Stage 42.6C.4 · 11 Aralık 2026

## Test kapsamı

| Rapor | Başarılı | Açıklama |
|---|---:|---|
| 42.6C.1 | 79 | 56 ana regresyon + ayrı çalıştırılan 23 Python sözlük testi |
| 42.6C.2 | 57 | 56 regresyon + 1 ortak kelime bildirme testi. Ana komut yalnız `test_validate_release_data.py` dosyasını keşfediyordu. |
| 42.6C.4 | 81 | 37 Python + 44 JavaScript. 23 sözlük testi ve daha önce ayrı duran Stage 39.2 deneysel regresyonu ana komuta eklendi. |

Aradaki 22, ayrı sözlük çalıştırmasının 23 testinin rapor dışı kalması ve C.2’de bir yeni JavaScript testinin eklenmesinden doğuyor. Kaybedilmiş test bulunmadı. `npm test` artık Python varsayılan keşfini kullanıyor. RC4’ün Python inceleme testleri ve gerçek yerel paketle çalışan Sekizle testi geçti. `VITE_WORD_REPORTS_ENABLED=true` yerel ortamda doğrulandı. Merkezi gönderim testi sahte istemci kullanır ve test kapsamındaki fark ortam bayrağından kaynaklanmıyor. Kelime Zinciri’nin mevcut trusted grafiğinde ipuçlarıyla uyumlu alternatif bulunmadığı için bir test atlandı.

## Merkezi bildirim

Kullanıcı, canlı Supabase migration’ının uygulandığını ve deneme kaydının iki tabloda da oluştuğunu doğruladı. Denetim canlı projede yeni kayıt veya ayar değişikliği yapmadı.

- İzole PostgreSQL, iki anonim kimliği, kelime/oyun tekilleştirmesini, Türkçe harf ve uzunluk doğrulamasını, hatalı sürüm girdisini ve dakikada 5 / 24 saatte 30 yeni kayıt sınırını doğruladı.
- Anonim oturumu bulunmayan çağrılar reddedildi. İstemci tablodan okuyamadı, yönetim durumunu değiştiremedi ve RPC dışında yazamadı. Bir oyuncunun aynı oyun ve kelime için yeniden bildiriminde ikinci kayıt oluşmadı.
- İstemci testi ağ hatası, rate limit ve sunucunun verdiği başarı yanıtını ayrı doğruladı. Tarayıcıda yerel kayıt ve kopyalanabilir metin çalıştı. Oyuncu, başarılı RPC yanıtı gelene dek merkezî gönderim onayı görmez.
- Supabase varsayılan anonim kayıt sınırını IP başına 30/saat olarak belgeliyor. Canlı projedeki ayarlı değer bu oturumda okunmadı. RPC sınırı doğrulanmış anonim kimliğe bağlı olduğu için çoklu kimlik veya IP kullanan otomasyonu durdurmaz. Merkezi toplamanın genel erişime açılması öncesi Auth sınırları ve kötüye kullanım göstergeleri gözden geçirilmeli. CAPTCHA uygulanacaksa anonim oturumdan önce token alan istemci akışı ayrı doğrulanmalı. Mevcut Sekizle gönderiminde CAPTCHA token’ı gönderilmiyor. Genel yayında merkezi gönderimi kapalı tutmak yerel bildirim akışını açık bırakır. [Supabase Auth sınırları](https://supabase.com/docs/guides/auth/rate-limits) · [Anonim oturum ve kötüye kullanım](https://supabase.com/docs/guides/auth/auth-anonymous)

## Sekizle ve build doğrulaması

- RC4 başlatma kontrolü 50 SHA-256 kaydını, **8.497 tahmin / 1.295 cevap** kapasitesini, benzersizliği ve cevapların tahminlere dahil olmasını doğruladı.
- Regresyonlar 15/13/11 tahminli üç zorluğu, üç modu, sekiz benzersiz hedefi, İstanbul Günlük tarihini, eski kayıtları, tekrar eden harfleri ve Türkçe normalizasyonu doğruladı.
- İzole Chrome’da 320, 390, 768 ve 1440 px genişliklerde, iki temada ve iki sonuç türünde 16 görünüm kontrolü geçti. Eski Günlük rota, sonuç kartları ve altındaki sekiz tahta, istatistikler, spoiler içermeyen paylaşım, yerel rapor, kaynak ekranı ve altı yerel atıf bağlantısı kontrol edildi. Gerçek cihaz kullanılmadı.
- Normal build ve Pages build geçti. Pages zincir denetimi **265 bağlantı, 718 bulmaca, 19 Günlük kayıt** doğruladı. Pages JavaScript dosyasında mevcut 500 kB boyut uyarısı var.
- İki üretim çıktısında Sekizle rotası, RC4 listeleri, RC4 kaynak ve lisans dosyaları ile kelime bildirme RPC çağrısı bulunmadı. Bunlar yerel geliştirme koşullarına bağlı. Pages ayrıca ortak Supabase istemcisini yayın build’inde devre dışı bırakıyor. Normal üretim çıktısında mevcut Kelime Zinciri istemcisi için Supabase URL ve publishable anahtar bulundu. Pages çıktısı bu iki değeri de içermiyor. İki çıktıda taranan gizli anahtar eşleşmesi bulunmadı. `.env.local` Git dışında.
- Lint ve `git diff --check` geçti. Stage 39.2 yerel deneysel grafikte alternatif cevap testi de geçti.

## Yayın deposu ve gerekli işler

Yerel `obcdle-public` deposu salt okunur incelendi. `main`, `origin/main` ile aynıydı. Son commit `f5ffb88`, uzak adres `heyobc/obcdle` ve mevcut workflow `npm run build:pages` ile Kelime Zinciri paketini üretip Pages’e gönderiyor. Sekizle kaynakları mevcut yayın deposunda izlenmiyor. Workflow’un build adımında Supabase değişkeni yok.

1. **İçerik ve dağıtım kararı.** RC4 AI ön değerlendirmesi insan onayı olarak kaydedilmedi. İnsan içerik incelemesi ve kullanıcı yayın kararı açık. RC4 yayınlanacaksa yalnız onaylanan Sekizle listelerini ve gerekli lisans/atıf dosyalarını taşı. Araştırma dosyaları, Harfleş ve genel sözlük kapsam dışı.
2. **Üretim entegrasyonu.** Sekizle menüsü, kartı, rotası ve istatistikler için açık bir yayın seçeneği ekle. Hash doğrulamasından sonra iki beş harfli listeyi build’e al. Yerel Vite middleware’iyle sunulan lisans, manifesto ve madde atıf dosyalarının üretimde statik, `/obcdle/` uyumlu yolları olmalı. Ekranda BOUN ve Türkçe Wikisözlük sürümleri, katkı sahipleri, değişiklikler ve CC BY-SA 4.0 bildirimi görünür kalmalı. Oyun kodu lisansı ayrı. Paket seçimi değişirse manifestoyu yeni dosyalarla eşleştir. [Atıf taslağı](TURKISH_LEXICON_IN_APP_ATTRIBUTION.md) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/legalcode) · [Wikimedia yeniden kullanım koşulları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content)
3. **Merkezi bildirim seçeneği.** Önce üretim için ayrı bir Sekizle bildirim kapısı ve dar istemci yapılandırması gerekli. Mevcut Pages Supabase engelini yalnız env değişkeniyle aşmak mümkün değil. Merkezi gönderim açılacaksa GitHub **Settings → Secrets and variables → Actions → Variables** altında `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` ve `VITE_WORD_REPORTS_ENABLED` tanımlanıp yalnız build adımına aktarılmalı. Publishable key istemciye açık değerdir. Service role, secret key ve veritabanı parolası `VITE_` değişkeni olamaz. Bu değişiklik Kelime Zinciri geri bildirimlerini otomatik etkinleştirmemeli. [GitHub Actions değişkenleri](https://docs.github.com/en/actions/how-tos/write-workflows/choose-what-workflows-do/use-variables) · [Supabase anahtarları](https://supabase.com/docs/guides/api/api-keys)
4. **Yayın provası.** Açık Sekizle yayın seçeneğiyle temiz checkout’tan Pages build al. Normal ve derin hash bağlantılarını, atıf dosyalarının HTTP yanıtlarını, yerel kayıtları ve bildirim başarısızlığı davranışını bu çıktı üzerinden tekrar doğrula. Resmî Günlük başlangıcı belirlenmedi. Eski Günlük ve aktif kayıtlar korunmalı.

Yayın engelleri açık. Bu denetimde yayın deposuna yazılmadı, commit, push, merge veya deploy yapılmadı.
