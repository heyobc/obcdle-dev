# OBCDLE — Production Lexicon RC3

11 Aralık 2026 · Veri sürümü `2026-12-11-rc3`

| Havuz | RC1 | RC2 | RC3 |
|---|---:|---:|---:|
| Genel | 15.031 | 207.126 | 207.126 |
| Sekizle tahmin | 2.474 | 8.501 | 8.501 |
| Sekizle cevap | 335 | 511 | 959 |
| Harfleş, 2–15 harf | 15.005 | 191.144 | 191.144 |

## Cevap seçimi

RC2’de BOUN tek başına bir madde için en az beş birebir gözlem ve iki metin türü arıyordu. Wikisözlük yolunda en az üç birebir gözlem ve iki tür gerekiyordu. Bu yöntem, çekimleriyle sık karşılaşılan kökleri ve tek bir metin türünde birkaç kez görülen gündelik sözcükleri kaçırıyordu.

RC3 bütün 8.501 klavye uyumlu tahmini ayrı ayrı değerlendirdi. İşaretsiz Türkçe Wikisözlük madde başı ve BOUN’da karşılığı varsa, aynı türde tekrar veya kökün çekimli kullanımı da kanıt sayıldı. RC2’den **501** cevap korundu. Yeni **458** cevabın **250** tanesi en az iki birebir gözlem, **146** tanesi bir birebir ve toplam en az iki lemma gözlemi, **62** tanesi iki metin türünde toplam en az üç lemma gözlemiyle seçildi. Önceki **10** adayın işaretleri ayrıca incelemeye bırakıldı. Ek sıklık kaynağı kullanılmadı. Sonuç, 1.000 aday hedefine yakın kaldı. BOUN kullanımı, genel bilinirlik ve oyun uygunluğu için bir ön elemedir.

Cevaba alınmayanlar içinde **4.067** biçimin kullanım kanıtı yetersiz, **2.528** biçimin işaretsiz Türkçe madde başı kanıtı eksik, **947** biçimde inceleme sinyali var. Kanaat gerektiren sözcükler, eşikleri doldurmak için cevap listesine eklenmedi.

## Tahmin ve Harfleş

RC2’nin 8.670 beş harfli biçiminden **169** tanesi şapkalı yazımı nedeniyle mevcut Sekizle klavyesinde yazılamıyor. Bunlar Harfleş dâhil genel listelerde korundu. Teknik, yöresel veya doğal çekimli biçimler ve yabancı kökenli Türkçe sözcükler için genel tahmin engeli eklenmedi. **1.195** tahminde inceleme işareti var. Etiketler örtüşüyor. Bir açık yazım sinyali, 11 kısaltma etiketi ve iki kaynaktan özel ad veya kısaltmayla eş yazım sinyalleri görüldü. Bağımsız ortak sözcük veya çekim kaydı da bulunan yazımlar, işaretleriyle birlikte tahmin listesinde kaldı. Bu tarama, bütün yapay çekimleri kendiliğinden tespit edemez.

191.144 Harfleş kelimesi ve 14 uzunluk dosyası kaynaklar içinde aynen korundu. Her kaynak için kelime, uzunluk, madde başı veya çekim rolleri ve sözcük türü içeren ayrı JSONL metadata dosyaları eklendi. Metadata kapsamı ve liste üyeliği tüm satırlarda doğrulandı.

## Yerel dosyalar ve yayın koşulları

- `data/processed/lexicon_production_rc3/` kökündeki beş harfli oyun dosyaları RC3 için yetkili çıktılardır. Alt dizinler doğrulanmış RC2 kaynak paketlerini kendi listeleri ve bildirimleriyle taşır.
- `local_review/answers.csv` 959 alfabetik cevap ve `local_review/guesses_sample_300.csv` 300 sabit örnek içeriyor. Örneklem tür, biçim, kullanım etiketi ve risk durumuna göre tabakalıdır. `guess_risks.csv` işaretli biçimleri, `all_guesses_assessment.csv` 8.501 satırın tamamını içerir. İnsan kararı sütunları boştur.
- Uygulamada erişilebilir lisans ekranı için metin taslağı paket kökündeki `ATTRIBUTION.md` dosyasında. Kaynaklara, katkı kayıtlarına, kelime bazlı sayfalara ve lisans metnine bağlantılar içeriyor. Taslak oyuna bağlanmadı. İngilizce Wikisözlük, Hunspell, Morph ve Zemberek pakete alınmadı. [RC2 kaynak ve izin kararları](TURKISH_LEXICON_PRODUCTION_RC2.md)
- Yayın öncesinde cevapların insan incelemesi, görünür kaynak ve atıf bildirimi ile izin kararı açık. Yayın onayı **0**. `python scripts/prepare_turkish_lexicon_rc3.py` yerel paketi yeniden üretir.

## Tarayıcı ölçümü

Chrome 159, Windows, yerel HTTP, gzip ve `Cache-Control: no-store`. İlk tur ısınma için ayrıldı. Sonraki 10 turda iki dosya paralel yüklendi. Medyan ağ ve metin okuma **2,0 ms**, `Set` oluşturma ve cevap üyeliği kontrolü **1,2 ms**, uçtan uca **3,4 ms**. Medyanlar bağımsız hesaplandı. Tahmin dosyası **64.329 bayt** ham ve **24.095 bayt** gzip, cevap dosyası **7.261 bayt** ham ve **3.175 bayt** gzip. Bu ölçüm yerel bağlantıya ait. Ayrıntılar `local_browser_benchmark.json` dosyasında.

## Doğrulama

Her iki kaynak paketi ve RC3 çıktılarında toplam **50 SHA-256** kaydı doğrulandı. **959 cevabın tamamı** tahmin havuzunda ve Harfleş uzunluk dosyalarının birleşimi **191.144**. Regresyon ve sözlük testlerinde 75 test geçti, 1 mevcut test atlandı. Build, lint ve diff kontrolleri geçti. Atlanan Kelime Zinciri testi, mevcut grafikte ipucu uyumlu alternatif çözüm bulunmadığı için koşullu olarak atlanıyor.
