# OBCDLE — Ortak Türkçe sözlük kapsamı

Stage 42.6B.3.1 · 11 Aralık 2026

| Araştırma havuzu | Önceki | Yeni |
|---|---:|---:|
| Ana sözlük | 162.317 | 166.898 |
| Sekizle tahmini | 8.758 | 9.297 |
| Sekizle cevabı | 1.580 | 1.580 |
| Harfleş 2–15 harf | 146.883 | 151.456 |

| Harf | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Kelime | 150 | 1.071 | 3.105 | 9.457 | 11.993 | 15.366 | 18.126 | 16.831 | 17.172 | 15.595 | 13.437 | 11.695 | 9.497 | 7.961 |

## Kurtarma ve belirsizlik

- **1.451** Morph madde başı, tür ve lemma kanıtıyla geri alındı. Yabancı dilde eş yazım, düşük sıklık ve tek kaynak kararı kendi başına belirlemedi.
- **106** Zemberek madde başı, derlem veya altyazı kullanımıyla desteklendi.
- **3.024** çekimli biçim için ayrı lemma ve doğal kullanım kanıtı bulundu. Bu yolda Türkçe sözlük anlamı veya bağımsız BOUN kaydı ve yeterli kullanım gözlemi arandı.
- Başlangıçtaki **108.051** beş harfli inceleme kaydının **495** tanesi bu adımda güçlü kanıt düzeyine geçti. Beş harfli tüm kayıtlardan klavyeyle uyumlu **539** yeni tahmin adayı çıktı.
- **109.003** B ve **1.904.128** C kaydı belirsiz kaldı. Önceki **39.272** D kararı korundu. Bunların **39.022** tanesi ortak sözcük karşılığı bulunmayan kısıtlı tür ve **250** tanesi sıradan Türkçe anlam desteği bulunmayan yazım, standart dışı biçim veya marka işareti. Bu aşamada yeni D kararı verilmedi.

Eski, yöresel ve teknik etiketler genel sözlükte tek başına engel oluşturmadı. Bu aşama 42.6B.2 karar defterini kullandı. Ham kaynak hazırlığı tekrarlanmadı. Beş harfli klavye politikası yalnız Sekizle’ye uygulanıyor. Sözlükte doğal kullanım ve anlamla ilgili belirsizlik sürdüğünde insan incelemesi gerekiyor.

## Cevaplar ve insan incelemesi

Excel’de işaretlenen **475** yabancı dil eş yazımı yeniden kontrol edildi. **472** biçimde doğrudan sıradan Türkçe anlam kaydı, diğer **3** biçimde Türkçe sözlük ve kullanım kanıtı var. Bu gerekçeler `answer_homograph_review.jsonl.gz` dosyasına yazıldı. Eş yazım tek başına olumsuz işaret sayılmadı. Cevap havuzu **1.580** adayla aynı kaldı. Yeni tahminlere cevap uygunluğu için ayrıca bilinirlik incelemesi gerekecek. Excel dosyasındaki insan kararları korundu.

## Ortak çıktı ve lisans

`data/processed/lexicon_42_6b3_1/` dizinindeki `master.jsonl.gz` ortak araştırma sözlüğüdür. Yeni kurtarmalarda önceki güven, gerekçe, lemma, tür, kaynak, çekim ve sıklık saklanır. `review_findings.jsonl.gz` B, D ve beş harfli C kayıtlarını gerekçeleriyle içerir. Diğer C kayıtları önceki karar defterinde durur.

Sekizle tahmin ve cevap dosyaları ayrı beş harfli listelerdir. İleride Sekizle rotası bu iki küçük listeyi yükleyebilir. Harfleş için 14 uzunluk dosyası üretildi. **131.492** madde başı, **26.688** çekimli biçim ve **14** diğer belgelenmiş biçim kategorisi var. Aynı yazım iki kategoride bulunabilir. Oyun kabul politikası daha sonra belirlenebilir.

Her kelimede Morph ve BOUN bağımsız kaynak adaylarıyla eşleşme işaretlendi. Bu iki kaynakta **54.416** ve **26.941** adaylık önceki ayrı havuzlar korundu. Köken teyidi, atıf ve ShareAlike yükümlülükleri açık. Karma havuz araştırma statüsünde ve yayın onayı **0**. Yeni kaynak indirilmedi. Yayın için kaynak bazlı Türkçe kayıt kanıtı, lisans belgeleri ve gereken atıflar bir arada doğrulanmalı. [Önceki lisans denetimi](TURKISH_LEXICON_AUDIT.md)

Tekrarlamak için `python scripts/build_shared_turkish_lexicon.py` çalıştırılabilir. Girdi, yereldeki 42.6B.2 karar defteri, bağımsız kaynak havuzları ve mevcut inceleme Excel dosyasıdır.
