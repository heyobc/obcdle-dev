# Sözlük kaynakları ve lisans

## Uygulama içi bildirim metni

OBCDLE’nin **Production Lexicon RC3** sözlük verisi (`2026-12-11-rc3`), UD Turkish BOUN ve Türkçe Wikisözlük verilerinden uyarlanmıştır. Bu sözlük verisi için **Creative Commons Atıf–BenzerPaylaşım 4.0 Uluslararası (CC BY-SA 4.0)** koşulları geçerlidir. OBCDLE oyun kodunun lisansı ayrı değerlendirilir. [CC BY-SA 4.0 lisansı](https://creativecommons.org/licenses/by-sa/4.0/)

### UD Turkish BOUN

Boğaziçi Üniversitesi TABILAB ekibi, Türkçe Ulusal Derlem’den alınan metinleri Universal Dependencies biçiminde etiketledi. Katkıda bulunanlar Büşra Marşan, Furkan Akkurt, Utku Türk, Furkan Atmaca, Şaziye Betül Özateş, Gözde Berk, Seyyit Talha Bedir, Abdullatif Köksal, Balkız Öztürk Başaran, Tunga Güngör ve Arzucan Özgür. OBCDLE, sabit veri sürümünden kelime ve lemma biçimlerini seçti, yazımı normalleştirdi ve Sekizle cevap adaylarını değerlendirirken BOUN’daki kullanım kanıtını kullandı. Cümle metinleri aktarılmadı. [Sabit kaynak sürümü `09521f40`](https://github.com/UniversalDependencies/UD_Turkish-BOUN/tree/09521f40c90904df85524b8e0b43afba6e4c7823) · [Derlem ve katkılar](https://doi.org/10.1007/s10579-021-09558-0)

### Türkçe Wikisözlük

Türkçe madde başları ve çekim ilişkileri, Türkçe Wikisözlük katkıcılarının 2 Ekim 2026 tarihli dökümünden Kaikki/Wiktextract ile 3 Kasım 2026’da çıkarılan kayıtlara dayanır. OBCDLE yazımları normalleştirdi, kaynakta kökü doğrulanabilen çekimleri ayırdı ve oyun listelerini uzunluğa göre düzenledi. Sözlük tanımları, alıntılar, örnek cümleler ve medya aktarılmadı. Kelime atıf tablosunda ilgili madde ve varsa kök madde bağlantılarını açıp **Geçmişi gör** üzerinden katkı sahiplerine ulaşabilirsiniz. [Türkçe Wikisözlük](https://tr.wiktionary.org/) · [Kaikki döküm ve çıkarım bilgisi](https://kaikki.org/trwiktionary/rawdata.html)

Veriyi veya bir uyarlamasını yeniden paylaşırsanız kaynak ve katkı atıflarını, lisans bağlantısını ve varsa önceki değişiklik bildirimlerini koruyun. Yaptığınız değişiklikleri belirtin ve uyarlamayı CC BY-SA 4.0 ya da lisansın izin verdiği uyumlu bir lisansla paylaşın. Lisansın verdiği hakları kısıtlayan ek koşullar uygulamayın. [Lisans koşulları](https://creativecommons.org/licenses/by-sa/4.0/legalcode) · [Wikimedia yeniden kullanım şartları](https://foundation.wikimedia.org/wiki/Policy:Terms_of_Use#7._Licensing_of_Content)

## Entegrasyon ve yayın kontrolü

Bu metin, uygulamadaki **Sözlük kaynakları ve lisans** ekranı için taslaktır. Yayında, veriyle birlikte erişilebilir bir bağlantıdan şu dosyalara ulaşılabilmeli.

| Ekranda gösterilecek bağlantı | RC3 paket köküne göre dosya |
|---|---|
| Kelime bazında Wikisözlük madde ve geçmiş bağlantıları | `tr-wiktionary/PAGE_ATTRIBUTION.tsv` |
| Türkçe Wikisözlük ve Kaikki atıf belgesi | `tr-wiktionary/ATTRIBUTION.md` |
| BOUN katkı sahipleri ve kaynak bildirimi | `ud-boun/ATTRIBUTION.md` |
| Lisans belgeleri | `tr-wiktionary/LICENSE.txt`, `ud-boun/LICENSE.txt` |
| Sözlük sürümü ve kaynak manifestoları | `manifest.json`, iki kaynak paketindeki `manifest.json` |

Yayından önce bağlantıların dağıtılan kopyada erişilebilirliği, doğru veri sürümüne ait oldukları ve kaynaklara özgü ek atıf koşulları doğrulanmalı. Cevapların insan incelemesi ve kullanıcı yayın kararı açık. Bu belge yayın onayı vermez.
