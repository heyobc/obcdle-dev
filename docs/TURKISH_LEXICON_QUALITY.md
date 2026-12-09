# OBCDLE Türkçe kelime veri tabanı kalite ölçümü

Stage 42.6A · 10 Aralık 2026

| Ölçüm | Kayıt |
|---|---:|
| Biçim temizliğinden sonra kaynakların benzersiz birleşimi | 2.219.301 |
| Birden fazla kanıtla desteklenen ana sözlük adayı | 68.945 |
| Sözlük kaydı olan ancak ek kanıt isteyen | 208.024 |
| Yalnızca derlem veya sıklık listesinde görülen | 1.903.191 |
| Özel ad, kısaltma veya benzeri tür nedeniyle ayrılan | 39.141 |
| İnceleme havuzu toplamı | 2.150.356 |
| Ana sözlükte beş harfli | 7.525 |
| Mevcut klavyeyle yazılabilen Sekizle tahmin adayı | 7.434 |
| Sekizle cevap adayı | 1.397 |
| Harfleş için 2–15 harfli uzunluk adayı | 68.682 |
| Yayın onaylı | 0 |

| Kaynak | Ham | Temiz benzersiz | Yalnız bu kaynakta |
|---|---:|---:|---:|
| FrequencyWords | 50.000 | 48.722 | 1.429 |
| Hunspell LibreOffice | 75.909 | 75.909 | 0 |
| Hunspell TDD | 75.909 | 75.909 | 0 |
| Kaikki Türkçe maddeleri | 323.798 | 278.234 | 157.268 |
| Leipzig | 565.608 | 337.902 | 79.880 |
| Turkish Morph Lexicon | 67.886 | 60.995 | 4.985 |
| Shiberu | 80.000 | 67.503 | 5.907 |
| UD Turkish BOUN | 125.212 | 31.342 | 1.491 |
| Wikipedia kelime listesi | 2.510.327 | 1.910.817 | 1.588.052 |
| Zemberek | 32.848 | 30.447 | 1.374 |

Hunspell dağıtımlarının 75.909 girdisi ortak. Bunlar tek kanıt ailesi sayıldı. Kaikki–Leipzig kesişimi 63.627, Kaikki–Morph kesişimi 43.667 ve Morph–Zemberek kesişimi 21.672 biçim. Bir kesişim, kaynakların köken bakımından bağımsız olduğunu kendi başına kanıtlamaz. Tüm ikili kesişimler ve kaynak bazında elenme nedenleri yerel `metrics.json` dosyasında.

## Uzunluk ve biçim

| Harf | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Adet | 157 | 1.038 | 2.744 | 7.525 | 9.079 | 11.146 | 11.820 | 9.018 | 6.796 | 4.632 | 2.453 | 1.284 | 670 | 320 |

Ana sözlükte 1 harfli 8, 16–21 harfli 255 kayıt var. En sık tür etiketleri isim (50.202), fiil (13.050), sıfat (11.364) ve zarf (2.277). Biçim etiketleri madde başı (51.987), çekimli (23.499), hâl ekli (5.749), yüzey biçimi (4.202), iyelikli (3.641), çoğul (2.528), türemiş (1.768) ve türemiş veya birleşik (434). Bir kayıt birden fazla etikete sahip olabilir. Çekimli fiiller üst çekim sınıfında ve kaynak POS/lemma bilgileriyle izlenir. Kaynakta yapılmayan ayrıntılı çözümleme tahmin edilmez.

Normalizasyon NFC ve Türkçeye özgü harf dönüşümünü kullanır. `â`, `î` ve `û` olduğu gibi saklanır. Mevcut Sekizle klavyesinde yazılamayan 91 beş harfli kayıt tahmin listesine girmez. Sayılar, noktalama, görünmez karakter, çok sözcüklü diziler ve alfabe dışı karakterler nedenleriyle sayılır. Kaikki’de Türkçe dışı 1.183.099 satır dil alanından elendi. Hunspell `.aff` dosyasındaki ek kurallarından yeni biçim üretilmedi. Zemberek canlı analiz aracı olarak çalıştırılmadı. BOUN çekim özellikleri ve sözlüklerde kaydedilmiş biçimler doğrudan gözlem sağlar.

## İnsan incelemesi

Yerel `research/` dizinindeki CSV'ler sabit 426 seed'iyle seçildi. `sample_answers.csv` ve `sample_guesses.csv` 200'er kayıt, `sample_review.csv` 100 kayıt içerir. Durum, uzunluk ve sıklık bölümleri kullanıldı. İnceleme CSV'sindeki 20 örnek yalnız derlem veya sıklık verisinden geldi. Örneklem hata oranı tahmini için tasarlanmadı.

- `jian` üç kullanım kaynağında geçti ancak sözlük kanıtı bulunmadı. `methermicoccaceae` yalnız Wikipedia listesinde yer aldı. İkisi de aday oyun listelerinin dışında.
- `biner` cevap örneğinde hem sayı hem fiil ve hem madde başı hem çekimli biçim olarak işaretli. Cevap uygunluğu için baskın anlam ve biçim ayrı incelenmeli.
- `frank` cevap örneğinde isim olarak geçiyor. Birleşik sıklık puanı para birimi kullanımı ile başka anlamları ayıramıyor.
- `halim` tahmin örneğinde sıfat ve özel ad etiketini birlikte taşıyor. Geçerli ortak sözcük anlamı bulunan eş yazımlı kayıtlar tür bazında incelenmeli. `bayii` örneğinde sözlük yazımı ile çekimli biçim ayrımı denetlenmeli.

Çoklu kanıtın amacı editoryal incelemeyi daraltmak. Marka, OCR kalıntısı, nadir biçim ve yazım varyantını her durumda otomatik ayırmak mümkün olmadı. Sayısal hedefler bu yüzden doğrulama eşiklerini düşürmek için kullanılmadı.

## Dosyalar ve entegrasyon

`data/processed/lexicon_42_6a/research/` altında ana sözlük ve yapılandırılmış inceleme kayıtları JSONL, derlemden gelen doğrulanmamış biçimler sıkıştırılmış TSV, beş harfli listeler ayrı UTF-8 metin dosyalarıdır. Birleşimdeki 2.219.301 biçimin tümü yayın dışında. `license_candidates/` altında MIT belgeli Morph kaynağından 54.416 ve CC BY-SA koşullu BOUN kaynağından 26.941 kayıt kendi lisans notuyla ayrı durur. Bu iki sayının çakışmaları vardır. Yayın durumu ve kaynak kısıtları [kaynak raporunda](TURKISH_LEXICON_SOURCES.md) açıklanır.

Sekizle entegrasyonunda yalnızca sürümlenmiş beş harfli tahmin ve cevap listelerini oyun rotasında yükle. Tahmin üyeliği için mevcut `Set` yaklaşımı yeterli. Her cevap tahmin listesinde de bulunmalı. Geçmiş Günlük hedefleri için hedef dizisini veya sürümle birlikte arşivlenmiş sıralı havuzu sakla. Eski kayıtları hedef dizileriyle açmaya devam et. İleride anlam sorgusu eklenirse Kaikki'nin `senses` alanı ve ana sözlükte saklanan Wikisözlük başlıklarıyla kaynağa, alınan döküm sürümüne ve sayfa atfına dönülebilir. Genel sözlüğü veya anlamları oyun açılış paketine koyma.

```powershell
python scripts/fetch_turkish_lexicon.py
python scripts/fetch_turkish_lexicon.py --verify
python scripts/build_turkish_lexicon.py
python -m unittest discover -s tests -p 'test_turkish_lexicon.py'
```

İşleme, mevcut yerel Leipzig ve FrequencyWords girdilerinin katalogdaki SHA-256 değerleriyle eşleşmesini ister. Çıktılar Git dışında kalır.
