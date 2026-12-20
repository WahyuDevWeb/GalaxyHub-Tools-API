<div align="center">

# GALAXYHUB

**Portal 44 REST API Gratis Aktif, Kode Bot WhatsApp &amp; Scraper, serta Playground Interaktif dalam Satu Workspace.**

[![React 19](https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0A0A0A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-API_Gateway-0A0A0A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-D61F26?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0A0A0A?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_%26_Admin-0A0A0A?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)

<br />

**44 REST API Terverifikasi** &nbsp;&middot;&nbsp; **200+ Kode Bot WA &amp; Scraper Gratis** &nbsp;&middot;&nbsp; **9 Kategori Aktif** &nbsp;&middot;&nbsp; **Database Permanen PostgreSQL**

[Fitur](#fitur-utama) &nbsp;&middot;&nbsp; [Environment Variables](#panduan-lengkap-environment-variables-env) &nbsp;&middot;&nbsp; [API Backend](#referensi-api-backend) &nbsp;&middot;&nbsp; [Instalasi](#menjalankan-secara-lokal) &nbsp;&middot;&nbsp; [Deploy Vercel](#deploy-ke-github--vercel) &nbsp;&middot;&nbsp; [Keamanan](#keamanan)

</div>

---

## Tentang GalaxyHub

**GalaxyHub Tools & API** adalah platform developer yang menyatukan pengujian endpoint REST API gratis yang sudah diaudit aktif, kode bot WhatsApp &amp; scraper siap salin dalam satu menu **Tools**, generator kode bot (`cURL`, `fetch`, `Python`, `PHP`), live chat user ↔ Admin, dan notifikasi real-time bergaya komik Manga Jepang.

Dibangun dan dirawat oleh **Wahyu Ramadhan** ([@WahyuDevWeb](https://t.me/WahyuDevWeb)).

---

## Fitur Utama

| Modul | Ringkasan |
| :--- | :--- |
| **Menu Tools Terpadu** | Seluruh **44 REST API aktif** (`api.nexadev.my.id`, bebas 500/502/429/timeout &amp; bebas API key) dan **200+ Kode Bot WA &amp; Scraper gratis** (`code.nexadev.my.id` + `gist.ditzzzx.my.id`) digabung rapi di dalam satu menu **Tools**. |
| **Filter Gratis Otomatis** | Seluruh endpoint dan snippet yang membutuhkan `apikey`, terkena limit harian/429, berbayar, atau terdeteksi rusak disaring otomatis keluar. |
| **Cek Semua Endpoint Anti-429** | Pengujian massal di **API Docs** berjalan berurutan (`concurrency = 1`) dengan jeda aman `350ms` dan retry otomatis `1x` saat rate-limit agar hasil akurat. |
| **Daftar & Login Ganda (Email + Google)** | Pengguna bisa **Daftar &amp; Login langsung dengan Email + Password** (tanpa wajib OTP) maupun **Lanjutkan dengan Google** via Firebase Auth (dengan tombol cadangan *Mode Redirect* jika popup diblokir). |
| **Penyimpanan Permanen PostgreSQL** | Akun pengguna, riwayat Live Chat, notifikasi, dan konfigurasi pemilik tersimpan aman di PostgreSQL (`Cloud SQL + Drizzle ORM`). Data tidak hilang saat logout, restart server, maupun ganti Mode Desktop ON/OFF. |
| **Admin Panel Pemilik** | Statistik user online &amp; terdaftar real-time, daftar lengkap pengguna, kirim notifikasi individual/broadcast, pintasan Live Chat, dan hapus akun permanen. |
| **Live Chat & Notifikasi Browser** | Chat dua arah user ↔ Admin secara real-time ditambah lonceng notifikasi yang meminta izin `Notification API` browser saat diklik. |
| **Halaman Masuk & Preview Vercel Sinkron** | Ilustrasi komik Manga developer coding di-bundle langsung oleh Vite dan dipasangkan ke `og:image` (`/og-cover.jpg`) agar tampilan awal, Vercel deployment preview, dan share card selalu seragam. |
| **Gerbang Saluran WhatsApp** | Undangan setelah login untuk bergabung ke Saluran WhatsApp Resmi (status tersimpan permanen; Admin langsung bebas akses). |

---

## Panduan Lengkap Environment Variables (`.env`)

Salin `.env.example` menjadi `.env` untuk lokal, atau masukkan di **Vercel Dashboard → Project → Settings → Environment Variables**.

> **Penting:** JANGAN PERNAH menaruh password, API key, atau secret asli di file `.env.example` karena file tersebut tersimpan di GitHub. Seluruh **44 REST API gratis** &amp; **200+ Kode Bot WA** langsung jalan tanpa perlu mengisi API key eksternal.

| Nama Variabel | Wajib? | Fungsi | Cara Mendapatkan / Mengisi |
| :--- | :---: | :--- | :--- |
| `SESSION_SECRET` | **Sangat disarankan** (Vercel) | Kunci tanda tangan cookie sesi (`gh_session`), vault (`gh_vault`), dan bot API key agar user tidak logout saat Vercel redeploy / cold start. | Jalankan `openssl rand -hex 32` di terminal (atau buat string acak minimal 32 karakter). |
| `APP_URL` | Opsional | URL publik aplikasi (contoh: `https://galaxyhub-tools-api.vercel.app`). | Ambil dari menu **Vercel → Project → Domains**. |
| `PORT` | Opsional | Port server lokal (default: `3000`). | Biarkan `3000` untuk lokal. |
| `ADMIN_EMAIL` | **Ya** | Email pemilik website yang otomatis mendapat akses Admin penuh saat login Google maupun password. | Isi email pemilik, contoh: `wahyuramadhandev@gmail.com`. |
| `ADMIN_PASSWORD` | Opsional | Password login langsung Admin via form Email &amp; Password. Jika dikosongkan, Admin bisa mengatur password satu kali lewat tombol **Aktivasi Admin Pertama Kali** di layar Login. | Tentukan sendiri (minimal 6 karakter, jangan di-commit ke GitHub). |
| `SQL_HOST` | Opsional* | Alamat host server PostgreSQL / Cloud SQL. | *Otomatis terisi di AI Studio Cloud SQL.* Untuk eksternal, ambil dari dashboard PostgreSQL / Google Cloud SQL Anda (**Connections → Public IP / Host**). |
| `SQL_USER` | Opsional* | Username aplikasi untuk koneksi PostgreSQL. | Dari dashboard PostgreSQL / Cloud SQL (**Users**). |
| `SQL_PASSWORD` | Opsional* | Password user database PostgreSQL. | Dari dashboard PostgreSQL / Cloud SQL (**Users → Change password**). |
| `SQL_DB_NAME` | Opsional* | Nama database PostgreSQL. | Dari dashboard PostgreSQL / Cloud SQL (**Databases**). |
| `SQL_ADMIN_USER` | Opsional* | Username admin khusus migrasi skema Drizzle (`drizzle-kit`). | Hanya dipakai saat menjalankan migrasi skema database. |
| `SQL_ADMIN_PASSWORD` | Opsional* | Password admin khusus migrasi skema Drizzle. | Dari dashboard PostgreSQL / Cloud SQL. |
| `FIREBASE_PROJECT_ID` | Opsional | Override Project ID Firebase untuk `firebase-admin` (default otomatis membaca `firebase-applet-config.json`). | [Firebase Console](https://console.firebase.google.com) → pilih project → **⚙️ Project settings → General → Project ID**. |
| `VITE_FIREBASE_PROJECT_ID` | Opsional | Override Project ID Firebase di sisi klien/server. | Sama seperti `FIREBASE_PROJECT_ID`. |
| `VITE_FIREBASE_API_KEY` | Opsional | Override Web API Key Firebase untuk cadangan verifikasi token Google (default otomatis membaca `firebase-applet-config.json`). | [Firebase Console](https://console.firebase.google.com) → **⚙️ Project settings → General → Web API Key**. |
| `RESEND_API_KEY` | Opsional | Mengaktifkan kirim kode OTP 6 digit &amp; reset password via email (Opsi A — paling stabil di Vercel). | Daftar di [resend.com](https://resend.com) → **API Keys → Create API Key** (salin kunci `re_...`). |
| `EMAIL_FROM` | Opsional | Alamat pengirim email Resend. | Untuk tes cepat gunakan `GalaxyHub <onboarding@resend.dev>`, atau gunakan domain Anda yang sudah diverifikasi di **Resend → Domains**. |
| `SMTP_HOST` | Opsional | Host server SMTP (Opsi B jika tidak memakai Resend). | Contoh Gmail: `smtp.gmail.com` · Brevo: `smtp-relay.brevo.com`. |
| `SMTP_PORT` | Opsional | Port SMTP. | Gunakan `465` (SSL) atau `587` (TLS). |
| `SMTP_USER` | Opsional | Username/email akun SMTP. | Contoh: alamat Gmail atau login SMTP dari Brevo/Mailgun. |
| `SMTP_PASS` | Opsional | Password SMTP (**bukan password login Gmail biasa**). | Untuk Gmail: buka [Google Account → Security → 2-Step Verification → App passwords](https://myaccount.google.com/apppasswords), buat password aplikasi 16 digit lalu tempel ke sini. |
| `SMTP_FROM` | Opsional | Nama &amp; email pengirim SMTP. | Contoh: `"GalaxyHub" <emailanda@gmail.com>`. |
| `GEMINI_API_KEY` | Opsional | Kunci AI sisi server jika kelak menambahkan fitur Gemini khusus. | Buat di [Google AI Studio → Get API key](https://aistudio.google.com/apikey). |

### Pengaturan Wajib Agar Login Google Jalan di Vercel
1. Buka [Firebase Console](https://console.firebase.google.com) → pilih project Anda (`forward-pivot-qm2sj`).
2. Masuk ke **Authentication → Sign-in method** dan pastikan **Google** berstatus **Enabled**.
3. Masuk ke **Authentication → Settings → Authorized domains → Add domain**.
4. Tambahkan domain Vercel Anda (contoh: `galaxyhub-tools-api.vercel.app`).

---

## Arsitektur Sistem

```text
+-------------------------------------------------------------------+
|                     Browser Client (React 19)                     |
|    AuthGate  |  Tools (API + Bot WA)  |  API Docs  |  Admin       |
+-------------------------------+-----------------------------------+
                                | HTTPS / Cookie HttpOnly / Bearer
                                v
+-------------------------------------------------------------------+
|                Express API Gateway (server/app.ts)                |
|  • Firebase Admin + Identity Toolkit Fallback  • Scrypt Hashing   |
|  • Strict Allowlist API Proxy (44 Active)      • Safe Slug Filter |
|  • HMAC Session & Vault Cookies                • Lazy PG Hydrate  |
+-----------+-----------------------+-----------------------+-------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +------------------+ +--------------------+
|  Cloud SQL PostgreSQL | | 3 Sumber Gratis  | |   Firebase Auth    |
|  • users              | | • 44 REST API    | |   & Cloud          |
|  • chat_messages      | | • Pustaka A (JS) | |   Firestore        |
|  • notifications      | | • Pustaka B (JS) | |   (Google Login)   |
|  • app_settings       | |   + 5-min Cache  | |                    |
+-----------------------+ +------------------+ +--------------------+
```

---

## Skema Database PostgreSQL (`src/db/schema.ts`)

| Tabel | Kolom Utama | Fungsi |
| :--- | :--- | :--- |
| `users` | `id`, `user_id`, `uid`, `email`, `name`, `provider`, `role`, `is_admin`, `api_key`, `channel_joined`, `total_requests`, `password_hash`, `last_seen_at` | Menyimpan seluruh akun permanen hingga dihapus oleh pemilik akun (`HAPUS`) atau Admin. |
| `chat_messages` | `id`, `thread_email`, `sender_role`, `sender_email`, `sender_name`, `text`, `read_by_admin`, `read_by_user`, `created_at` | Menyimpan seluruh percakapan Live Chat dua arah user ↔ Admin. |
| `notifications` | `id`, `recipient`, `title`, `body`, `type`, `read`, `created_at` | Menyimpan kotak masuk notifikasi sistem, chat, dan pengumuman broadcast. |
| `app_settings` | `key`, `value`, `updated_at` | Menyimpan konfigurasi server persisten termasuk hash password Admin hasil aktivasi satu kali. |

---

## Referensi API Backend

### Autentikasi & Akun
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status penyedia OTP, Firebase, database, &amp; jumlah endpoint aktif (`44`) |
| `POST /api/auth/register` | Publik | Daftar langsung menggunakan Nama, Email, &amp; Password (tanpa wajib OTP) |
| `POST /api/auth/login` | Publik | Login email + password (termasuk Admin via `ADMIN_PASSWORD` / hash ter-claim) |
| `POST /api/auth/google` | Publik | Verifikasi token Google Firebase &amp; terbitkan sesi server permanen |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit untuk daftar/reset password (jika Resend/SMTP dikonfigurasi) |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP 6 digit, simpan password `scrypt` permanen ke PostgreSQL |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pemilik pertama kali (terkunci otomatis setelah dipakai) |
| `POST /api/auth/logout` | Sesi | Hapus sesi sementara tanpa menghapus data akun |
| `GET /api/auth/me` | Wajib | Profil akun aktif, peran, Bot Key, &amp; statistik pengguna online |
| `POST /api/auth/channel-joined` | Wajib | Simpan status bergabung Saluran WhatsApp Resmi |
| `POST /api/auth/regenerate-key` | Wajib | Rotasi API Key Bot pribadi (`glx_...`) |
| `DELETE /api/auth/account` | Wajib | Hapus akun sendiri secara permanen dari PostgreSQL (`confirm: "HAPUS"`) |

### Tools, Kode Bot WA, & Presence
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/nexa/catalog` | Publik | Daftar 44 REST API gratis terverifikasi aktif &amp; 9 kategori |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy allowlist endpoint gratis aktif |
| `GET /api/snippets/catalog` | Wajib | Katalog gabungan 200+ kode Bot WA &amp; scraper gratis (difilter bebas API key/limit/rusak, cache 5 menit) |
| `GET /api/snippets/detail` | Wajib | Isi kode lengkap berdasarkan `source` (`s1`\|`s2`) &amp; `slug` tervalidasi |
| `POST /api/presence/heartbeat` | Wajib | Perbarui status online pengguna terdaftar |
| `POST /api/presence/offline` | Cookie | Tandai offline instan saat tab ditutup (`sendBeacon`) |

### Live Chat, Notifikasi, & Admin
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/chat/threads` | **Admin** | Daftar seluruh thread chat user beserta jumlah unread |
| `GET /api/chat/messages` | Wajib | Ambil riwayat chat (otomatis menandai sudah dibaca) |
| `POST /api/chat/messages` | Wajib | Kirim pesan Live Chat &amp; picu notifikasi |
| `GET /api/notifications` | Wajib | Daftar notifikasi + `unreadCount` &amp; `unreadChatCount` |
| `POST /api/notifications/read` | Wajib | Tandai notifikasi sudah dibaca |
| `GET /api/admin/overview` | **Admin** | Ringkasan user online/terdaftar &amp; daftar seluruh akun |
| `POST /api/admin/users/notify` | **Admin** | Kirim notifikasi ke satu user atau broadcast (`"all"`) |
| `DELETE /api/admin/users/:email` | **Admin** | Hapus akun user non-admin secara permanen dari PostgreSQL |

---

## Menjalankan Secara Lokal

```bash
# 1. Clone repository
git clone https://github.com/WahyuDevWeb/GalaxyHub-Tools-API.git
cd GalaxyHub-Tools-API

# 2. Pasang seluruh dependensi
npm install

# 3. Salin template environment variables dan isi nilainya di file .env
cp .env.example .env

# 4. Jalankan server development (port 3000)
npm run dev

# 5. Verifikasi tipe & build produksi
npm run lint
npm run build
npm start
```

---

## Deploy ke GitHub & Vercel

1. Push kode ke branch `main` repository GitHub Anda.
2. Import project di [vercel.com](https://vercel.com) dengan Framework Preset **Vite** (`vercel.json` otomatis mengarahkan `/api/*` ke `/api/index.ts` dan menyertakan `firebase-applet-config.json`).
3. Tambahkan environment variables sesuai tabel di atas pada **Vercel → Settings → Environment Variables** (minimal `SESSION_SECRET` &amp; `ADMIN_EMAIL`; `ADMIN_PASSWORD`, `SQL_*`, dan `RESEND_API_KEY`/`SMTP_*` bersifat opsional sesuai kebutuhan Anda).
4. Tambahkan domain Vercel Anda (`galaxyhub-tools-api.vercel.app`) pada **Firebase Console → Authentication → Settings → Authorized domains** agar login Google bekerja mulus.
5. Jika gambar preview deployment di Vercel masih menampilkan versi lama, klik **Redeploy** setelah push selesai — gambar sekarang di-bundle oleh Vite dan disinkronkan melalui `/og-cover.jpg`.

---

## Keamanan

- Seluruh password di-hash satu arah menggunakan **`scrypt`** dengan salt acak per pengguna — tidak pernah disimpan atau ditampilkan dalam bentuk teks biasa.
- Login Admin mendukung **Google Sign-In (`ADMIN_EMAIL`)**, environment variable **`ADMIN_PASSWORD`**, atau **aktivasi satu kali (`POST /api/auth/admin-claim`)** yang otomatis terkunci permanen setelah disimpan di PostgreSQL.
- Seluruh query PostgreSQL menggunakan **Drizzle ORM terparameterisasi** untuk mencegah injeksi SQL.
- Cookie sesi (`gh_session`) dan vault akun (`gh_vault`) ditandatangani dengan **HMAC-SHA256**, `HttpOnly`, `Secure`, `SameSite=None; Partitioned`, serta validasi `timingSafeEqual`.
- Rute proxy API dan pengambilan kode Bot WA dilindungi **allowlist ketat**, proteksi CSRF, serta regex slug (`^[a-zA-Z0-9._-]+$`).

---

<div align="center">

### Developer & Kontak

**Wahyu Ramadhan** (`@WahyuDevWeb`) · *Full-Stack Web &amp; API Developer*

[![Telegram](https://img.shields.io/badge/Telegram-@WahyuDevWeb-0A0A0A?style=flat-square&logo=telegram&logoColor=white)](https://t.me/WahyuDevWeb)
[![GitHub](https://img.shields.io/badge/GitHub-@WahyuDevWeb-0A0A0A?style=flat-square&logo=github&logoColor=white)](https://github.com/WahyuDevWeb)
[![YouTube](https://img.shields.io/badge/YouTube-@wahyudevweb-D61F26?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@wahyudevweb)
[![TikTok](https://img.shields.io/badge/TikTok-@wahyudevweb-0A0A0A?style=flat-square&logo=tiktok&logoColor=white)](https://www.tiktok.com/@wahyudevweb)
[![Email](https://img.shields.io/badge/Email-wahyuramadhandev@gmail.com-0A0A0A?style=flat-square&logo=gmail&logoColor=white)](mailto:wahyuramadhandev@gmail.com)

[Gabung Saluran WhatsApp Resmi](https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c)

<sub>&copy; 2026 Wahyu Ramadhan &middot; GalaxyHub Tools &amp; API</sub>

</div>
