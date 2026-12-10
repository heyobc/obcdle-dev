# OBCDLE — Türkçe oyun sözlüğü kapsam genişletmesi

Stage 42.6B.2 · 10 Aralık 2026

## Havuzlar

| Havuz | Önceki | Yeni | Net fark |
|---|---:|---:|---:|
| Ana sözlük | 68.945 | 162.317 | +93.372 |
| Sekizle tahmin | 7.434 | 8.758 | +1.324 |
| Sekizle cevap | 1.397 | 1.580 | +183 |
| Harfleş 2–15 harf | 68.682 | 146.883 | +78.201 |

**94.757** inceleme kaydı A düzeyine geçti. Bunların **1.651** tanesi yeni Sekizle tahmini oldu. Önceki tahminlerden **327** biçim yeni araştırma tahmin havuzunda tutulmadı. Bunların 194’ü kısıtlı tür veya eş yazım, 66’sı yetersiz ek kanıt, 53’ü Türkçe karşılığı belirsiz yabancı dil eş yazımı, 14’ü açık yazım veya marka işareti taşıyordu. Önceki cevaplardan **80** biçim ayrıldı ve **263** cevap eklendi. Önceki 925 sık tahminin tamamı yeniden değerlendirildi. Bunlardan **1** biçim cevap eşiğini geçti. Yeni cevapların 260 tanesi haber ve altyazı desteğiyle, 3 tanesi Shiberu sıklık eşiğiyle seçildi.

| Taranan grup | A | B | C | D |
|---|---:|---:|---:|---:|
| Tüm benzersiz kayıtlar | 162.317 | 113.584 | 1.904.128 | 39.272 |
| Önceki 108.051 beş harfli inceleme kaydı | 1.715 | 1.957 | 101.648 | 2.731 |

## A düzeyi uzunluk dağılımı

| 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 4 | 136 | 1.030 | 3.025 | 8.913 | 11.338 | 14.590 | 17.436 | 16.176 | 16.685 | 15.294 | 13.249 | 11.606 | 9.456 | 7.949 |

| 16 | 17 | 18 | 19 | 20 | 21 | 22 | 23 | 24 | 25 | 26 | 27 | 28 |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 5.501 | 3.932 | 2.660 | 1.412 | 933 | 483 | 231 | 157 | 57 | 33 | 17 | 10 | 4 |

## Kurtarılan kayıtlarda kaynak katkısı

| Kaynak | Kaynakta görülen kurtarılmış biçim |
|---|---:|
| frequencywords | 2.554 |
| hunspell-lo | 14 |
| hunspell-tdd | 14 |
| kaikki | 87.333 |
| leipzig | 11.807 |
| morph | 7.555 |
| shiberu | 2.045 |
| ud-boun | 559 |
| wiki-wordlist | 19.257 |
| zemberek | 2 |

Aynı biçim birden fazla kaynakta görünebilir. Bu tablo kaynak üyeliğini ölçer. Tek kaynaklı katkılar Kaikki için 68.636, Morph için 3.382 ve BOUN için 26 biçim. Sıklık kaynaklarının tabloda yer alması tek başına dilsel kabul sağladıkları anlamına gelmez.

## Ayrı lisans adayları

| Kaynak | Tümü | 5 harfli | Sekizle klavyesiyle yazılabilir 5 harfli | 2–15 harfli |
|---|---:|---:|---:|---:|
| morph | 54.416 | 7.547 | 7.547 | 54.288 |
| ud-boun | 26.941 | 2.259 | 2.234 | 26.568 |

## İnsan inceleme örnekleri

| Dosya, depo köküne göre | Kayıt |
|---|---:|
| `data/processed/lexicon_42_6b2/research/sample_answers.csv` | 200 |
| `data/processed/lexicon_42_6b2/research/sample_borderline.csv` | 100 |
| `data/processed/lexicon_42_6b2/research/sample_guesses.csv` | 200 |
| `data/processed/lexicon_42_6b2/research/sample_rejected.csv` | 100 |

Sabit 4262 seed’iyle güven düzeyi, karar gerekçesi, sıklık ve sözlük ailesine göre tabakalı örnekleme uygulandı. Cevap ve tahmin örnekleri ilgili önceki listede bulunmayan sözcüklerden seçildi.

## Uygulanan kurallar

- **A** · Sözcük türü belirli, sözlükte desteklenen madde başı veya kullanımı kayda geçmiş doğal çekim adayı. Güvenilir tek kaynaklı madde başları için kabul yolu var.
- **B** · Sözlük veya morfoloji kanıtı var. Eş yazım, kaynak tutarsızlığı ya da kullanım kanıtı ayrıca incelenmeli.
- **C** · Yüzey biçimi veya dilsel dayanağı yetersiz kayıt. Sıklık ve kaynak sayısı tek başına kabul sağlamıyor.
- **D** · Ortak sözcük karşılığı bulunmayan kısıtlı tür veya açık yazım, marka ya da standart dışı biçim işareti.

Türkçe Wikisözlük’te anlam etiketleri, Morph ve Zemberek’te mevcut lemma ve sözcük türü, BOUN’da kayıtlı morfoloji ve gözlem sayısı, Leipzig’de yüzey sıklığı, Shiberu’da kullanım sıklığı birlikte değerlendirildi. Hunspell’in iki aynası tek kanıt ailesi sayıldı. Yeni ek kombinasyonları üretilmedi. Yabancı dilde aynı yazım bulunması, tek başına Türkçe kaydı geçersiz kılmadı. Şapkalı harfler genel sözlükte korundu ve mevcut Sekizle klavyesiyle uyumluluk ayrı değerlendirildi.

Cevaplarda uygun sözcük türü ve madde başı kanıtına ek olarak Shiberu’da milyonda en az 2 değeri kullanıldı. Alternatif yolda işaretsiz bir Türkçe sözlük madde başı, Leipzig’de en az 15 gözlem ve FrequencyWords altyazı listesinde kullanım birlikte arandı. Yalnızca çekimli görünen bir biçimde daha güçlü kullanım ve gözlem şartları uygulandı. Eski, yöresel, teknik ve benzeri anlam işaretleri cevaplarda ihtiyatlı biçimde ele alındı. Anlam etiketleri kaynaklar arasında eksik olabilir. Genel bilinirlik ve bulmaca uygunluğu için insan incelemesi açık kalıyor.

## Yerel çıktılar

`data/processed/lexicon_42_6b2/research/` dizininde sıkıştırılmış karar defteri ve ana sözlük, iki Sekizle listesi ve 2–15 harfli Harfleş listesi var. Karar defterinde kaynaklar, basit morfoloji, kullanım kanıtı, eski durum, yeni güven düzeyi, gerekçe ve yayın durumu tutuluyor. `metrics.json` uzunluk, katkı ve önceki havuzlardan ayrılan kayıtların gerekçelerini içeriyor. Önceki sürüm ve inceleme CSV’leri kendi dizininde kalır.

## Lisans ve kalan inceleme

Morph ve BOUN listeleri ayrı dizinlerde, kendi kaynak ve lisans belgeleriyle tutulur. Bu iki kapasite yalnız ilgili kaynakla belirlendi. Karma araştırma kararları bu listelerin girdisi yapılmadı. Morph köken teyidi ile BOUN atıf ve ShareAlike koşulları [önceki lisans denetiminde](TURKISH_LEXICON_AUDIT.md) kayıtlı. Yayın onayı ve insan onayı verilmedi.

```powershell
python scripts/expand_turkish_lexicon.py
python -m unittest discover -s tests -p 'test_expand_turkish_lexicon.py'
```
