# CampusPulse — Supabase Cloud Kurulum Rehberi

CampusPulse varsayılan olarak `.env.local` ayarlanmadan da yerel dosya tabanlı sunucu veritabanı (`.campuspulse-local-db.json`) ile tam fonksiyonel çalışır.

Gerçek **Supabase PostgreSQL + RLS** bulut altyapısına geçmek için aşağıdaki 4 adımı uygulamanız yeterlidir:

## 1. Supabase Projesi Oluşturun
1. [supabase.com](https://supabase.com) üzerinden yeni bir proje açın (ücretsiz Free plan GLB 300 pilotu için fazlasıyla yeterlidir).
2. Proje hazır olduğunda **Project Settings → API** bölümüne gidin.

## 2. Veritabanı Şemasını ve RLS Politikalarını Çalıştırın
1. Supabase Dashboard → **SQL Editor → New query** ekranını açın.
2. [`supabase/schema.sql`](./supabase/schema.sql) dosyasının tüm içeriğini kopyalayıp yapıştırın ve **Run** butonuna basın.
3. Bu işlem şu tabloları, indeksleri, RLS güvenlik kurallarını ve anonim agregat görünümünü oluşturur:
   * `anonymous_students` (Salted HMAC-SHA256 UUID — sıfır kişisel veri)
   * `check_ins` (3+1 günlük kayıtlar + `<15s` tamamlama süresi)
   * `counselor_requests` (Tier 1 Soft-Nudge & danışman randevu kuyruğu)
   * `peer_signals` (SDG 16 anonim akran destek sinyalleri)
   * `crisis_alerts` (Tier 2 acil kriz uyarı kayıtları)
   * `telemetry_events` (pilot katılım ve etkileşim telemetrisi)
   * `student_baselines` (ilk girişteki isteğe bağlı anonim demografik sorular)
   * `counselors` (lisanslı danışman RBAC tablosu)

### 2b. Migration'lar (şema zaten kuruluysa)
`schema.sql` dosyasını daha önce çalıştırdıysanız, sonradan eklenen tabloları [`supabase/migrations/`](./supabase/migrations/) klasöründeki dosyalarla ekleyin. Her dosyayı SQL Editor'e yapıştırıp **Run** demeniz yeterli; dosyalar tekrar çalıştırılsa da güvenlidir.
* [`2026-12-13_student_baselines.sql`](./supabase/migrations/2026-12-13_student_baselines.sql): İlk girişteki isteğe bağlı sorular (yaş aralığı, yaşadığı yer, gelir, anne-baba durumu) için `student_baselines` tablosu. Danışmanların bu tabloya erişimi yoktur; veriler yalnızca anonim araştırma export'unda `P-001` gibi katılımcı numaralarıyla görünür.
* [`2026-12-13_counselor_contact_consent.sql`](./supabase/migrations/2026-12-13_counselor_contact_consent.sql): Öğrencinin isteğe bağlı "danışman bana ulaşabilir" onayı için `counselor_requests` tablosuna `contact_consent`, `contact_name`, `contact_detail` kolonları. İletişim bilgileri talep **Completed** yapılınca otomatik silinir; analitik ve export'ta asla yer almaz.

## 3. `.env.local` Dosyasını Oluşturun
`.env.example` dosyasını `.env.local` olarak kopyalayıp değerleri doldurun:

```bash
cp .env.example .env.local
```

Güçlü rastgele salt ve session secret üretmek için:

```bash
openssl rand -hex 32
```

`.env.local` içinde:
* `NEXT_PUBLIC_SUPABASE_URL` → Supabase Project URL
* `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Supabase `anon` public key
* `SUPABASE_SERVICE_ROLE_KEY` → Supabase `service_role` secret key (yalnızca sunucu tarafında kullanılır)
* `CAMPUSPULSE_PSEUDONYM_SALT` → En az 32 karakterlik rastgele hex (pilot başladıktan sonra değiştirmeyin!)
* `CAMPUSPULSE_SESSION_SECRET` → En az 32 karakterlik rastgele hex
* `COUNSELOR_ACCESS_CODE` → Danışman giriş kodu (örn. `AGU-PDRM-2026` yerine kendi belirlediğiniz kod)

## 4. (Opsiyonel) Danışmanlar İçin Supabase Auth + RBAC Hesabı
Danışmanlar hem kurumsal erişim koduyla (`COUNSELOR_ACCESS_CODE`) hem de **Supabase Email/Şifre** ile giriş yapabilir. Email/şifre aktif etmek için:
1. Supabase Dashboard → **Authentication → Users → Add user** ile danışman hesabını oluşturun ve `User UID` değerini kopyalayın.
2. SQL Editor'de kullanıcıyı `public.counselors` tablosuna ekleyin:

```sql
insert into public.counselors (user_id, display_name, role)
values ('BURAYA_USER_UID', 'AGU PDRM Counselor', 'counselor');
```

## Doğrulama
`npm run dev` ile uygulamayı başlattığınızda:
* `/dashboard` ekranındaki kimlik penceresinde ve `/counselor-demo` üst çubuğunda **`Supabase Cloud`** yeşil rozetini göreceksiniz.
