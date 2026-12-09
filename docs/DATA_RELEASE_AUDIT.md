# OBCDLE veri altyapısı ve yayın hazırlığı denetimi

**9 Aralık 2026 · Phase 8 · Paket sürümü `0.8.5-alpha`**

v0.9.0 Alpha yayını beklemede. Yerel veriyle oyun ve Günlük takvim çalışıyor. Yayın paketinin yeniden dağıtım koşulları tamamlanmadı. Gerçek trusted graph'ta aynı ipuçlarıyla tamamlanan alternatif bir zincir bulunmadı. Aday grafikte editoryal incelemeye uygun beş Zor seviye çifti belirlendi.

## 1. Veri kaynakları ve lisanslar

| Kaynak ve yerel dosya | Kullanım ve türevler | Lisans kanıtı ve açık konular |
|---|---|---|
| Turkish WordNet KeNet · `data/raw/kenet.xml` | `build_dictionary.py` XML'deki `Lemma.writtenForm` alanından `words.json`, `words_5.json`, `phrases.json` ve `pair_candidates.json` üretir. Tanımlar, örnek cümleler ve Princeton WordNet bağlantıları bu adımın çıktısına alınmaz. | Yerel blob kimliği upstream ile eşleşti. Sabitlenmiş README, XML verisini **CC BY-SA 4.0**, kaynak kodunu **GPL-3.0** olarak tanımlıyor. Yerel XML başlığı `GPL-3` diyor. Dağıtım öncesi beyan farkını, kaynak sürümünü ve türevlerin yükümlülüklerini yayımlayıcıyla netleştir. CC BY-SA, atıf ve uyarlamalarda aynı lisans koşullarıyla ticari kullanıma izin verir. [Yayımlayıcı beyanı](https://github.com/StarlangSoftware/TurkishWordNet/blob/89fee78195cac782010655cf1d04bae800c83fa5/README.md#licensing) · [Kaynak XML](https://github.com/StarlangSoftware/TurkishWordNet/blob/89fee78195cac782010655cf1d04bae800c83fa5/kenet.xml) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Leipzig Corpora Collection Türkçe haber derlemi · `data/raw/turkish_corpus.tar.gz` | `score_relations.py` cümlelerden `relation_scores.*` üretir. `discover_phrases.py` aynı haber derlemini komşu kelime çiftleri için tarar. | Arşiv içi kimlik `tur_news_2024_1M`, üretim tarihi 13 Şubat 2025. Resmî indirme adresindeki boyut eşleşti. Arşivde lisans metni bulunmadı. Resmî API **CC BY 4.0**, üçüncü taraf bir kopya **CC BY-NC 4.0** bildiriyor. Bu beyanlar farklı kapsamları içerebilir. Tam arşiv ve türevlerin ticari kullanım ve yeniden dağıtımı için yayımlayıcı teyidi gerekiyor. [Arşiv](https://downloads.wortschatz-leipzig.de/corpora/tur_news_2024_1M.tar.gz) · [Resmî API](https://api.wortschatz-leipzig.de/ws/swagger-ui/index.html) · [Üçüncü taraf bildirimi](https://huggingface.co/datasets/Texttechnologylab/leipzig-corpora-collection/blob/main/LICENSE) |
| Tatoeba Türkçe cümleler · `data/raw/tatoeba_turkish.tsv.bz2` | `analyze_daily_language.py` günlük dil sayılarını haber skorlarıyla birleştirir. `discover_phrases.py` iki derlemi de kullanır. Oyun paketine seçilen bağlantılar girer. | Yerel SHA-256 resmî Türkçe dışa aktarımla eşleşti. Tatoeba metin dağıtımında **CC BY 2.0 FR** bildiriyor, bazı kayıtlar ayrıca CC0. Ticari kullanım ve yeniden dağıtım için ilgili atıf koşulları geçerli. Sayaç çıktıları cümle kimliği ve yazar eşlemesini taşımıyor. Türevin atıf yükümlülüğünü belgelemek gerekiyor. [Türkçe dışa aktarma](https://downloads.tatoeba.org/exports/per_language/tur/) · [Lisans ve dosya açıklamaları](https://tatoeba.org/tr/downloads) · [Kullanım koşulları](https://tatoeba.org/tr/terms_of_use) |
| FrequencyWords 2018 Türkçe · `data/raw/tr_50k.txt` | `filter_relations.py`, `discover_phrases.py` ve `build_expanded_graph.py` kelime sırasını aday seçiminde ve zorluk filtrelerinde kullanır. | Yerel SHA-256 upstream `content/2018/tr/tr_50k.txt` ile eşleşti. Yayımlayıcı **kod için MIT**, **içerik için CC BY-SA 4.0** bildiriyor. Veri için ticari kullanım, atıf ve uyarlamalarda aynı lisansla paylaşım koşullarını gerektirir. Kaynak künyesinde OpenSubtitles2018 kökenini kaydet. [Tam dosya](https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/tr/tr_50k.txt) · [Upstream beyanı](https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/README.md) |
| TDK Güncel Türkçe Sözlük · `tdk_validation_review.csv`, `tdk_validation_results.json` | `tdk_validation.py` manuel incelemeyi yönetir. `tdk_client.py` ayrı bir `/gts` prototipidir. Son graph inceleme çıktı dosyasındaki oyun kararlarını kullanır. 100 kaydın birinde `verified` ve `approved` birlikte bulunuyor. | TDK çevrimiçi sözlük veritabanlarını telif gerekçesiyle paylaşmadığını bildiriyor. İncelenen kaynaklarda API çıktısı için açık bir yayın lisansı bulunmadı. Dilsel inceleme kararını ve sözlük içeriğinin dağıtımını ayrı değerlendir. [TDK açıklaması](https://tdk.gov.tr/icerik/sikca-sorulan-sorular/turkce-sozlukun-veri-tabanini-talep-edildiginde-paylasiyor-musunuz/) |
| OBCDLE editoryal kararları ve oyuncu geri bildirimi · `data/raw/obcdle-feedback.json`, inceleme CSV’leri ve betik listeleri | Yerel dışa aktarımda 3 bulmaca ve 6 bağlantı oyu var. İlk adaptif betik bunları okur. `expand_adaptive_graph.py`, `generate_adaptive_v2.py` ve `build_playable_pool.py` kararları seçime ve puanlamaya uygular. | Dış kaynak URL’si veya bu dışa aktarım için lisans bildirimi bulunmadı. Katkı ve dağıtım koşullarını kayda geçir. Editoryal karar, kaynak verinin yeniden dağıtım hakkını kendi başına belgelemiyor. |

Yayın JSON’larında kayıt düzeyinde kaynak ve lisans bilgisi bulunmuyor. Veri paketine kaynak URL’si, sabit sürüm veya tarih, SHA-256, lisans kapsamı, atıf ve editoryal karar kaydı eşlik etmeli.

## 2. Üretim sırası ve temiz kurulum

1. **Sözlük ve ilk adaylar.** `build_dictionary.py` → `analyze_relations.py` → `filter_relations.py` → `generate_puzzles.py`. KeNet kelime ve ifade listelerinden aday graph, zorluk graph’ları ve ilk bulmaca adayları üretilir.
2. **İlk inceleme ve korpus puanı.** `review_relations.py` inceleme CSV’sini ve ara onaylı çıktıları üretir. `score_relations.py` bu kararları Leipzig frekanslarıyla birleştirir. `analyze_daily_language.py` Tatoeba skorlarını ekleyerek `combined_relation_scores.json` üretir.
3. **Genişletilmiş graph.** `build_quality_graph.py` → `discover_phrases.py` → `build_expanded_graph.py`. `expanded_relation_review.csv` değiştiğinde genişletilmiş graph yeniden hesaplanır. `generate_expanded_puzzles.py` bulmaca inceleme tablosunu hazırlar. `approve_initial_puzzles.py` seçili satırları işaretler. Sonraki üretim geçişi kararları `puzzles_expanded_reviewed.json` dosyasına taşır.
4. **Adaptif seçim ve playable havuz.** `expand_adaptive_graph.py` → `generate_adaptive_v2.py` → `build_playable_pool.py`. Son betik önceki havuzla editoryal olarak seçilen adaptif adayları birleştirir. Ret, beğenmeme, tekrar, uzunluk, bağlantı ve **tek çözüm** denetimlerini uygular. `generate_quality_puzzles.py` ve ilk adaptif üretim, yardımcı işlevler de sağlayan ayrı ara yollardır.
5. **TDK incelemesi ve son graph.** Playable havuzuyla `tdk_validation.py init` inceleme sırasını hazırlar. Manuel kararlar sonrası `export` doğrulama JSON’unu üretir. `build_answer_graph.py`, bu dosyayı `expanded_relation_scores.json` ve `puzzles_playable.json` ile birleştirir. Onaylı kayıtlar, playable zincir kenarları ve uygun manuel kararlar trusted olur. En az 80 puanlı `high_candidate` çiftleri candidate tarafına girer. Reddedilen çiftler elenir. Playable zincirde trusted kenar eksikse üretim hata verir.

Temiz Git clone beş ham dosyayı, manuel karar CSV’lerini, ara çıktıları ve iki yayın JSON’unu içermez. `data/raw/`, `data/processed/` ve `dist/` Git dışında. `npm run build` Python pipeline’ını çalıştırmaz.

Mevcut kaynakla iki veri importu devre dışı bırakılarak yapılan bellek içi Vite build başarılı oldu. Chrome’da ana sayfa açıldı. Kelime Zinciri ve Günlük ekranları **“Oynanabilir bulmaca bulunamadı”** durumunu gösterdi. Denetimin başlangıç commit’i `2016d6b` içinde eksik graph modül açılışında hata fırlatıyordu. Bu oturumun QA düzeltmesi veri eksikliğini anlaşılır bir boş duruma çeviriyor.

## 3. Yerel veri ve paket boyutları

| Ölçüm | Sonuç |
|---|---:|
| Trusted graph | 175 düğüm, 125 çıkış anahtarı, 153 yönlü kenar |
| Candidate graph | 1.119 düğüm, 603 çıkış anahtarı, 786 yönlü kenar |
| Birleşik graph | 1.214 benzersiz kelime, 939 kenar, ortak kenar yok |
| İşlenmiş sözlük | 47.255 benzersiz kelime, 32.529 ifade, 27.386 iki kelimeli aday |
| Bağlantı onayları | Puan tablosunda 98 `approved` çift, playable zincirlerde 100 farklı çift, son trusted graph’ta 153 çift. Kümeler örtüşür. |
| Playable bulmacalar | 47 onaylı · 22 Kolay, 14 Orta, 11 Zor |
| Günlük takvim | 14 bulmaca · yerel Orta havuzunun tamamı |

Düğüm sayıları, bağlantı başlangıçlarını ve hedeflerini kapsar.

| Dosya veya grup | Ham boyut | Gzip |
|---|---:|---:|
| `answer_graph.json` | 33.755 bayt | |
| `puzzles_playable.json` | 31.532 bayt | |
| `data/raw/` · 5 dosya | 277.442.272 bayt | |
| `data/processed/` · 56 dosya | 40.964.587 bayt | |
| Oyun JavaScript’i | 349.879 bayt | 99.559 bayt |
| CSS | 26.233 bayt | 5.354 bayt |
| `dist/` toplamı | 392.222 bayt | |
| Verisiz bellek içi build JavaScript’i | 280.408 bayt | |

## 4. Alternatif cevaplar

Trusted graph yoğunluğu yaklaşık %0,50. 175 düğümün 50’sinin çıkışı yok, 103’ünün tek çıkışı var. Birden fazla çıkışlı 22 düğümün yalnızca üçünde iki çıkış aynı harfle başlıyor.

| Zorluk | Trusted zincir | Aynı harfe uyan farklı dal | Tüm ipuçlarına uyan farklı dal | Tamamlanan alternatif, trusted / birleşik graph |
|---|---:|---:|---:|---:|
| Kolay | 98 | 4 | 0 | 0 / 0 |
| Orta | 69 | 4 | 0 | 0 / 0 |
| Zor | 45 | 2 | 2 | 0 / 0 |

Kolay ve Orta’da kelime uzunluğu, aynı harfle başlayan dalları eliyor. Zor’da kalan satırların ilk harfleri yolu sınırlandırıyor. Örneğin `baş → ağrısı` trusted olsa da sıradaki `y` ipucunu tamamlamıyor. `soğuk → savaş` dalı sıradaki `a` ipucuna ulaşmıyor. Candidate `altın → madalya` iki Zor zincirde ilk harfe uyuyor. `madalya` düğümünün çıkışı bulunmuyor. Ayrıca kalite üretimi ve son playable havuz tek çözüm şartı uyguluyor.

Birleşik graph baştan tarandığında aşağıdaki **beş Zor aday çift** bulundu. Her ortak zincir, birinci adayda `koşulları`, ikinci adayda `kuvvetleri` ile bitiyor. İlk dört ortak zincir son kelimeye kadar trusted. Bu çiftler yayımlanmış playable havuzda yer almıyor.

| Ortak zincir | Ortak ipuçları | Eksik trusted bağlantılar ve manuel inceleme |
|---|---|---|
| `dolma → kalem → ucu → açık → hava` | `k · u · a · h · k` | `hava koşulları` ve `hava kuvvetleri`. İki tamlamanın doğal kullanımını ve oyun kabulünü doğrula. |
| `kurşun → kalem → ucu → açık → hava` | `k · u · a · h · k` | Aynı iki son bağlantı. Bu altı kelimelik aday, beş kelimelik mevcut Günlük zincirin dışında tutulur. |
| `yerel → saat → başı → açık → hava` | `s · b · a · h · k` | Aynı iki son bağlantı. `yerel saat`, `saat başı` ve `başı açık` okumalarını kontrol et. |
| `özel → kalem → ucu → açık → hava` | `k · u · a · h · k` | Aynı iki son bağlantı. `özel kalem` anlam geçişinin oyun kuralına uygunluğunu kontrol et. |
| `yarım → saat → başı → açık → hava` | `s · b · a · h · k` | Aynı iki son bağlantıya ek olarak `yarım saat` de candidate. Başlangıcı ve devam okumalarını doğrula. |

Haber/Tatoeba frekansları `hava koşulları` için **222/4**, `hava kuvvetleri` için **264/5**, `yarım saat` için **140/84**. Beş örnek aynı son çatallanmayı kullanıyor. Bu nedenle regresyonda tek bir yeni alternatif örüntüsü sağlar. Denetimde adaylar trusted graph’a eklenmedi.

## 5. Dağıtım seçenekleri

| Seçenek | Haklar ve maliyet | Build ve kullanıcı deneyimi | Görünürlük ve güncelleme |
|---|---|---|---|
| A · Lisansı uygun işlenmiş veriyi Git’te tutmak | Dağıtım hakkı ve atıf kaydı gerekir. Statik hosting ve geliştirme yükü düşük. | Sabit paketle temiz clone oynanabilir build üretir. Ek servis gerekmez. | Cevaplar istemciye gider. Değişiklikler inceleme ve yeni dağıtımla yayımlanır. |
| B · Build sırasında veri üretmek | Ham verinin edinme, işleme ve çıktı dağıtma koşulları gerekir. 277 MB ham girdi ve manuel inceleme CI maliyetini artırır. | Sürümler, özetler ve kararlar sabitlenirse tekrarlanabilir. Canlı kaynak kesintisi build’i kırabilir. | Statik pakete gömülen cevaplar görünür. Otomasyon güncellemeyi hızlandırabilir. |
| C · Backend ve merkezi veritabanı | Kaynak hakları aynı şekilde gerekir. Servis, veritabanı, izleme ve yedekleme maliyeti eklenir. | Frontend build veriden ayrılır. Oynanabilirlik servisin erişilebilirliğine bağlı olur. | Sunucu doğrulamasıyla graph ve gelecek takvim gizli kalabilir. Veri frontend dağıtımı olmadan güncellenebilir. |
| D · Bağımsız editoryal veri seti | Haklar ve katkı koşulları kayıt düzeyinde belgelenebilir. Editoryal emek gerekir. | Küçük, sürümü sabit bir paket temiz build’i öngörülebilir kılar. A veya C ile dağıtılabilir. | Görünürlük dağıtım yöntemine bağlı. Editoryal politika ve veri sürümleri proje tarafından yönetilir. |

Kısa vadeli öneri **D + A**. Hakları açık küçük bir paketi sürüme sabitle. CI’da iki JSON’un varlığını ve özetlerini, üç zorluğu, 14 Günlük girdiyi ve gerçek bir alternatif çözümü kontrol et. Bu aşamada CI’ın görevi sabit paketi doğrulamak.

## 6. İstemci görünürlüğü ve backend kapsamı

Mevcut Vite JavaScript’inden trusted graph, candidate graph ve playable bulmaca nesneleri ayrıştırıldı. İki veri nesnesi yerel JSON içerikleriyle eşleşti. Paket 14 Günlük zinciri, başlangıç tarihini ve İstanbul tarihiyle seçim mantığını içeriyor. Gelecek zincirler hesaplanabiliyor. Aktif oyun kaydı da `currentSolution` değerini LocalStorage’da saklıyor.

Günlük cevap gizliliği ürün gereksinimi olursa ilk backend kapsamını Günlük modla sınırla. Takvim eşlemesini, çözümü ve doğrulama graph’ını sunucuda tut. İstemciye opak bulmaca ve oturum kimliği, açık kelime, izin verilen ipuçları ve spoiler içermeyen sonuç özeti gönder. Tahmin, can, ipucu ve tamamlanmayı sunucuda değerlendir. Klasik ve Sınırsız modlar açık veriyle kalabilir.

## 7. Yayın kapısı ve sonraki adımlar

1. Leipzig arşivinin ve türevlerinin kullanım kapsamını yayımlayıcıyla teyit et. KeNet’in XML ve README beyanlarını aynı kaynak sürümünde belgeleyip netleştir.
2. Hakları doğrulanmış veri paketine dosya özetleri, lisans ve atıf metinleri, kayıt kaynakları ve inceleme kararları ekle. Mevcut doğrulanmamış ham veya işlenmiş dosyaları Git’e alma.
3. Doğal alternatif çifti editoryal olarak kabul et. Mevcut tek çözüm filtresiyle uyumlu yayın politikası belirle ve gerçek trusted veriyle otomatik regresyon ekle.
4. Lisanslı paketi temiz kurulumda doğrula. Ardından sürüm ve yayın kararını yeniden değerlendir.

Son QA’da 16 test geçti, 1 test atlandı, başarısız test bulunmadı. Atlanan test, mevcut trusted grafikte tamamlanan gerçek alternatif bulunmaması nedeniyle sonuç üretemedi. Kabul ve arama sınırı mantığı izole test verisinde doğrulandı. Chrome ve Firefox emülasyonu kullanıldı. Gerçek cihaz, WebKit ve yerel işletim sistemi paylaşım menüsü doğrulaması açık.

## 8. Stage 38.2 veri manifesti

[Manifest](../data/manifest.json) incelenen ham girdileri, TDK ve editoryal kaynak referanslarını, ana işlenmiş ara çıktıları ve iki oyun JSON’unu kaydeder. Kaynak ilişkileri dosya düzeyindedir. Kenar bazında köken incelemesi açık kalır. Tatoeba ve FrequencyWords için kullanım lisansları belgelenmiştir. Türev dağıtımı, KeNet ve Leipzig lisans teyidi, TDK içeriğinin paylaşımı ve yerel geri bildirim izinleri açık konulardır.

Geliştirme kontrolü lisans durumlarını uyarı olarak bildirir. Public release kontrolü bu kayıtlar onaylanana, dosyalar mevcut ve hash değerleri eşleşene kadar başarısız olur. Takvimdeki zincirler mevcut onaylı Orta havuz ve trusted bağlantılarla karşılaştırılır. İstemci paketindeki çözüm görünürlüğü ve gerçek trusted alternatif kabulü ayrı yayın kararları olarak kalır. [Kurulum ve komutlar](../README.md#veri-manifesti-ve-doğrulama)
