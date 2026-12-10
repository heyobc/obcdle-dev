# OBCDLE

OBCDLE, React, TypeScript ve Vite ile geliştirilen bir Türkçe kelime zinciri oyunudur. Klasik, Sınırsız ve Günlük modları, üç zorluk seviyesi, ipuçları, yerel kayıt ve istatistikler içerir. Paket sürümü `0.8.5-alpha`.

## Yerel kurulum

Node.js, npm ve Python 3.11 veya üzeri gerekir. PowerShell üzerinden çalıştır:

```powershell
npm.cmd ci
npm.cmd run dev
```

Temiz clone, `data/manifest.json` içindeki kaynak künyelerini içerir. `data/raw/` içindeki beş ham dosya ve geri bildirim dahil bütün yerel ham girdiler, `data/processed/` içindeki inceleme dosyaları, ara çıktılar ve oyun verileri Git dışında tutulur. İstemci oynayabilmek için özellikle `data/processed/answer_graph.json` ve `data/processed/puzzles_playable.json` dosyalarına ihtiyaç duyar. Bu yokken build ve ana sayfa çalışabilir. Kelime Zinciri ve Günlük ekranları “Oynanabilir bulmaca bulunamadı” durumunu gösterir. Veri kullanan oyun regresyonları için yerel oyun JSON’ları gerekir.

Yetkili olduğun çalışma kopyasındaki veriyi manifestteki göreli konumlara yerleştir. Kaynak, editoryal kararlar ve yeniden üretim sırası için veri denetimine bak. Lisansı belirsiz çıktıları Git’e ekleme veya başkalarıyla paylaşma. [Veri denetimi](docs/DATA_RELEASE_AUDIT.md)

### Sekizle RC4 yerel testi

Yerel RC4 paketini `data/processed/lexicon_production_rc4/` altında tut. `npm.cmd run dev:sekizle` ile sunucuyu aç ve terminaldeki adresin sonuna `#/octordle` ekle. Başlangıçta üst paketin ve iki kaynak paketinin SHA-256 kayıtları denetlenir. Tarayıcının oyun modülü 8.497 tahmin ve 1.295 cevap kelimesini yükler. Kelime atıfları **Sözlük ve Kaynaklar** bölümünden isteğe bağlı açılır.

İlk denemede mevcut kayıt varsa **Yeni oyun** ile bir RC4 Klasik veya Sınırsız turu açabilirsin. Önceden açılmış turlar kendi hedeflerini ve sözlük sürümlerini korur. 11 Aralık 2026 yerel Günlük sözlük geçişi için kullanılır. Öncesindeki tarihler MVP havuzuna bağlıdır. Gelecekte yeni bir Günlük sözlüğü eklerken eski tarih aralıklarının sürümlü havuzlarını koru. Bu tarih resmî Günlük yayın başlangıcını belirlemez.

RC4 araştırma paketi Git dışında kalır. Normal geliştirme modu MVP sözlüğünü kullanır. Ayrı Sekizle Pages adayını `python scripts/prepare_sekizle_pages.py` ile oluştur. Hazır adayın build ve yayın koşulları [Sekizle Pages aday belgesinde](docs/SEKIZLE_PAGES_CANDIDATE.md) yer alır.

### Sekizle kelime bildirimleri

Kelimeyi Bildir seçeneği kaydı cihazda tutar ve paylaşılabilir metin verir. Merkezi gönderim varsayılan olarak kapalıdır.

1. Supabase Dashboard → **SQL Editor** üzerinden [kelime bildirme migration’ını](supabase/migrations/202612110001_word_reports.sql) uygula. Ardından **Authentication → Providers** altında anonim oturumların etkin olduğunu ve **Rate Limits** ayarlarını kontrol et. Mevcut CAPTCHA yapılandırmasını koru.
2. `.env.local` dosyasında mevcut `VITE_SUPABASE_URL` ve `VITE_SUPABASE_PUBLISHABLE_KEY` değerleriyle birlikte `VITE_WORD_REPORTS_ENABLED=true` tanımla. Geliştirme sunucusunu yeniden başlat ve Sekizle’de **İncelemeye Gönder** seçeneğini dene. Frontend yalnız publishable anahtar kullanır.
3. **Table Editor** üzerinden `reported_words` kaydında inceleme durumu, dilsel geçerlilik, dağıtım uygunluğu ve Sekizle tahmin, Sekizle cevap ve Harfleş kararlarını ayrı tut. Bildirimler sözlüğü otomatik güncellemez. Oyuna göre sayılar `word_reports` tablosunda kelime ve oyun kimliğiyle gruplanabilir. Oyunlar arası benzersiz oyuncu sayısı için `count(distinct player_id)` kullan.

RPC, anonim oturum başına dakikada 5 ve 24 saatte 30 yeni bildirim kabul eder. Aynı oyun ve kelime için tekrarlanan gönderimler sayıyı artırmaz. Bu sınır, farklı anonim oturumlar açan otomasyonu tek başına durdurmaz. Genel erişim öncesinde Supabase Auth sınırlarını ve kötüye kullanım sinyallerini gözden geçir. [Anonim oturumlar](https://supabase.com/docs/guides/auth/auth-anonymous) · [Auth hız sınırları](https://supabase.com/docs/guides/auth/rate-limits)

## Veri manifesti ve doğrulama

`data/manifest.json` sürümlü bir kaynak ve artefakt envanteridir. Her `records` girdisi benzersiz bir `id`, göreli dosya yolu, kaynak sürümü, tür, lisans kanıtı, SHA-256, inceleme notları ve `depends_on` içindeki kaynak kimliklerini taşır. Bir kaynaktan üretilen ve envantere alınan dosyalar o kimliğe başvuran kayıtların yollarından bulunur. Liste oyun paketine uzanan başlıca ara çıktıları kapsar.

1. Yeni kaynağın gerçek sürümünü, URL’sini, varsa indirme tarihini ve lisans kanıtını kaydet. Bilinmeyen alanları `null` bırak. Özel anahtar, kişisel yol veya veri içeriği ekleme.
2. Dosyanın SHA-256 değerini `Get-FileHash -Algorithm SHA256 -LiteralPath <dosya>` ile al ve manifestte küçük harfle kaydet. Kimliği kararlı tut. İşlenmiş dosyaları ayrı kayıtlar olarak ekle ve kaynak kimliklerini `depends_on` ile bağla.
3. Kullanım ve dağıtım izinlerini ayrı incele. Geçerli durumlar `approved`, `pending_review`, `restricted` ve `unknown`. `approved` için lisans ve kanıt gerekir. Ham girdi için bilinen bir lisans, ondan türetilen dosyanın dağıtım kararının yerine geçmez.
4. Geliştirme ve yayın kontrollerini çalıştır. Yeni hash’i ancak değişikliği ve kaynak zincirini inceleyip onayladıktan sonra kaydet.

```powershell
npm.cmd run validate:data
npm.cmd run validate:release
npm.cmd test
npm.cmd run build
npm.cmd run lint
```

`validate:data` lisans ve kaydedilmemiş SHA-256 durumlarını uyarı olarak gösterir. Geçersiz manifest, eksik kayıtlı dosya, yanlış SHA-256 veya geçersiz oyun verisi başarısız olur. `validate:release` kullanım veya dağıtım onayı eksik olan kayıtları ve kaydedilmemiş SHA-256 değerlerini de hata sayar. Bu kontrol aday veri paketinin hazırlandığı ortamda çalıştırılır. Bütün kayıtlı dosyalar o ortamda bulunmalı. Ham kaynakları yayımlanan pakete koyma. Doğrulayıcı salt okunur ve normal geliştirme ya da build sırasında otomatik çalışmaz.

Doğrulayıcının geçici dosyalarla çalışan testlerini bağımsız çalıştırmak için `python -m unittest discover -s tests -p test_validate_release_data.py` kullan. Mevcut veriyle çalıştırılan Günlük havuz testi, yerel oyun JSON’ları yoksa atlanır.

## Merkezi geri bildirim kurulumu

1. Supabase Dashboard’da `obcdle` projesini aç. **SQL Editor → New query** üzerinden [migration dosyasının](supabase/migrations/202612090001_feedback.sql) tamamını bir kez çalıştır.
2. **Authentication → Sign In / Providers** bölümünde yeni kullanıcılara izin ver ve **Allow anonymous sign-ins** seçeneğini etkinleştir. Uygulama ilk gönderimde anonim oturum açar. Oyuncudan e-posta veya parola istenmez. [Anonim oturum ayarları](https://supabase.com/docs/guides/auth/auth-anonymous)
3. Proje URL’sini ve `sb_publishable_` önekli publishable key’i, [örnekteki](.env.example) iki isimle Git dışında kalan `.env.local` dosyasına yaz. Vite’ı yeniden başlat. Dağıtım ortamında da aynı iki değişkeni build ortamında tanımla. Secret ve Service Role anahtarlarını frontend’e koyma.
4. İzole bir tarayıcı oturumunda bulmaca ve bağlantı oyu ver, oyu değiştir ve geri al. Bir cevap bildirimi gönder. **Table Editor** üzerinden üç tabloyu kontrol et. `vote` değeri boş olan kayıt geri alınmış oydur. Ayrı bir tarayıcı oturumu kullanarak kayıtların diğer oyuncunun oyu ile değişmediğini doğrula. Doğrudan API erişimi ve sınırlar için [izole SQL testi](supabase/tests/feedback.sql) mevcut.
5. Public beta açılmadan önce anonim giriş ve geri bildirim RPC’si için spam/bot korumasını doğrula. CAPTCHA/Turnstile’ı istemci entegrasyonu ve kota testleriyle birlikte devreye al. [Supabase CAPTCHA ayarları](https://supabase.com/docs/guides/auth/auth-captcha)

Supabase yapılandırması yoksa oyun, değerlendirmeler ve bildirimler yerelde çalışır. Merkezi gönderim yapılandırılmışsa başarısız işlem yerel kaydı etkilemez. Kuyruk açılışta, bağlantı geri geldiğinde veya **Tekrar gönder** ile yeniden denenir. Lisans ve release doğrulama adımları aynı şekilde uygulanır. [Merkezi geri bildirim mimarisi](docs/BACKEND_ARCHITECTURE.md)

## Yerel bulmaca oyun testi

```powershell
npm.cmd run dev:playtest
```

Bu komut, yerel Stage 39.6 dosyaları hazırken Klasik ve Sınırsız modlarda genişletilmiş havuzu açar. Oyun kayıtları, istatistik, geçmiş ve geri bildirim ayrı anahtarlarda tutulur. Merkezi gönderim devre dışıdır. Günlük, üretim graph’ı ve mevcut takvimi kullanır. Normal `npm.cmd run dev` ve yayın derlemesi üretim dosyalarını kullanır.

Deney dosyaları `data/processed/` altında Git dışında tutulur. Stage 39.4 temiz graph’ı ve havuzu ile Stage 39.6 editoryal taslağı ve ikinci inceleme CSV’si hazırsa `python scripts/build_expanded_playtest.py` ile havuzu yeniden üret. Önceki dil kararlarının gerekçeleri `stage39_4_quarantine.csv` dosyasındadır. [Önceki insan incelemesi seçkisi](docs/PUZZLE_PLAYTEST_REVIEW.md)

## OBCDLE Original

```powershell
npm.cmd run dev:original
```

Original, yerel `obcdle_original_*` dosyalarıyla açılır. Klasik, Sınırsız ve Günlük kendi graph’ını kullanır. Yerel oyun kayıtları ayrı tutulur ve geri bildirim sunucuya gönderilmez. Normal geliştirme, araştırma playtest’i ve yayın derlemeleri mevcut verilerini kullanır.

`data/processed/obcdle_original_editorial.txt` hazırsa `python scripts/build_original_playtest.py` graph’ı, bulmacaları, köken CSV’sini ve numaralı inceleme listesini yeniden üretir. Üretici yalnız Original taslağını veri girdisi olarak okur. Bu dosyalar Git dışında ve insan incelemesi ile yayın onayı bekliyor. [Yerel insan incelemesi](data/processed/obcdle_original_review.md)

## Kapalı beta yayın adayı

`python scripts/prepare_original_beta.py` komutu mevcut Original girdilerinin SHA-256 özetlerini `data/processed/original-2026-12-09-rc1/` dizinine kaydeder. Aynı sürümde değişen girdiler yeniden inceleme gerektirir. Çıktılar yereldir.

1. `baglanti_onayi.csv` dosyasını aç. Her yönlü çift bir kez listelenir. Önce Günlük satırlarını, ardından Zor ve Orta seviyelerde çok kullanılan bağlantıları incele. Yönü, gösterilen eki ve ifadenin tek başına doğallığını kontrol et. İncelediğin satırda `karar` alanına `approved` veya `rejected`, `inceleyen` alanına inceleyen kişinin tanımlayıcısını yaz. Diğer satırlar `pending_review` kalabilir. Her bulmaca, tüm bağlantıları onaylanınca pakete girer.
2. Kullanım ve yeniden dağıtım yetkisini belgeledikten sonra `haklar.json` dosyasına lisansı, kanıt referansını, ayrı kullanım ve dağıtım kararlarını, `snapshot.json` dosyasının SHA-256 özetini ve beta Günlük başlangıç tarihini (`YYYY-MM-DD`) yaz. RC3 paketi, insan onaylı 19 Günlük adayını ve üç zorluk seviyesini kapsar. RC3 kararları ve snapshot özeti, RC1 arşivinden ayrı tutulur.
3. Aktif aday RC3. `python scripts/prepare_original_beta.py --check-rc3` ile yalnız insan onaylı alt kümeyi paket yazmadan doğrula. Hakları belirten `haklar.json` dosyasını RC3 dizininde hazırla ve RC3 sürümünü, RC3 `snapshot.json` özetini ve 19 Günlük başlangıcını kullan. Haklar kaydedildikten sonra `python scripts/prepare_original_beta.py --stage` komutunu çalıştır. `package/` altında onaylı graph, playable havuz, köken CSV’si, manifest ve Günlük takvimi hazırlanır. Komut mevcut yayın doğrulayıcısını çalıştırır ve beş dosyanın özetlerini `SHA256SUMS` dosyasına yazar. İnceleme kayıtlarını ve hak belgelerini özel arşivde sakla.
4. Paket doğrulandıktan sonra dosyaları ayrı bir temiz çalışma kopyasına aynı göreli yollarla aktar. Temiz Git kopyası bu beş paket dosyasına ek olarak mevcut uygulama kaynaklarına ve paket kilidine ihtiyaç duyar. Araştırma dosyalarını aktarmadan `npm.cmd ci`, `npm.cmd run validate:release`, `npm.cmd run build` ve `npm.cmd run lint` çalıştır. Ayrı ve sabit beta adresi kullanarak mevcut sitenin LocalStorage kayıtlarını kendi adresinde koru. Beta adresinde Günlük kayıtları tarihe göre ayrılır ve 19 günlük döngü yeniden başlarken bulmaca kimliği yeni tarihi taşır.
5. İlk kurulumda gerçek iPhone Safari ve Android Chrome'da Klasik, Sınırsız ve Günlük modlarını, alternatif kabulünü, mobil klavyeyi, temayı, istatistikleri ve paylaşımı dene. Günlük sonucu yenile, ardından bir sonraki tarihte önceki sonucun korunduğunu doğrula.

### GitHub Pages yayını

Bu sürüm `https://<kullanıcı>.github.io/obcdle/` adresine göre derlenir. GitHub Free için yayın deposu herkese açık olmalıdır. Siteye erişenler istemci paketindeki Günlük cevapları inceleyebilir. Oyun, geri bildirim ve istatistikler tarayıcıda çalışır. Pages derlemesinde Supabase ve CAPTCHA devre dışıdır. [GitHub Pages yayın ayarları](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

1. Original RC3 için veriyi GitHub’da yayımlama, tarayıcılara dağıtma ve gerekiyorsa atıf koşullarını belgeleyen izin kaydını tamamla. İnsan incelemesi yalnız dilsel onaydır. RC3 dizinindeki `haklar.json` dosyasına RC3 sürümü, `snapshot.json` SHA-256 özeti, kullanım ve dağıtım kararları, lisans, erişilebilir izin kanıtı ve Günlük başlangıç tarihini kaydet.
2. `python scripts/prepare_original_beta.py --stage` ile yalnız onaylı paketi üret. Paket içindeki `data/manifest.json`, `data/processed/answer_graph.json`, `data/processed/puzzles_playable.json`, `data/processed/original_beta_provenance.csv` ve `src/games/chain/dailyChallenge.ts` dosyalarını aynı göreli yollarla `release/pages/` altına yerleştir. Dosya özetlerinin Git satır sonu dönüşümleriyle değişmemesi için `release/pages/data/processed/` için `.gitattributes` kuralı uygulanır. `npm.cmd run build:pages` izinleri, dosya özetlerini ve tam RC3 içeriğini doğrulamadan derlemeye başlamaz.
3. Yayın deposunu herkese açmadan önce izinsiz araştırma verilerinin, içerik taşıyan araştırma notlarının veya gizli dosyaların Git geçmişinde de bulunmadığını kontrol et. Gerekirse temiz bir herkese açık yayın deposu kullan. Yalnız onaylı paketle uygulama kaynaklarını ve workflow’u varsayılan dala gönder.
4. GitHub’da **Settings → Pages → Build and deployment → Source → GitHub Actions** seç. **Actions → Publish OBCDLE to GitHub Pages → Run workflow** ile varsayılan dalda ilk çalıştırmayı başlat. Sonraki varsayılan dal gönderimleri otomatik yayımlanır. Dış hizmet anahtarları gerekmez.

Yeni Git kopyasında `npm.cmd ci`, `npm.cmd test` ve `npm.cmd run build:pages` çalıştırılabilir. Araştırma verisi gerektiren yerel regresyon senaryoları, bu dosyalar bulunmadığında atlanır. Günlük ve Kelime Zinciri bağlantıları hash kullandığından yenilemeler aynı `/obcdle/` sayfasını açar.
