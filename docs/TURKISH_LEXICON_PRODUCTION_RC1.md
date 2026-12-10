# OBCDLE — Production Turkish Lexicon RC1

11 Aralık 2026 · Veri sürümü `2026-12-11-rc1`

## Kaynak kararları

| Durum | Kaynak ve köken | Lisans, yükümlülük ve karar |
|---|---|---|
| Dağıtım koşulları belirli, RC1’e seçildi | UD Turkish BOUN · Türkçe Ulusal Derlem’den BOUN tarafından etiketlenmiş örnekler | Sabit veri sürümünde CC BY-SA 4.0 beyanı var. Ticari kullanım koşullu. Veri atfı, lisans bağlantısı, değişiklik bildirimi ve aynı lisans korunur. Seçim yalnız sabit CoNLL-U girdilerinden yapıldı. [Sabit kaynak ve atıf bilgisi](https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823) · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| Ek doğrulama | Morph · kökler ve morfoloji analizleri | Yayımlayıcı veri için MIT bildiriyor. Bildirim ve telif metni korunmalı. Kök listelerinin dayandığı veri kökeni açıklığa kavuşturulmadan mevcut aday havuzu RC1’e alınmadı. [Morph kaynağı](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/tree/680cbe5b56ba98c875408d8af4214c056b567297) |
| Ek doğrulama | TDD Hunspell ve LibreOffice Türkçe · aynı sözlük ve ek dosyaları | MPL-2.0 beyanı ve kaynak/bildirim koşulları mevcut. TDD, derlem ve sözlüklerden sözcük listeleri aldığını belirtir. Alt girdilerin kaynak zinciri açık. İki kopya aynı veri olarak ele alındı. [TDD](https://github.com/tdd-ai/hunspell-tr) · [LibreOffice](https://github.com/LibreOffice/dictionaries/tree/master/tr_TR) · [MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/) |
| Ek doğrulama | Zemberek · master ve non-tdk sözlük dosyaları | Yazılım Apache-2.0. Sözlük sıralarının kökeni ve veri yeniden dağıtım kapsamı yeterince belgelenmedi. [Zemberek](https://github.com/ahmetaa/zemberek-nlp/tree/master/morphology) |
| Ek doğrulama | Kaikki · Türkçe Wikisözlük çıkartımı | Wikimedia katkıları genel olarak CC BY-SA 4.0. Madde ve yazar atıfları, değişiklik bildirimi, ShareAlike ve içe aktarılan malzemeye özgü ek yükümlülükler var. Bu paket için madde bazlı atıf ve kaynak ayrımı tamamlanmadı. [Kaikki](https://kaikki.org/trwiktionary/rawdata.html) · [Wikimedia koşulları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content) |
| Ek doğrulama | Shiberu ve FrequencyWords · karma derlem lemma sıklığı ve OpenSubtitles yüzey sıklığı | Veri için CC BY-SA 4.0 beyanları var. Alt kaynak atıfları ve türev kapsamı tamamlanmalı. Bir sıklık sırası Türkçe sözcük uygunluğunu tek başına göstermiyor. Seçim ve skorları RC1 dışında. [Shiberu](https://shiberu.app/data/frequency/tr-frequency-2026-README.txt) · [FrequencyWords](https://github.com/hermitdave/FrequencyWords) |
| Ek doğrulama | Leipzig · `tur_news_2024_1M` haber arşivi | Çevrimiçi hizmetin lisansı yereldeki arşivin türev iznini belgelemiyor. Yeniden dağıtım ve ticari kullanım için arşive özgü kanıt gerekli. [Leipzig](https://wortschatz.uni-leipzig.de/) |
| Ek doğrulama | Turkish Wordlist · Türkçe Vikipedi’den sayılmış token’lar | Depoda MIT bildirimi var. Vikipedi kökeni için atıf ve çıktı kapsamı ayrıca belgelenmeli. [Kelime listesi](https://github.com/csariyildiz/turkish-wordlist) |
| Ek doğrulama | KeNet, Tatoeba, TRmorph ve wordfreq · tarihsel veya değerlendirilmiş kaynaklar | KeNet belgesindeki GPL ve veri beyanındaki CC BY-SA farkı açık. Tatoeba cümle atıfları yerel türevde eşlenmemiş. TRmorph sabit veri girişi hazırlanmadı. wordfreq sıklık verisi için CC BY-SA ve kaynak bildirimleri gerekli, bu çalışmada indirilmedi. [Veri denetimi](DATA_RELEASE_AUDIT.md) · [TRmorph](https://github.com/coltekin/TRmorph) · [wordfreq](https://github.com/rspeer/wordfreq#license) |
| Bu yayın kapsamına uygun değil | UD Turkish IMST ve TDK içerikleri | IMST’nin CC BY-NC-SA beyanı ticari kullanım hedefini karşılamıyor. TDK toplu veri dağıtımı için izin belgelenmedi. [IMST](https://universaldependencies.org/treebanks/tr_imst/) · [TDK veri tabanı açıklaması](https://tdk.gov.tr/icerik/sikca-sorulan-sorular/turkce-sozlukun-veri-tabanini-talep-edildiginde-paylasiyor-musunuz/) |

## Kapasite

| Havuz | Araştırma | RC1 | Ortak | Araştırmada olup doğrulanan kaynakta bulunmayan | Doğrulanan kaynakta bulunan, kalite veya havuz kuralıyla dışarıda kalan |
|---|---:|---:|---:|---:|---:|
| Genel | 166.898 | 15.031 | 13.989 | 145.410 | 7.499 |
| Sekizle tahmin | 9.297 | 2.474 | 2.324 | 6.484 | 489 |
| Sekizle cevap | 1.580 | 335 | 166 | 516 | 898 |
| Harfleş | 151.456 | 15.005 | 13.965 | 130.022 | 7.469 |

Doğrulanan kaynakta görünmeyen araştırma kayıtları bu paketin dağıtım kapsamı dışında kaldı. Bu sayı, kelimenin başka bir kaynaktan yasal olarak hiçbir zaman alınamayacağını göstermez. BOUN tek başına **15.031 benzersiz katkı** sağladı. Bunların **1.042** tanesi önceki araştırma ana sözlüğünde yoktu. BOUN’daki **34.538** benzersiz normalize biçim ve lemmadan **19.507** tanesi dilsel filtreleri geçmedi. Diğer kaynakların RC1 katkısı sıfır.

| Harf | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Araştırma | 150 | 1.071 | 3.105 | 9.457 | 11.993 | 15.366 | 18.126 | 16.831 | 17.172 | 15.595 | 13.437 | 11.695 | 9.497 | 7.961 |
| RC1 | 123 | 555 | 1.150 | 2.507 | 2.403 | 2.535 | 2.059 | 1.483 | 1.022 | 611 | 299 | 157 | 72 | 29 |

RC1 ortak sözcük türündeki lemmaları korur. Özel ad, kısaltma, yazım hatası ve yabancı dil olarak işaretli token analizleri elenir. Çekimli biçimler için kayıtlı morfolojik özellik ve en az iki gözlem aranır. Sekizle cevapları, BOUN’daki en az iki metin türünde toplam en az beş kez kendi lemma biçiminde kaydedilmiş sözcüklerden seçildi. Bu eşik oyun uygunluğu için bir ön elemedir. Nadir lemmalar tahmin ve genel havuzda kalabilir. Sayısal kelime kotası uygulanmadı.

## Kalite incelemesi ve yayın adımları

- Excel salt okunur incelendi. Dolu insan kararı veya açıklaması bulunmadı. `local_review/research_answers.csv` 1.580 araştırma cevabını Türkçe alfabetik sırayla içeriyor. `local_review/research_guess_risks.csv` taranan 9.297 tahminden 1.517 tanesini işaretliyor. 1.514 özel ad/kısaltma sinyali, 2 yazım sinyali ve 2 eksik lemma sinyali bulundu. Sinyaller örtüşebilir. Eş yazım, yabancı köken, teknik kullanım veya düşük sıklık tek başına risk ya da ret sayılmadı.
- `data/processed/lexicon_production_rc1/ud-boun/` içinde oyun listeleri, 14 Harfleş uzunluk dosyası, kaynak manifestosu, sürüm, lisans, atıf ve SHA-256 kayıtları var. İnceleme CSV’leri kardeş dizinde. Paket kaynak dışı sıklık, karar ve başka lisanslı sözcük listesi taşımıyor.
- Yayından önce 335 RC1 cevabı insan tarafından uygunluk açısından incelenmeli, paketle birlikte lisans ve atıf görünür kılınmalı ve kullanıcı yayın kararı vermeli. Daha geniş paket için diğer girdilerin kaynak zincirleri ve atıfları tamamlanmalı. Yayın onayı **0**.
- Yerel aday üretimi `python scripts/prepare_turkish_lexicon_rc1.py` ile tekrarlanabilir. Mevcut oyunlar bu paketi yüklemiyor.
