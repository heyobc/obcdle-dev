# OBCDLE — Türkçe oyun sözlüğü kalite ve lisans denetimi

Stage 42.6B.1 · 10 Aralık 2026

## 1. Kaynaklar ve yayın uygunluğu

Benzersiz sütunu kaynak içindeki temiz benzersiz biçimleri, yalnız bu kaynak sütunu diğer dokuz kaynakta bulunmayan biçimleri gösterir. Beş harfli sütunu dilsel onaydan önceki sayıdır.

| Kaynak ve veri kökeni | Veri lisansı | Yeniden dağıtım, ticari kullanım ve atıf | Lisans uyumluluğu ve yayın durumu | Benzersiz | Yalnız bu kaynak | 5 harf |
|---|---|---|---|---:|---:|---:|
| [Hunspell TDD](https://github.com/tdd-ai/hunspell-tr) · Türkçe `.dic` ve `.aff` paketi | MPL-2.0, paket beyanı | Ticari kullanım mümkün. Kapsanan dosyaların kaynak erişimi ve lisans bildirimleri korunur. | MPL yükümlülükleri ve alt kaynak kapsamı incelenmeli. LibreOffice kopyasıyla aynı kanıt. | 75.909 | 0 | 10.663 |
| [Hunspell LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/tr_TR) · aynı Türkçe paket | MPL-2.0, paket beyanı | Ticari kullanım mümkün. Kapsanan dosyaların kaynak erişimi ve lisans bildirimleri korunur. | Aynı dosyalar birleşimde ikinci bir lisans güvencesi sağlamaz. Türev paket beklemede. | 75.909 | 0 | 10.663 |
| [Zemberek](https://github.com/ahmetaa/zemberek-nlp/tree/master/morphology) · master ve non-tdk sözlükleri | Yazılım Apache-2.0, sözlük hak zinciri belirsiz | Sözlük satırları için ticari yeniden dağıtım izni ve atıf kapsamı teyit edilmedi. | Araştırma. Yazılım lisansından veri izni çıkarılmadı. | 30.447 | 1.374 | 5.077 |
| [Kaikki](https://kaikki.org/trwiktionary/rawdata.html) · Türkçe Wikisözlük çıkartımı | Wikimedia metninde genel olarak CC BY-SA 4.0 | Ticari kullanım koşullu. Sayfa/yazar atfı, lisans bağlantısı, değişiklik bildirimi ve uyarlamalarda ShareAlike. İçe aktarımlar ek koşul taşıyabilir. | Madde kökeni ve atıf iş akışı gerekli. Ayrı bir CC paketi adayı. [Wikimedia koşulları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content) | 278.234 | 157.268 | 10.478 |
| [Turkish Morph Lexicon](https://github.com/turkish-nlp-suite/turkish-morph-lexicon) · kök, zarf analizi ve özel ad dosyaları | MIT, yayımlayıcının veri beyanı | Ticari yeniden dağıtım mümkün. Telif bildirimi ve lisans metni korunur. | Köken teyidiyle ayrı MIT adayı. Başka verinin kullanım koşullarını değiştirmez. | 60.995 | 4.985 | 8.893 |
| [UD Turkish BOUN](https://github.com/UniversalDependencies/UD_Turkish-BOUN) · Türkçe Ulusal Derlem’den seçilmiş, morfolojik etiketli metin | CC BY-SA 4.0 | Ticari kullanım mümkün. Derlem atfı, lisans ve değişiklik bildirimleri, uyarlamalarda ShareAlike. | Ayrı CC adayı. Birleşik ürün için lisans düzeni ayrıca değerlendirilmeli. | 31.342 | 1.491 | 2.979 |
| [Shiberu](https://shiberu.app/data/frequency/tr-frequency-2026-README.txt) · birden fazla derlemden lemma sıklığı | CC BY-SA 4.0, dağıtıcı beyanı | Ticari kullanım koşullu. Shiberu ve belgelenen alt kaynak atıfları, değişiklik bilgisi, uyarlamalarda ShareAlike. | Sıklık katmanı. Sözcük doğrulaması sağlamaz. | 67.503 | 5.907 | 11.402 |
| [FrequencyWords](https://github.com/hermitdave/FrequencyWords) · 2018 OpenSubtitles yüzey sıklığı | İçerik CC BY-SA 4.0, yazılım MIT | Ticari kullanım koşullu. Kaynak ve lisans atfı, değişiklik bilgisi, uyarlamalarda ShareAlike. | Eski türev dağıtım kaydı açık. Yerel sıklık katmanı. | 48.722 | 1.429 | 4.780 |
| [Leipzig](https://wortschatz.uni-leipzig.de/) · `tur_news_2024_1M` haber derlemi | Kullanılan arşiv için teyit edilmedi | API beyanı bu arşivin ticari ve yeniden dağıtım koşullarını belgelemiyor. Atıf kapsamı açık. | Yerel araştırma. | 337.902 | 79.880 | 16.812 |
| [Turkish Wordlist](https://github.com/csariyildiz/turkish-wordlist) · Türkçe Vikipedi token listesi | Depoda MIT bildirimi. Alttaki metnin koşulları ayrı. | MIT bildirimi Vikipedi kökeni ve atıf yükümlülüklerini tek başına çözmüyor. | Köken ve dilsel kalite açık. Yerel araştırma. | 1.910.817 | 1.588.052 | 107.232 |

Diğer sekiz kaynağın seçime etkisi olmadan, MIT beyanlı Morph dosyalarından **54.416** kayıt (**7.547** beş harfli), CC BY-SA BOUN’dan **26.941** kayıt (**2.259** beş harfli) yeniden ölçüldü. Kesişim **5.434** (**1.345** beş harfli). Birleşim hesabı **75.923** (**8.461** beş harfli), ancak ayrı lisanslı kaynakların kapasite ölçümü olarak kullanıldı. Bunlar mevcut tek kaynaklı yerel adayların sayısıdır. Yayın onayı **0**. Karma araştırma çıktılarından kelime seçip sonradan aynı yazımı lisanslı bir kaynakta bulmak, o seçimin kaynak geçmişini değiştirmez. Sabit sürümler, dosya özetleri ve arşiv ayrıntıları [kaynak kaydında](../data/lexicon_sources.json) ve [Stage 42.6A kaynak raporunda](TURKISH_LEXICON_SOURCES.md).

## 2. Sekizle havuzlarının kalitesi

| İnceleme ölçütü | Tahmin | Cevap |
|---|---:|---:|
| Toplam | 7.434 | 1.397 |
| Shiberu eşiğine ulaşan, milyonda en az 2 | 2.322 | 1.397 |
| Shiberu sıklığı pozitif ve milyonda 2’nin altında | 1.852 | 0 |
| Shiberu’da ölçümü olmayan | 3.260 | 0 |
| Madde başı olarak da kaydedilmiş | 6.578 | 1.397 |
| Çekimli biçim olarak da kaydedilmiş | 1.926 | 326 |
| Fiil etiketi bulunan | 1.262 | 114 |
| Özel ad etiketi de bulunan | 1.571 | 0 |
| Türkçe Wikisözlük anlamlarından en az birinde yazım, hata veya standart dışı etiketi bulunan | 16 | 0 |
| Kaikki’de yabancı dilde yazımı bulunan, Türkçe Kaikki maddesi bulunmayan | 101 | 6 |
| En az bir eski veya yöresel Türkçe anlam etiketi bulunan | 555 | 42 |
| Şapkalı harf içeren | 0 | 0 |

Satırlar örtüşür. Özel ad etiketi aynı yazımdaki ortak sözcüğü geçersiz kılmaz. Yabancı dil sinyali başka bir Türkçe sözlükteki kaydı çürütmez. Şapkalı 91 beş harfli ana sözlük kaydı mevcut klavye kuralıyla Sekizle havuzlarının dışında kaldı. Az rastlanan gerçek sözcükler için en yakın ölçüm, çoklu kanıtlı 1.852 düşük sıklıklı tahmindir. Hiçbir insan kararı bu sayıdan çıkarılamaz. Açık `rare` etiketi iki oyun havuzunda da çıkmadı. Sıklık kaynağında görünmeyen 3.260 tahmin ayrıca korunuyor.

Cevap eşiği sıklığı, sözlük varlığını ve sözcük türünü birlikte kullanıyor. Buna rağmen 1.397 cevabın 326’sında çekim etiketi, 42’sinde eski veya yöresel anlam sinyali var. Bunlar sözlükteki anlamların birleşmesinden doğabilir. Birincil anlamı ayrıca incelemeden cevap doğallığı için güvenilir bir yüzde verilemez.

## 3. İnceleme havuzundaki potansiyel

| Dışarıda kalma durumu | Tümü | 5 harf | 2–15 harf |
|---|---:|---:|---:|
| Sözlük kanıtı kaydedilmeyen yüzey biçimi | 1.903.191 | 101.616 | 1.759.552 |
| Ek kanıt gereken sözlük kaydı | 208.024 | 3.708 | 178.807 |
| Kısıtlı tür veya etiket, güçlü ortak sözcük kanıtı yok | 39.141 | 2.727 | 38.339 |
| Toplam | 2.150.356 | 108.051 | 1.976.698 |

| Kanıt veya şüphe | Tümü | 5 harf |
|---|---:|---:|
| Yalnızca bir kaynakta bulunan | 1.840.386 | 89.691 |
| Morph/Zemberek güçlü kaydı veya BOUN’da kısıtlı türler dışındaki gözlem bulunan | 28.162 | 2.060 |
| Sıklık kaynaklarında veya BOUN’da görülmüş | 326.935 | 15.218 |
| BOUN’da kısıtlı türler dışındaki en az iki gözlem | 188 | 14 |
| Sözlük madde başı | 101.533 | 2.828 |
| Açık yazım hatası veya standart dışı biçim sinyali | 184 | 17 |
| Kaikki’de yalnız yabancı dil yazım eşleşmesi | 123.465 | 22.665 |

Tek kaynakta görünme ile elenme nedeni aynı değişken değil. Ek kanıt grubunda **152.100** tek kaynaklı kayıt var. Frekans listesindeki bir kaydın cümle bağlamı doğrulanmadı. **28.162** morfoloji kanıtı, sözcüklerin bağımsız bir çözümleyici veya insan tarafından tek tek geçerli bulunduğunu göstermiyor. Doğal olmayan çekimler için ayrı güvenilir etiket yok. **107.601** kayıtta çekim etiketi var ve yalnız bu etikete bakarak bunları hata saymak güvenilir bir ölçüm vermez.

En verimli tahmin incelemesi, klavyede yazılabilen **2.649** beş harfli madde başı. Bu grup `needs_evidence` içinde. Özellikle tek kaynaklı gerçek madde başları ile çekimli fiiller ve yöresel ortak sözcükler daha fazla incelemeyi hak ediyor. Mevcut sınır geniş yüzey listesini süzmek için işe yarıyor. Tek kaynaklı köklere ayrı kanıt yolu bırakılmadığında kapsam daralıyor. Sıklık tek başına genel kabul ölçütü yapılmamalı.

## 4. İnsan inceleme dosyaları

Yerel CSV dosyalarının depo köküne göre yolları aşağıdadır.

```text
data\processed\lexicon_42_6a\research\sample_answers.csv
data\processed\lexicon_42_6a\research\sample_guesses.csv
data\processed\lexicon_42_6a\research\sample_review.csv
```

- **200 cevap örneği.** 50 çekim etiketi ve 7 eski veya yöresel anlam sinyali. Sayı ve fiil anlamları ayrılmalı, sıklık doğru Türkçe anlamla eşleştirilmeli.
- **200 tahmin örneği.** 50 özel ad etiketi, 52 çekim etiketi, 17 eski veya yöresel anlam sinyali ve 4 yabancı dil eşleşmesi. Ortak sözcük ile özel ad aynı yazımı paylaşabiliyor.
- **100 belirsiz örnek.** 34 özel ad etiketi, 9 yabancı dil eşleşmesi, 8 çekim etiketi ve 2 şapkalı yazım. Birden fazla kullanım kaynağında görülen biçimler ile uzun, tek kaynaklı derlem kayıtları ayrı değerlendirilir.

CSV’ler tabakalı örneklerdir. Yüzdeler bütün havuza genellenmedi. İnsan onayı kaydedilmedi.

## 5. Sonuç ve kullanım sırası

1. **Tahmin.** Önce 2.649 madde başını kaynak haklarını ayrı izleyerek dilsel incelemeye al. Doğal ve doğrulanabilir nadir sözcükleri koru. Özel adla eş yazımlı biçimler için ortak sözcük anlamı aranmalı.
2. **Cevap.** 7.434 tahmin içinde mevcut cevaplar dışında sıklık eşiğine ulaşan **925** biçim var. Mevcut filtrelerden neden geçmediklerini anlam bazında incelemek, gündelik cevap kapsamını artırabilir. Bu sayı potansiyel inceleme kapsamıdır.
3. **Harfleş.** 68.682 mevcut 2–15 harfli aday içinde ortak sözcük madde başlarına öncelik ver. Türetmeleri, çoğulu, hâl ve iyelik eklerini, fiil çekimlerini ve şapkalı yazımları ayrı oyun kurallarıyla değerlendir. Tek kaynaklı lisans adaylarının 2–15 harfli kapasitesi Morph için **54.288**, BOUN için **26.568**.
4. **Yayın.** İlk bağımsız incelemeyi Morph ve BOUN üzerinde ayrı yürüt. Hunspell’de alt kaynak kapsamını, Wikisözlük’te madde atıflarını tamamla. Shiberu ve FrequencyWords sıklık kanıtı olarak değerlendirildi. Hiçbir kelimenin yayın durumu değişmedi.

Ölçüm, 42.6A koduyla sabitlenmiş girdileri salt okunur taradı. Eski/yöresel, yazım ve yabancı dil sinyalleri için Kaikki’nin kayıtlı anlam ve dil alanlarını kullandı. Sekizle kümelerini ve CSV’leri diskten okudu. Önceki veri dosyaları yeniden üretilmedi. Geçmiş ölçümler ve eşik açıklamaları [kalite raporunda](TURKISH_LEXICON_QUALITY.md).
