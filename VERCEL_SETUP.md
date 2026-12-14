# CampusPulse — Vercel Canlı Yayın Rehberi

Bu rehber, CampusPulse'ı Vercel'de canlıya almak için **repo sahibinin** yapması gereken adımları anlatır (Vercel'in GitHub bağlantısını yalnızca repo sahibi kurabilir). Toplam süre ~10 dakika.

> 🔒 **Bu dosyada hiçbir şifre veya anahtar yoktur ve olmamalıdır.** Değerleri ekipten özel mesajla alın; repoya, issue'lara veya herkese açık kanallara asla yazmayın.

## Başlamadan önce elinizde olması gerekenler

Ekipten (özel mesajla) şu 6 değeri alın:

| Değişken | Ne işe yarar |
| :--- | :--- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase proje adresi |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase herkese açık (anon) anahtar — danışman e-posta girişi için |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase sunucu anahtarı (**gizli**, veritabanına tam erişim) |
| `CAMPUSPULSE_PSEUDONYM_SALT` | Anonim öğrenci kimliklerini üreten gizli tuz (**pilot başladıktan sonra asla değiştirilmez**, değişirse tüm öğrenciler hesaplarını kaybeder) |
| `CAMPUSPULSE_SESSION_SECRET` | Oturum çerezlerini imzalayan gizli anahtar |
| `COUNSELOR_ACCESS_CODE` | Danışman paneli giriş kodu (en az 12 karakter; varsayılan demo kodu canlıda kabul edilmez) |
| `PILOT_ACCESS_CODE` | *(İsteğe bağlı)* Pilot katılım kodu. Tanımlanırsa öğrenciler ilk giriş ekranında bu kodu girmeden check-in yapamaz. Büyük/küçük harf, boşluk ve tire önemsizdir. Tanımlanmazsa özellik kapalıdır. |

Canlı ortamda bu değerlerden biri eksik ya da zayıfsa uygulama bilerek hata verir; bilinen varsayılan değerlere sessizce geri dönmez.

## 1. Vercel hesabı

1. [vercel.com/signup](https://vercel.com/signup) → **Hobby** (ücretsiz) planı seçin → **Continue with GitHub**.
2. GitHub'da Vercel'e izin verin.

## 2. Projeyi içe aktarın

1. Vercel panelinde **Add New… → Project**.
2. **Import Git Repository** listesinde `CampusPulse` görünmüyorsa **Adjust GitHub App Permissions** ile Vercel'in bu repoya erişmesine izin verin.
3. `CampusPulse` satırında **Import**'a basın.
4. **Framework Preset** otomatik olarak **Next.js** seçilmeli. Build / Install ayarlarına dokunmayın.

## 3. Ortam değişkenleri (Environment Variables)

Import ekranındaki **Environment Variables** bölümünü açın ve yukarıdaki **6 zorunlu değişkeni** (ve isterseniz `PILOT_ACCESS_CODE`'u) tek tek ekleyin (isim soldaki kutuya, değer sağdaki kutuya).

- `NEXT_PUBLIC_ENABLE_TEST_TOOLS` değişkenini **eklemeyin**. Eklenmezse "Test Tier 1" gibi sahte veri üreten test butonları canlıda kapalı kalır.
- `CAMPUSPULSE_FORCE_LOCAL_DB` değişkenini **eklemeyin** (yalnızca bilgisayarda geliştirme içindir).

Ardından **Deploy**'a basın. 1–2 dakika içinde `https://<proje-adı>.vercel.app` adresi oluşur. Bu adresi ekiple paylaşın.

## 4. Önerilen: Preview ortamını gerçek veritabanından ayırın

Vercel, her PR için ayrı bir "Preview" sitesi oluşturur. Bu sitelerin gerçek pilot veritabanına yazmaması için:

1. Proje → **Settings → Environment Variables**.
2. Her değişkenin yanındaki **⋯ → Edit** ile yalnızca **Production** işaretli kalsın; **Preview** ve **Development** işaretlerini kaldırın → **Save**.

(Bu durumda Preview siteleri açılır ama veritabanı işlemlerinde hata verir. Bu beklenen ve güvenli davranıştır.)

## 5. (İsteğe bağlı) Daha okunaklı bir adres

**Settings → Domains** bölümünden adresi örneğin `campuspulse-agu.vercel.app` olarak değiştirebilirsiniz (boştaysa).

## Sonrası

- `main` dalına merge edilen her PR **otomatik olarak** canlıya çıkar; ek bir işlem gerekmez.
- Bir ortam değişkeni değişirse: **Deployments → en üstteki deploy → ⋯ → Redeploy** (özellikle `NEXT_PUBLIC_` ile başlayanlar build sırasında koda gömüldüğü için yeniden deploy şarttır).
- `PILOT_ACCESS_CODE` sonradan eklenir veya değiştirilirse de aynı şekilde **Redeploy** gerekir. Kodu yalnızca pilot katılımcılarıyla paylaşın; repoya yazmayın.
- Hata ayıklama için: **Deployments → ilgili deploy → Logs**.

## Pilot başlamadan hemen önce (ekip)

Geliştirme sırasında oluşan test kayıtlarını silmek için Supabase SQL Editor'de [`supabase/maintenance/reset_pilot_data.sql`](./supabase/maintenance/reset_pilot_data.sql) **bir kez** çalıştırılır. Pilot başladıktan sonra bu script **asla** çalıştırılmamalıdır.
