# OBCDLE — Stage 40.1 beta içerik hazırlığı

**Yayın kararı bekliyor.** Mevcut 1.570 bağlantının hiçbirinde dağıtım hakkı bağlantı düzeyinde yeterince belgelenmiş bulunmadı. Yerel inceleme için 600 bağlantılık bir aday graph ayrıldı. Bu graph üretim paketine bağlanmadı.

## Kaynak ayrımı

| Kayıt | Sayı | Kanıtın kapsamı |
| --- | ---: | --- |
| Editoryal taslak kaydı bulunan | 963 | Kabul edilmiş Stage 39.2, 39.3 ve 39.6 önerilerinin mevcut graph ile kesişimi. |
| İncelenen ara kaynaklarda eşleşme görülmeyen editoryal aday | 600 | Yerel ön eleme. Bağımsız köken ve dağıtım hakkı için belge bekliyor. |
| Editoryal kaydı olup tarihsel veriyle de eşleşen | 363 | Bu pilotta ayrıldı. Eşleşme tek başına kopyalama veya ortak köken kanıtı sayılmadı. |
| Editoryal taslak kaydı bulunmayan | 607 | Birleşik verinin kenar düzeyinde kaynak geçmişi araştırılmalı. |

Tatoeba ve FrequencyWords kaynak lisansları belgeli. Tatoeba sayacı 664 kenarla eşleşiyor. Bir sayaç eşleşmesi, tek kaynak olduğunu veya türev paketinin atıf ve dağıtım şartlarını karşıladığını göstermiyor. FrequencyWords kullanımının aday seçimi üzerindeki etkisi kayıt düzeyinde ayrılamıyor. Bu nedenle yalnız bu lisanslı girdilerden geldiği ve dağıtım koşullarını karşıladığı kanıtlanan bağlantı sayısı 0. [Tatoeba lisans bilgisi](https://tatoeba.org/en/downloads) · [FrequencyWords veri lisansı](https://github.com/hermitdave/FrequencyWords#license)

KeNet beyan farkı ve Leipzig’in yerel arşiv kapsamı açık. Leipzig haber sayacı 804 kenarla eşleşiyor. TDK doğrulaması bir kenarla, ham geri bildirim yedi kenarla eşleşiyor. Bu iki kısıtlı girdinin eşleşmeleri kaynak etkisini incelemek için işaretlendi. Eşleşme kendi başına bir kelime çiftinin sözlükten veya geri bildirimden türetildiğini ispatlamıyor. Hangi kenarların yalnız belirsiz ya da kısıtlı girdiden türetildiğine ilişkin doğrulanabilir adet çıkarılamadı. [Veri ve kaynak denetimi](DATA_RELEASE_AUDIT.md) · [TDK veri tabanı açıklaması](https://tdk.gov.tr/icerik/sikca-sorulan-sorular/turkce-sozlukun-veri-tabanini-talep-edildiginde-paylasiyor-musunuz/)

Ayrım yönlü ve tam sözcük biçimine göre yapıldı. Üretim graph’ı, KeNet çiftleri, keşif ve genişletilmiş puan kayıtları, TDK doğrulaması ve yerel geri bildirimin eşleşmeleri ayrı işaretlendi. Ortak ifadelerin yeniden yazılması veya bir yapay zekâ taslağında tekrar bulunması önceki kaynak yükümlülüklerini kapatmaz. 1.570 kenarın tamamı için yayın kararı açık.

## Yerel aday kapasitesi

| Seviye | Tamamlanabilir yol | Farklı başlangıç | Yerel bulmaca inceleme listesi | Sınırsız’da ek üretilen |
| --- | ---: | ---: | ---: | ---: |
| Kolay | 60 | 20 | 49 | 11 |
| Orta | 29 | 7 | 12 | 17 |
| Zor | 27 | 5 | 4 | 23 |

Aday graph 709 düğüm içeriyor. Seçimde onaylı deney kataloğundan geçen zincirler, tek çözüm ve çeşitlilik önceliklendirildi. Zayıf bütün oluşturan bilinen zincir parçaları Klasik inceleme listesinden elendi. Dinamik üretim rakamları olası ham zincir kapasitesini gösterir ve insan incelemesi bekler. Yerel Vite oturumunda gerçek motor üç seviyedeki 65 inceleme zincirini doğruladı. Sınırsız, bu zincirler dışarıda bırakıldığında tabloda belirtilen sayılarda benzersiz zincir üretti ve sonra havuzu tüketti.

80 Günlük adayından **2’si** bu dar graph’a uyuyor. Üretimdeki 14 Günlük zincirin hiçbiri bütün kenarlarıyla bu graph’a girmiyor. Bu nedenle mevcut takvimle beta hazır değil. Eşleşen editoryal öneriler de hesaba katıldığında 963 kenarlı bir üst sınırda 11 aday Günlük zincir kalıyor. Bu senaryo kaynak incelemesi tamamlanmadan kullanıma uygun görülmedi.

## İnsan incelemesi

- [Numaralı 600 bağlantı](../data/processed/stage40_1_relation_review.md)
- [Numaralı Klasik bulmaca seçkisi ve Günlük adayları](../data/processed/stage40_1_puzzle_review.md)
- [1.570 kenarın kaynak envanteri](../data/processed/stage40_1_provenance.json) ve [kapasite ölçümleri](../data/processed/stage40_1_metrics.json)

İlk turda bağlantının bağımsız ifadesi ve yönü, ardından bütün zincirin oynanabilirliği incelenmeli. Kaynak kanıtı ve dağıtım kararı ayrıca kaydedilmeli. Bu listeler yerel ve Git dışında.

## Temiz kurulum için gerekenler

1. Önce en güçlü yerel adaylar için editoryal katkının kökenini, dağıtım hakkını ve varsa atıf yükümlülüklerini belgeleyip insan onayını kaydet.
2. Bu kararlardan sürümü sabitlenmiş `answer_graph.json` ve `puzzles_playable.json` üret. Yeni yayın manifestinde yalnız kullanılan kaynakları, lisans kanıtını, kaynak ve çıktı hash’lerini, gerekiyorsa atıfları kaydet. Kaynak ve türev bağını denetlenebilir tut.
3. Temiz clone’da `npm.cmd ci` çalıştır. Yalnız onaylı ve sürümü sabit veri paketini manifestteki yerel konumlara yerleştir. Lisansı belirsiz ham ve işlenmiş dosyalar repo dışında kalmalı. Normal build Python üretimini çalıştırmaz.
4. Ayrı, yetkili bir yayın görevinde onaylı Günlük havuzu ve takvimi eşleştir. Mevcut doğrulayıcı listedeki her Günlük zincirin onaylı Orta havuzunda ve trusted graph’ta bulunmasını şart koşuyor. Sonra temiz ortamda `npm.cmd run validate:release`, build ve üç zorlukta oyun testi çalıştır.

İlk yayın engelleri 600 aday için açık dağıtım kanıtı ve insan onayı, sabitlenmiş yayın paketi ve üretim Günlük takvimiyle uyumlu kapasite. Mevcut verisiz clone derlenebilir, ancak Kelime Zinciri ve Günlük ekranları oynanabilir havuz bulamaz.
