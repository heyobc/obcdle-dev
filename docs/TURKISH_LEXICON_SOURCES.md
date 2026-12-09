# Türkçe kelime veri tabanı · kaynaklar ve lisanslar

Stage 42.6A · 10 Aralık 2026

Sabit commit değerleri, indirilen dosyaların URL’leri, byte boyutları ve SHA-256 özetleri [kaynak kaydında](../data/lexicon_sources.json) bulunuyor. Yerel eski arşivler için köken ve izin bilgileri [mevcut manifestte](../data/manifest.json) tutuluyor. Bu çalışma mevcut yayın doğrulamasının izin durumlarını değiştirmiyor.

| Kaynak | Okunan veri | Lisans ve dağıtım kararı |
| --- | --- | --- |
| TDD Hunspell ve LibreOffice `tr_TR` | Her dağıtımın `.dic`, `.aff` ve lisans belgeleri. LibreOffice README sürümü 1.1.1. Her iki `.dic` ve `.aff` dosyası byte düzeyinde aynı. | Dağıtım belgelerinde veri paketi için MPL-2.0 yazıyor. Hunspell motorunun kendi koşulları ayrı. MPL ticari kullanıma izin verir ve kapsanan dosyaların kaynak/lisans bildirim yükümlülükleri vardır. Alttaki derlem ve sözlüklerin köken kapsamı tamamlanana kadar karışık türev araştırma alanında. |
| Zemberek NLP | `master-dictionary.dict`, `non-tdk.dict`. Madde başları ve bazı sözcük türü, kök ve birleşik sözcük özellikleri. | Yazılımın Apache-2.0 belgesi var. Sözlük satırlarının kaynak zinciri için ayrı ve yeterli dağıtım kanıtı bulunmadı. Ticari sözlük dağıtımı ve atıf kapsamı belirsiz. |
| Türkçe Wikisözlük / Kaikki | 2 Ekim 2026 Wikisözlük anlık görüntüsünden 3 Kasım 2026 tarihli ham Wiktextract çıkartımı. Dil kodu `tr` ile filtrelendi. | Wikimedia metni genel olarak CC BY-SA 4.0 koşullarına tabi. Ticari dağıtım atıf, değişiklik bildirimi ve uyarlamada ShareAlike koşullarıyla mümkün. İçe aktarılmış madde metinlerinin ek koşulları olabilir. Kaikki/Wiktextract araçları ve içerik lisansı ayrı. Bu çalışmada tanım metinleri dağıtım adayı yapılmadı. |
| Turkish NLP Suite morfoloji sözlüğü | İsim, sıfat ve fiil kök dosyaları, zarf analizleri ve özel ad dosyası. Bazı büyük `analyses/` dosyaları Git LFS işaretçisi olduğu için alınmadı. | Proje README’si sözlük için MIT bildiriyor. Ticari kullanım ve yeniden dağıtım, telif ve lisans metniyle mümkün. Sözlük üretim kökeni ayrıca teyit edilecek. Verinin bu kaynaktan gelen kısmı ayrı bir koşullu aday. |
| UD Turkish BOUN | Train, dev ve test CoNLL-U dosyaları. Türkçe Ulusal Derlem’den metinler ve Boğaziçi Üniversitesi tarafından düzenlenen lemma, POS ve çekim bilgisi. | Veri lisansı açıkça CC BY-SA 4.0. Ticari kullanımda atıf ve uyarlamada aynı lisans uygulanır. Paket için kaynak ve değişiklik bildirimleri korunmalı. Başka kaynakla karıştırılmamış bir koşullu aday var. |
| Shiberu Türkçe sıklık listesi | 2026 sürümü. Lemma düzeyinde milyon başına sıklık. FineWeb-2, HPLT, OpenSubtitles, YODAS ve Vikipedi dahil karma derlemler. | Yayımlayan, sıklık verisine CC BY-SA 4.0 uyguluyor. Ticari kullanım mümkün. Shiberu ve README’de sıralanan alt kaynak atıfları korunmalı. Yazılım/analyzer lisansı bu veri izninin kapsamında varsayılmadı. Sıklık yalnız araştırma derecelendirmesinde kullanıldı. |
| FrequencyWords | Önceden yerelde bulunan Türkçe 50K, 2018. OpenSubtitles kaynaklı yüzey sözcük sayıları. İndirme tarihi belirsiz. | Yayımlayanın CC BY-SA 4.0 veri beyanı ve kaynak atfı koşulları var. Eski izin kaydı dağıtım incelemesinde. Yalnız yerel sıklık kanıtı. |
| Leipzig Corpora Collection | Önceden yerelde bulunan `tur_news_2024_1M` arşivindeki sözcük sayıları. İndirme tarihi belirsiz. | Bu arşivin türevlerinin dağıtım kapsamı doğrulanmadı. API koşullarından arşiv izni çıkarılmadı. Yalnız yerel kullanım kanıtı. |
| `csariyildiz/turkish-wordlist` | Türkçe Vikipedi metninden üretilmiş 2,5 milyon satırlık CSV. | Depodaki MIT bildirimi alttaki Vikipedi kaynak zincirini tek başına belgelemiyor. Özel ad ve doğal olmayan yüzey biçimleri nedeniyle yalnız araştırma. |
| wordfreq | Resmî belgeler incelendi. Veri indirilmedi. | Yazılım Apache-2.0, sıklık verileri için CC BY-SA 4.0 ve ek kaynak atıfları belgelenmiş. Geliştiricinin dönüştürme/dağıtım notları ve mevcut sıklık kaynaklarının kapsamı nedeniyle bu çalışmada kullanılmadı. |
| TRmorph, UD Turkish IMST | Akademik kaynak olarak incelendi. Veri indirilmedi. | TRmorph için seçilecek sürümün kaynak dosyaları ve lisans kapsamı ayrıca incelenmeli. IMST için CC BY-NC-SA bildirimi var. Ticari yayın sözlüğüne girdi yapılmadı. |

### Birincil kaynaklar

- [TDD Hunspell](https://github.com/tdd-ai/hunspell-tr) · [LibreOffice Türkçe paket README](https://github.com/LibreOffice/dictionaries/tree/master/tr_TR) · [Mukayese makalesi](https://aclanthology.org/2022.findings-acl.69/)
- [Zemberek lisansı](https://github.com/ahmetaa/zemberek-nlp/blob/master/LICENSE) · [Sözlük kayıt kuralları](https://github.com/ahmetaa/zemberek-nlp/wiki/Text-Dictionary-Rules) · [Morfoloji belgeleri](https://github.com/ahmetaa/zemberek-nlp/tree/master/morphology)
- [Türkçe Wikisözlük](https://tr.wiktionary.org/) · [Wikimedia dökümleri](https://dumps.wikimedia.org/trwiktionary/) · [Kaikki ham çıkartımı](https://kaikki.org/trwiktionary/rawdata.html) · [Wikimedia koşulları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content)
- [Turkish NLP Suite](https://github.com/turkish-nlp-suite/turkish-morph-lexicon) · [BOUN lisansı ve kökeni](https://github.com/UniversalDependencies/UD_Turkish-BOUN) · [TRmorph](https://github.com/coltekin/TRmorph) · [IMST](https://universaldependencies.org/treebanks/tr_imst/)
- [Shiberu yöntem ve atıfları](https://shiberu.app/data/frequency/tr-frequency-2026-README.txt) · [FrequencyWords](https://github.com/hermitdave/FrequencyWords) · [Leipzig Corpora Collection](https://wortschatz.uni-leipzig.de/) · [wordfreq lisans ve dönüşüm notları](https://github.com/rspeer/wordfreq#license) · [Vikipedi sözcük listesi](https://github.com/csariyildiz/turkish-wordlist)

### Veri ayrımı

Ham dosyalar `data/raw/lexicon_42_6a/` altında. Karışık araştırma çıktıları `data/processed/lexicon_42_6a/research/` altında. MIT ve CC BY-SA kaynak adayları `license_candidates/` altında kendi lisans belgeleriyle ayrı duruyor. Bunlar yayın onayı almış oyun sözlükleri değildir. TDK’dan dosya ya da toplu sayfa indirilmedi. Eski KeNet ve Tatoeba dosyaları denetimde incelendi, bu pipeline’a girdi yapılmadı.
