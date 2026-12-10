# OBCDLE — Multi-Source Production Turkish Lexicon RC2

11 Aralık 2026 · Veri sürümü `2026-12-11-rc2`

| Havuz | RC1 | RC2 | BOUN ve Wikisözlük ortak | Yalnız BOUN | Yalnız Türkçe Wikisözlük | Geri kazanılan araştırma kaydı |
|---|---:|---:|---:|---:|---:|---:|
| Genel | 15.031 | 207.126 | 9.715 | 5.316 | 192.095 | 124.053 |
| Sekizle tahmin | 2.474 | 8.501 | 2.017 | 457 | 6.027 | 5.481 |
| Sekizle cevap | 335 | 511 | 322 | 13 | 176 | 105 |
| Harfleş | 15.005 | 191.144 | 9.706 | 5.299 | 176.139 | 113.724 |

| Harf | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| RC2 | 165 | 1.055 | 3.095 | 8.670 | 12.386 | 16.917 | 21.274 | 22.084 | 22.814 | 22.280 | 19.844 | 16.936 | 13.348 | 10.276 |

Araştırma sözlüğündeki **11.630** biçim RC2’ye alınan kaynakların taranan biçimleri arasında bulunmadı. Bu grupta yeni kaynak veya izin gerekir. **17.226** araştırma biçimi kaynaklarda görüldü, ancak bu aşamadaki Türkçe madde veya doğrulanabilir çekim kurallarını geçmedi. İki grup da araştırma alanında duruyor.

## Wikisözlük ve Kaikki

**Türkçe sürüm.** Önceden sabitlenen ham Kaikki dökümü kullanıldı. Döküm tarihi 2 Ekim 2026, çıkarım tarihi 3 Kasım 2026. Sonuç **54.608** metin taşıyan madde başı ve **147.814** kökü doğrulanabilen çekimli biçim. Aynı yazım iki grupta bulunabilir. Bazı çekim sayfaları açıklamayı madde anlamı alanına yazıyor. `Türkçe çekimli` kategorilerinde yalnızca yapılandırılmış kök veya açık çekim şablonuyla belirlenen kök kabul edildi. Her kök aynı sürümde Türkçe bir madde başıyla eşleştirildi. Ek kombinasyonu üretilmedi. [Kaikki ham dökümü](https://kaikki.org/trwiktionary/rawdata.html) · [Türkçe Wikisözlük](https://tr.wiktionary.org/)

**İngilizce sürüm.** 1 Ekim 2026 dökümünden 30 Ekim 2026’da çıkarılan Türkçe alt dosya bir kez indirildi ve SHA-256 ile sabitlendi. **17.970** madde başı, **13.809** kökü doğrulanan çekim ve **31.040** temiz benzersiz biçim ölçüldü. Türkçe sürümle **21.050** biçim ortak, **9.407** biçim RC2 birleşiminde yok. Kaikki bu dosyada ek kaynaklardan veri birleştirdiğini bildiriyor. Satır kökeni yeterince ayrışmadığından bu dosya yalnız denetimde kullanıldı. Gelecekte ham İngilizce dökümden yalnız Türkçe kayıtlar ayrılmalı ve sayfa geçmişiyle eşlenmeli. [İngilizce Kaikki yöntem ve girdi açıklaması](https://kaikki.org/dictionary/Turkish/) · [Ham çıkarım](https://kaikki.org/dictionary/rawdata.html)

**Lisans ve anlamlar.** Wikimedia, sayfaya bağlantı yoluyla yazar atfına izin veriyor. İçe aktarılan içerik için ek atıf veya başka koşullar gerekebilir. Türkçe Wikisözlük’ün eski telif politika metninde CC BY 2.5, güncel sayfa altlığında Atıf-BenzerPaylaşım bildirimi bulunuyor. Bu fark nedeniyle anlam metni, örnek, alıntı ve dış kaynak notları paketlenmedi. Yeni kelime paketi yalnız yazım, ayrı lemma bağlantısı ve sayfa atfını taşıyor. Veri uyarlaması için CC BY-SA 4.0 bildirimi ve değişiklik açıklaması eklendi. Anlam sorgusu için potansiyel üst sınır Türkçe sürümde **54.608**, İngilizce sürümde **17.970** metin taşıyan madde başı. Anlamların uygunluğu madde ve revizyon düzeyinde ayrı doğrulanmalı. Şu anda paketlenmiş veya bu amaçla hakları tek tek doğrulanmış anlam sayısı **0**. [Wikimedia yeniden kullanım koşulları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content) · [Yerel telif politikası ve sayfa altlığı](https://tr.wiktionary.org/wiki/Vikisözlük:Telif_hakları)

## Diğer kaynaklar ve izin yolları

| Kaynak | Sonuç ve somut adım |
|---|---|
| Hunspell TDD ve LibreOffice | Sabit `.dic` ve `.aff` çiftleri bayt düzeyinde aynı. **75.909** doğrudan biçim, **10.663** beş harfli kayıt ve **25.712** RC2 örtüşmesi var. `.dic` girdileri, kök ve türetme işaretlerini birlikte taşıyabiliyor. Bayraklardan olası tüm çekimler üretilmedi. TDD, web derlemleri ve sözlüklerden girdi kullanıldığını belgeliyor. Alt kaynakların yeniden dağıtım kapsamı açık kalıyor. TDD bakımcılarından girdi dökümü ve hak teyidi istenebilir. Onaylanırsa MPL kaynak dosyaları, lisans bildirimleri ve erişim bilgisi ayrı pakette korunabilir. [TDD bakım kanalı](https://github.com/tdd-ai/hunspell-tr/issues) · [LibreOffice paket beyanı](https://github.com/LibreOffice/dictionaries/blob/master/tr_TR/README.txt) · [MPL 2.0](https://www.mozilla.org/en-US/MPL/2.0/) |
| Turkish Morph Lexicon | **54.416** ayrı aday korunuyor. Proje README’si morfoloji verisi için MIT bildiriyor ve telif bildirimi `turkish-nlp-suite` adını veriyor. Derlenmiş lemma ve analiz satırlarının özgün kaynağı açıklanmamış. Bakımcılardan her girdi için köken ve yeniden dağıtım yetkisi teyidi alınabilir. Uygun yanıt gelirse telif ve MIT metniyle ayrı veri paketi hazırlanabilir. [Morph veri beyanı](https://github.com/turkish-nlp-suite/turkish-morph-lexicon) · [Bakım kanalı](https://github.com/turkish-nlp-suite/turkish-morph-lexicon/issues) |
| Zemberek | Apache-2.0 yazılım koşullarından sözlük veri izni çıkarılmadı. Sözlük yönergesi TDK ile bağlantılı sınıflama bildiriyor. Master ve non-tdk dosyalarının ayrı kökeni ve veri hakkı için proje bakımcılarına başvurulabilir. Bakım ekibi üçüncü taraf girdisi gösterirse o hak sahibinden teyit gerekir. [Sözlük yönergesi](https://github.com/ahmetaa/zemberek-nlp/wiki/Text-Dictionary-Rules) · [Bakım kanalı](https://github.com/ahmetaa/zemberek-nlp/issues) |
| Diğerleri | Shiberu ve FrequencyWords sıklığı karma derlemlerden geliyor. Yayımlayıcı veri beyanları olsa da alt kaynak kapsamı ve atıf izlenebilirliği açık. Leipzig için üniversitenin Wortschatz ekibinden arşiv sürümüne özgü lisans teyidi gerekiyor. Vikipedi token listesinde madde ve kaynak izinleri bakımcıdan teyit edilmeli. KeNet, Tatoeba, TRmorph, wordfreq, IMST ve TDK için önceki kararlar korunuyor. Kullanıcı adına iletişim kurulmadı. [RC1 kaynak kararları](TURKISH_LEXICON_PRODUCTION_RC1.md) |

## Paket ve oyun entegrasyonu

`data/processed/lexicon_production_rc2/` içinde `ud-boun/` ve `tr-wiktionary/` bağımsız durur. BOUN RC1’in doğrulanmış kopyasıdır. Wikisözlük paketi madde, çekim, beş harfli oyun listeleri ve 14 Harfleş uzunluk dosyasını içerir. Sayfa atıf tablosu, kaynak ve sürüm manifestoları, lisans metni ve SHA-256 kayıtları pakettedir. İngilizce denetim istatistikleri `local_metrics.json` içindedir. Araştırma sıklığı, gizli veri ve anlam metni içeri alınmadı. Wikisözlük cevap alt kümesi, BOUN’da en az iki metin türünde ve toplam üç gözlemde aynı biçimde görülen işaretsiz madde başlarından seçildi. Bu seçimde iki kaynak da manifestoda ve atıf belgesinde gösteriliyor.

İleride istemci, yalnız gerekli uzunluğun iki paketini yükleyip üyelik için birer `Set` kullanabilir. Sayımlar mantıksal birleşimden alındı. Kaynak paketler ve atıflar ayrı tutuluyor. Ayrı dosyalar tek başına lisans uyumu sağlamaz. Entegrasyon öncesi görünür atıflar, dağıtım bildirimi, veri sürüm sabitlemesi ve 511 cevabın insan incelemesi tamamlanmalı. Nihai yayın onayı verilmedi.

Yerel hazırlama komutu `python scripts/prepare_turkish_lexicon_rc2.py`.
