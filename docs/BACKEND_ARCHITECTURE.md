# OBCDLE — Merkezi geri bildirim mimarisi

Stage 38.4 kararı Supabase + PostgreSQL’i yalnızca bulmaca değerlendirmesi, yönlü bağlantı değerlendirmesi ve cevap bildirimi için kullanır. Oyunun veri paketi, üretim motoru, kayıtları, istatistikleri ve Günlük takvimi istemcide çalışır. Supabase oturumuna oyun açmak için ihtiyaç duyulmaz.

## Veri akışı

1. Yeni oy veya cevap bildirimi mevcut LocalStorage kaydına yazılır. Başarılı yerel işlem, yapılandırma varsa ayrı bir bekleyen gönderim kuyruğuna girer. Eski yerel kayıtlar taranarak gönderilmez.
2. İlk gönderimde veya bekleyen bir işlemin yeniden denenmesinde, uygulama mevcut anonim Auth oturumunu kullanır ya da yeni oturum açar. Supabase’in doğruladığı JWT içindeki oyuncu kimliği SQL işlevinde alınır.
3. Bulmaca oyu SHA-256 bulmaca anahtarı ve oy içerir. Bağlantı oyu yalnız seçilen yönlü kelime çiftini ve oyu içerir. Rapor önceki ve girilen kelimeyi, sebebi ve özetlenmiş bulmaca anahtarını içerir. Yerel kayıtlar, beklenen cevap, bütün zincirler ve veri paketi merkezileştirilmez. Anahtar eşleştirmek gerektiğinde yerel bulmaca kimliklerinin SHA-256 değerini karşılaştır. Bir hash, bulunabilir yerel kimliklere karşı gizlilik garantisi sağlamaz.
4. Çevrimdışı veya hatalı gönderimler bekler. Uygulama açılışında, bağlantı geri geldiğinde veya oyuncu tekrar gönderdiğinde aynı işlem yeniden denenebilir. Aynı hedef için bekleyen oylar son seçimde birleşir. Yerel kayıtlar oyun ve dinamik üretim için geçerli kalır.

## Üç tablo ve erişim

| Tablo | Tekillik ve davranış |
| --- | --- |
| `puzzle_feedback` | Oyuncu ve bulmaca anahtarı başına bir oy. Oy değişir veya `NULL` ile geri alınır. |
| `relation_feedback` | Oyuncu ve yönlü kelime çifti başına bir oy. Ters yön ayrı kayıttır. |
| `answer_reports` | Oyuncu ve yönlü kelime çifti başına bir rapor. Aynı çiftin yeniden gönderilmesi ilk raporu çoğaltmaz. |

Geri alınan oy satırında son işlem sırası korunur. Böylece gecikmiş bir gönderim geri alınmış oyu tekrar etkinleştiremez. Table Editor’da etkin oylar için `vote IS NOT NULL` filtresini kullan.

Üç tabloda RLS etkin ve istemci rollerine doğrudan tablo izni verilmez. Dar `submit_obcdle_feedback` RPC işlevi yalnız `authenticated` rolüne açılır ve anonim oturumu ayrıca doğrular. RPC satır içeriği döndürmez. Sabit arama yolu, boyut ve değer kontrolleri, oyuncu bazında işlem kilidi ve bütün yazmalar için saniyede bir değişiklik sınırı vardır. Bu sınır anonim hesap açma kötüye kullanımını tek başına önlemez. [Supabase Anonymous Auth](https://supabase.com/docs/guides/auth/auth-anonymous) · [Veritabanı işlevleri ve yetkiler](https://supabase.com/docs/guides/database/functions)

## Dashboard kurulumu ve beta kontrolü

Manuel migration ve Anonymous Auth adımları [README’de](../README.md#merkezi-geri-bildirim-kurulumu). Uygulama yalnız publishable key kullanır. Secret ve Service Role anahtarları frontend ortamına girmez. Gerçek proje kontrolünden önce migration ve anonim giriş ayarını tamamla.

Public beta öncesinde anonim kayıt kotasını, CAPTCHA/Turnstile istemci akışını, yüksek frekanslı ve çok kimlikli yazma denemelerini doğrula. Dashboard’da oturum ve RPC hata oranlarını gözlemle. Spam bütçesi ve anonim hesap/geri bildirim saklama süresi için işletim kararı al. [Supabase CAPTCHA ve bot koruması](https://supabase.com/docs/guides/auth/auth-captcha)

Veri manifesti ve release doğrulaması ayrı kalır. İşlenmiş oyun verilerinin dağıtım hakları ve gerçek trusted alternatif kabulü açık yayın konularıdır. [Veri denetimi](DATA_RELEASE_AUDIT.md)
