# OBCDLE — Final Reviewed Turkish Lexicon RC4

11 Aralık 2026 · Veri sürümü `2026-12-11-rc4`

## Excel kararları

2.464 inceleme satırı, Türkçe büyük/küçük harf kuralları ve Unicode NFC ile **2.030 benzersiz yazıma** indirgendi. Birden fazla sayfada bulunan satırlar kaynak sayfaları ve gerekçeleriyle saklandı. Çelişkili karar bulunmadı.

| AI önerisi | Benzersiz kelime |
|---|---:|
| Kabul | 1.312 |
| Sadece Tahmin | 416 |
| Belirsiz | 298 |
| Ret | 4 |

AI önerileri insan kararı alanına yazılmadı. Yerel karar defteri Excel sayfasını, satır numarasını, özgün AI karar ve gerekçesini, RC3 üyeliğini, kullanılan kaynak paketini, bulunan dilsel kanıtı ve RC4 kararını içerir.

## Havuzlar

| Havuz | RC3 | RC4 |
|---|---:|---:|
| Genel sözlük | 207.126 | 207.126 |
| Sekizle tahmini | 8.501 | 8.497 |
| Sekizle cevabı | 959 | 1.295 |
| Harfleş 2–15 harf | 191.144 | 191.144 |

Önceki cevaplardan **917** tanesi korundu ve **42** tanesi yalnız tahmin veya inceleme kapsamına alındı. Excel’de işaretlenen 387 yeni adaydan **370** tanesi kaynak doğrulamasını geçti. Geri alınması istenen **8** cevabın tamamı eklendi. Böylece toplam **378** yeni cevap eklendi. Bütün cevapların hem RC4 tahmin listesinde hem miras alınan kaynak paketlerinden en az birinde yer aldığı doğrulandı.

AI kabulü alan **17** biçim tahmin olarak kaldı. Bunların **16** tanesi işaretsiz Türkçe madde başı veya tekrarlı BOUN kullanımı için cevap eşiğini karşılamadı. **1** biçimde açık yazım hatası etiketi vardı. Sözcük bazında farklılıklar yerel `differences.csv` dosyasında. 298 belirsiz biçimin kaynak üyeliği ve dilsel verileri incelendi. Hepsi tahminde korundu ve insan incelemesi açık bırakıldı.

### Doğrudan kontrol edilen biçimler

| Biçim | RC4 kararı |
|---|---|
| altın, demir, gerek, gümüş, litre, metre, pazar | Türkçe Wikisözlük’te uygun madde başı ve BOUN’da birebir kullanım. Cevaba alındı. |
| insan | BOUN’da 96 birebir gözlem. Cevaba alındı. |
| boyle | BOUN’daki birebir token spor bağlamında `Boyle` soyadı. `böyle` yazımı ayrı değerlendirildi. Tahminden çıkarıldı. |
| üçyüz | BOUN’daki bitişik sayı yazımı. Standart ayrı gösterim `üç yüz`. Tahminden çıkarıldı. |
| sözet | BOUN bu diziyi bitişik fiil biçimlerinin lemması olarak taşıyor. Ayrı gösterim `söz et`. Tahminden çıkarıldı. |
| lerle | BOUN’da bağımsız madde başı kanıtı olmayan ek dizisi. Tahminden çıkarıldı. |

Dört Sekizle tahmin kararı genel sözlüğe veya Harfleş dosyalarına uygulanmadı. Harfleş’in uzunluk dosyaları ve madde başı, sözcük türü ve çekim metadatası RC3 ile aynı.

## Paket ve yayın engelleri

`data/processed/lexicon_production_rc4/` dizininde Sekizle dosyaları, iki ayrı CC BY-SA 4.0 kaynak paketi, Harfleş meta verileri, sürüm manifestosu, atıflar ve SHA-256 kayıtları var. `local_review/` altındaki karar defteri ve farklılık CSV’si araştırma amaçlı tutulur. Excel ve RC3 paketi korundu.

Yayın öncesinde insan incelemesi, dağıtılan sürümde lisans ve atıf bağlantılarının kontrolü ve kullanıcı yayın kararı açık. RC4 henüz oyuna bağlanmadı. Yeni veri indirilmedi. [Uygulama içi atıf taslağı](TURKISH_LEXICON_IN_APP_ATTRIBUTION.md)

50 SHA-256 kaydı doğrulandı. 78 test geçti, 1 mevcut Kelime Zinciri testi atlandı. Build, lint ve diff kontrolleri geçti. Yerel hazırlama komutu `python scripts/prepare_turkish_lexicon_rc4.py`.
