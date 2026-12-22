<div align="center">

# GALAXYHUB

**Portal 145 Endpoint REST API (`api.nexadev.my.id`), Sinkronisasi Kuota Real-Time, dan Cek Update Akurat dalam Tema Manga Jepang Penuh.**

[![React 19](https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0A0A0A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-API_Gateway-0A0A0A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-D61F26?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0A0A0A?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_%26_Admin-0A0A0A?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)

<br />

**145 Endpoint Aktif** &nbsp;&middot;&nbsp; **13 Kategori** &nbsp;&middot;&nbsp; **1 Jalur API Key NexaDev (`/home`)**

[Fitur](#fitur-utama) &nbsp;&middot;&nbsp; [Panduan `.env`](#panduan-lengkap-environment-variables-env) &nbsp;&middot;&nbsp; [API Backend](#referensi-api-backend) &nbsp;&middot;&nbsp; [Lokal](#menjalankan-secara-lokal) &nbsp;&middot;&nbsp; [Deploy Vercel](#deploy-ke-github--vercel)

</div>

---

## Tentang GalaxyHub

**GalaxyHub Tools & API** adalah markas developer bertema **komik Manga Jepang penuh** dari halaman masuk, login/daftar, dashboard, dokumentasi API, notifikasi, Live Chat, Panel Admin, hingga halaman About creator dengan centang biru terverifikasi.

Website ini terhubung langsung ke **[https://api.nexadev.my.id](https://api.nexadev.my.id)** — seluruh **145 endpoint aktif** di **13 kategori** (**125 endpoint publik** dan **20 endpoint ber-key** satu jalur lewat **[https://api.nexadev.my.id/home](https://api.nexadev.my.id/home)**). Alur kuota berjalan satu arah: **`api.nexadev.my.id` → GalaxyHub → User**, sehingga user biasa hanya memakai **API Key GalaxyHub (`glx_...`)** dan tidak pernah melihat API Key upstream server.

Dibangun dan dirawat oleh **Wahyu Ramadhan** ([@WahyuDevWeb](https://t.me/WahyuDevWeb)).

---

## Fitur Utama

| Modul | Ringkasan |
| :--- | :--- |
| **Tema Manga Penuh & Tanpa Teks Terpotong** | Panel tinta `#0A0A0A`, bayangan komik tegas, pola halftone, aksen `#D61F26`, dan layout responsif sehingga tidak ada teks yang terpotong di layar HP maupun desktop. |
| **145 Endpoint · 13 Kategori** | Semua endpoint `api.nexadev.my.id` (`AI`, `Tools`, `Downloader`, `Anime`, `Canvas`, `Random`, `Search`, `Berita`, `Info`, `Islami`, `MLBB`, `Uploader`, `SMM`) siap diuji langsung dari browser beserta tab contoh kode **cURL, JS, Python, dan PHP**. |
| **1 Jalur API Key Server (`NEXA_API_KEY`)** | Cukup 1 API Key milik Admin dari `/home` untuk seluruh `20` endpoint ber-key. User cukup memakai API Key GalaxyHub (`glx_...`) pribadi dengan tombol **Salin Key** & **Ganti Key** di menu **API Docs**. |
| **Auto-Login & Sinkron Limit Real-Time (`/home`)** | Di Panel Admin tersedia **Opsi 1 Auto-Login** (Username & Password terenkripsi) yang otomatis login ulang saat sesi `PHPSESSID` kedaluwarsa (~30 jam), serta **Opsi 2 Cache `PHPSESSID` / Limit Manual** untuk memantau sisa limit server real-time. |
| **Cek Update Micro-Diff & Salin Update** | Khusus Admin. Menggunakan fingerprint **SHA-256** tanpa cache untuk mendeteksi perubahan sekecil apa pun (endpoint baru, perubahan parameter/field sebelum → sesudah, dan endpoint dihapus). Tombol **Salin Update** dan **Update Sekarang** hanya muncul setelah **Cek Update** diklik dan perubahan benar-benar terdeteksi. |
| **TopUp Limit & Kontrol Penuh Admin** | Paket **Plus** (`3.000` limit / `Rp 10.800`), **Pro** (`5.000` limit / `Rp 15.800`), **Max** (`10.000` limit / `Rp 20.800`). Manual **SeaBank** (`901590547224` a.n. `Wahyu Ramadhan`) aktif; QRIS otomatis berstatus *Maintenance*. |
| **Admin Online / AI Auto-Reply Terpadu** | Satu toggle ON/OFF real-time: saat **Admin ON**, AI Auto-Reply otomatis **OFF** dan sebaliknya. AI berbasis aturan lokal (**tanpa API Key eksternal**) yang hanya menjawab seputar website GalaxyHub dan mengarahkan ke Telegram `@WahyuDevWeb`. |
| **Notifikasi Global & Sinkron Lintas Instance** | Perubahan API Key server, limit user, status live, dan katalog langsung tersinkron via PostgreSQL (`Cache-Control: no-store` + polling real-time). Koneksi PostgreSQL dilengkapi retry otomatis pada error koneksi idle / Drizzle `cause`. |
| **Daftar & Login Ganda (Email + Google)** | Mendukung Email & Password serta **Lanjutkan dengan Google** via Firebase Auth (termasuk mode *Redirect* cadangan). |

---

## Panduan Lengkap Environment Variables (`.env`)

> **Penting:** JANGAN PERNAH menaruh API key, password, atau cookie `PHPSESSID` asli di file `.env.example` maupun repository GitHub!
> - **Untuk lokal:** jalankan `cp .env.example .env`, lalu isi nilainya di file `.env`.
> - **Untuk Vercel:** buka **[vercel.com/dashboard](https://vercel.com/dashboard)** → pilih project Anda → **Settings** → **Environment Variables** → tambahkan variabel satu per satu → centang **Production, Preview, Development** → **Save** → lakukan **Redeploy**.

### 1. Koneksi Utama & Kuota Real-Time `api.nexadev.my.id`

| Variabel | Status | Ambil Dari Web Mana & Langkahnya | Fungsi |
| :--- | :---: | :--- | :--- |
| `NEXA_API_KEY` | Disarankan | Buka **[api.nexadev.my.id/home](https://api.nexadev.my.id/home)** → Daftar/Login → Salin **API Key** dari Dashboard *(bisa juga langsung tempel di **Panel Admin → Cek Key**)* | 1 jalur API Key server untuk seluruh 20 endpoint ber-key. |
| `NEXA_HOME_USERNAME` | Opsional | Username akun login di **[api.nexadev.my.id/home/login.php](https://api.nexadev.my.id/home/login.php)** *(bisa juga diisi di Panel Admin)* | Auto-Login otomatis untuk baca & sinkron sisa limit server real-time. |
| `NEXA_HOME_PASSWORD` | Opsional | Password akun login di **[api.nexadev.my.id/home/login.php](https://api.nexadev.my.id/home/login.php)** *(bisa juga diisi di Panel Admin)* | Dipakai bersama `NEXA_HOME_USERNAME` untuk login ulang otomatis saat sesi habis. |
| `NEXA_HOME_PHPSESSID` | Opsional | Login di **[api.nexadev.my.id/home](https://api.nexadev.my.id/home)** → tekan **F12** (DevTools) → **Application** → **Cookies** → salin nilai `PHPSESSID` | Cadangan cache cookie jika tidak memakai Auto-Login Username/Password. |

### 2. Keamanan Sesi & Akun Pemilik (Admin)

| Variabel | Status | Ambil Dari Web Mana & Langkahnya | Fungsi |
| :--- | :---: | :--- | :--- |
| `SESSION_SECRET` | **Wajib (Vercel)** | Tidak perlu daftar web — buat string acak 32+ karakter di **[generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)** atau terminal `openssl rand -hex 32` | Menjaga sesi login & enkripsi data agar tidak reset saat redeploy/cold start. |
| `NEXA_CRYPTO_KEY` | Opsional | Buat string acak di **[generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)** *(kosongkan jika ingin memakai `SESSION_SECRET`)* | Kunci enkripsi khusus password Auto-Login di database. |
| `OTP_SECRET` | Opsional | Buat string acak di **[generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)** *(kosongkan jika ingin memakai `SESSION_SECRET`)* | Kunci hash khusus kode OTP 6 digit. |
| `ADMIN_EMAIL` | **Wajib** | Email pribadi/Google pemilik website (contoh: `wahyuramadhandev@gmail.com`) | Email yang otomatis memiliki akses penuh ke Panel Admin. |
| `ADMIN_PASSWORD` | Opsional | Tentukan sendiri (min. 6 karakter), atau kosongkan lalu set lewat tombol **Aktivasi Pertama Kali** di menu Login Khusus Admin | Password login langsung Admin via Email & Password. |
| `PORT` | Opsional | Biarkan `3000` | Port server lokal saat `npm run dev`. |

### 3. Database PostgreSQL (Wajib di Vercel agar Data Permanen!)

Tanpa variabel `SQL_*` di Vercel, API Key, perubahan limit user, TopUp, Live Chat, notifikasi, dan hasil **Update Sekarang** **tidak akan tersimpan permanen saat refresh/redeploy**.

| Variabel | Ambil Dari Web Mana & Langkahnya |
| :--- | :--- |
| `SQL_HOST` | **Opsi A (Neon — Gratis):** Daftar di **[neon.tech](https://neon.tech)** → Create Project → **Connection Details** → pilih *Parameters only* → salin **Host**. |
| `SQL_USER` | Salin **Role / User** dari halaman yang sama (di Supabase: **Project Settings → Database → User**). |
| `SQL_PASSWORD` | Salin **Password** database dari Neon / Supabase (**[supabase.com](https://supabase.com)**). |
| `SQL_DB_NAME` | Salin **Database name** (biasanya `neondb` di Neon atau `postgres` di Supabase). |
| `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Opsional — hanya dibutuhkan jika Anda menjalankan migrasi skema Drizzle CLI sebagai admin. |

> *Catatan AI Studio:* Di dalam Google AI Studio Cloud SQL, variabel `SQL_*` sudah terisi otomatis.

### 4. Firebase Login Google *(Opsional — Sudah Aktif Otomatis)*

| Variabel | Ambil Dari Web Mana & Langkahnya |
| :--- | :--- |
| `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY` | **Tidak perlu diisi** karena sudah otomatis membaca `firebase-applet-config.json`. Isi hanya jika ingin pindah ke project Firebase baru dari **[console.firebase.google.com](https://console.firebase.google.com)** → **Project settings → General**. |

**Wajib dicek saat deploy ke Vercel:** Buka **Firebase Console → Authentication → Settings → Authorized domains** lalu pastikan domain Vercel Anda (contoh: `galaxyhub-tools-api.vercel.app`) sudah terdaftar agar Login Google tidak gagal.

### 5. Kirim Kode OTP 6 Digit ke Email *(Opsional — Pilih Opsi A atau Opsi B)*

Daftar/Login Email+Password dan Login Google **sudah berjalan tanpa ini**. Isi hanya jika ingin mengaktifkan OTP email:

| Opsi | Variabel | Ambil Dari Web Mana & Langkahnya |
| :--- | :--- | :--- |
| **Opsi A: Resend API** *(Termudah di Vercel)* | `RESEND_API_KEY`, `EMAIL_FROM` | Daftar di **[resend.com](https://resend.com)** → menu **API Keys** → **Create API Key** → salin token `re_...`. `EMAIL_FROM` bisa memakai `"GalaxyHub <onboarding@resend.dev>"`. |
| **Opsi B: SMTP Gmail** | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Aktifkan Verifikasi 2 Langkah di **[myaccount.google.com/security](https://myaccount.google.com/security)** → buka **[myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)** → buat App Password 16 digit. Isi `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=emailanda@gmail.com`, `SMTP_PASS=16_digit_app_password`. |

---

## Arsitektur Sistem

```text
+-------------------------------------------------------------------+
|                     Browser Client (React 19)                     |
|    AuthGate | Overview | Tools | API Docs | TopUp | About | Admin |
+-------------------------------+-----------------------------------+
                                | HTTPS / HttpOnly Cookie / Bearer
                                v
+-------------------------------------------------------------------+
|                Express API Gateway (server/app.ts)                |
|  • Vercel Handler (api/index.ts)      • 1 Jalur NEXA_API_KEY      |
|  • 145 Allowlisted Endpoints (13 Kat.)• SHA-256 Micro-Diff Sync   |
|  • Auto-Login /home (AES-256-GCM)     • Retry PG Drizzle Cause    |
+-----------+-----------------------+-----------------------+-------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +--------------------+ +------------------+
|  PostgreSQL / CloudSQL| |   api.nexadev.my.id| |  Firebase Auth   |
|  • users              | | • 145 Endpoint API | |  (Google Login)  |
|  • chat_messages      | | • /home Auto-Login | |                  |
|  • notifications      | |   & Limit Real-Time| |                  |
|  • app_settings       | |                    | |                  |
+-----------------------+ +--------------------+ +------------------+
```

---

## Referensi API Backend

### Autentikasi & Akun
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status email OTP, Firebase, database, total endpoint (`145`), &amp; `globalKeyReady` |
| `POST /api/auth/register` | Publik | Daftar langsung dengan Nama, Email, &amp; Password |
| `POST /api/auth/login` | Publik | Login email + password |
| `POST /api/auth/google` | Publik | Verifikasi token Google Firebase &amp; buat sesi server |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit untuk daftar/reset password |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP 6 digit &amp; simpan password `scrypt` |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pemilik pertama kali |
| `POST /api/auth/regenerate-key` | Wajib | Ganti API Key bot pribadi (`glx_...`) dengan key acak baru |
| `POST /api/auth/logout` | Sesi | Keluar sesi tanpa menghapus data akun |
| `GET /api/auth/me` | Wajib | Profil akun aktif, saldo limit, &amp; peran |
| `DELETE /api/auth/account` | Wajib | Hapus akun sendiri permanen (`confirm: "HAPUS"`) |

### Katalog, Proxy, Auto-Login &amp; Cek Update Real-Time
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/gateway/catalog` | Publik | Daftar 145+ endpoint aktif, 13+ kategori, &amp; status `globalKeyReady` |
| `GET/POST /api/gateway/proxy` | Wajib | Proxy allowlist (otomatis menyisipkan `NEXA_API_KEY`, cek kuota server, &amp; potong limit user) |
| `GET /api/updates/check` | **Admin** | Cek update real-time (hash SHA-256, diff per-field, endpoint baru/diperbarui/dihapus, &amp; `reportText` untuk **Salin Update**) |
| `POST /api/updates/apply` | **Admin** | Terapkan &amp; simpan seluruh pembaruan endpoint ke database &amp; katalog aktif |
| `GET /api/admin/nexa-config` | **Admin** | Status koneksi API Key satu jalur (`maskedKey`, `source`, `persistedToDb`) |
| `POST /api/admin/nexa-config/verify` | **Admin** | Uji keaslian API Key ke `api.nexadev.my.id` &amp; simpan otomatis bila valid |
| `GET/POST /api/admin/nexa-limit` | **Admin** | Kelola Auto-Login `/home` (terenkripsi), cache `PHPSESSID`, putuskan sesi, &amp; atur limit manual |
| `POST /api/admin/nexa-limit/sync` | **Admin** | Tarik sisa limit real-time dari `/home` (otomatis login ulang bila sesi habis) |

### Live Chat, TopUp Limit, Notifikasi &amp; Admin
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/status/admin-live` | Publik | Status real-time **Admin Online 24 Jam**, **AI Auto-Reply**, &amp; `globalKeyReady` |
| `POST /api/admin/live-status` | **Admin** | Toggle ON/OFF Admin Online 24 Jam &amp; AI Auto-Reply |
| `GET/POST /api/topup/orders` | Wajib | Lihat riwayat / kirim konfirmasi TopUp manual SeaBank (dengan bukti gambar) |
| `POST /api/admin/topup/:id/approve` | **Admin** | Setujui TopUp &amp; tambahkan limit ke user |
| `POST /api/admin/topup/:id/reject` | **Admin** | Tolak pesanan TopUp |
| `POST /api/admin/users/limit` | **Admin** | Tambah, kurangi, atur, atau reset limit user |
| `GET /api/chat/threads` | **Admin** | Daftar thread chat user &amp; unread counter |
| `GET/POST /api/chat/messages` | Wajib | Riwayat / kirim pesan Live Chat (+ balasan AI saat Admin OFF) |
| `GET /api/notifications` | Wajib | Daftar notifikasi &amp; unread counter |
| `POST /api/notifications/read` | Wajib | Tandai notifikasi dibaca |
| `DELETE /api/admin/notifications/:id` | **Admin** | Hapus notifikasi global (bersih di semua user &amp; Admin) |
| `DELETE /api/admin/notifications` | **Admin** | Bersihkan seluruh notifikasi |
| `GET /api/admin/overview` | **Admin** | Statistik user online, limit server, status Auto-Login/DB, TopUp pending, &amp; tabel user |
| `POST /api/admin/users/notify` | **Admin** | Kirim notifikasi personal atau broadcast (`"all"`) |
| `DELETE /api/admin/users/:email` | **Admin** | Hapus akun user non-admin permanen |

---

## Menjalankan Secara Lokal

```bash
# 1. Clone repository
git clone https://github.com/WahyuDevWeb/GalaxyHub-Tools-API.git
cd GalaxyHub-Tools-API

# 2. Pasang dependensi
npm install

# 3. Salin template environment variables lalu isi nilainya
cp .env.example .env

# 4. Jalankan server development (port 3000)
npm run dev

# 5. Verifikasi tipe & build produksi
npm run lint
npm run build
npm start
```

---

## Deploy ke GitHub &amp; Vercel

1. Push kode terbaru ke branch `main` repository GitHub Anda.
2. Import repository di **[vercel.com](https://vercel.com)** dengan Framework Preset **Vite** (`api/index.ts` otomatis menangani seluruh rute `/api/*`).
3. Isi **Environment Variables** wajib di **Vercel → Settings → Environment Variables**:
   - `SESSION_SECRET`
   - `ADMIN_EMAIL`
   - `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` *(sangat wajib agar data tidak hilang saat refresh/redeploy)*
   - `NEXA_API_KEY` *(opsional — bisa juga diisi dari Panel Admin)*
   - `NEXA_HOME_USERNAME`, `NEXA_HOME_PASSWORD` *(opsional — untuk Auto-Login limit real-time)*
4. Klik **Redeploy** setelah menambah Environment Variables.
5. Pastikan domain Vercel Anda sudah ada di **Firebase Console → Authentication → Settings → Authorized domains**.
6. Buka website → login sebagai Admin → cek badge **DB: TERHUBUNG** dan tes **Hubungkan Auto-Login &amp; Sinkron** di Panel Admin.

---

<div align="center">

### Developer &amp; Kontak

**Wahyu Ramadhan** (`@WahyuDevWeb`) · *Full-Stack Web &amp; API Developer*

[![Telegram](https://img.shields.io/badge/Telegram-@WahyuDevWeb-0A0A0A?style=flat-square&logo=telegram&logoColor=white)](https://t.me/WahyuDevWeb)
[![GitHub](https://img.shields.io/badge/GitHub-@WahyuDevWeb-0A0A0A?style=flat-square&logo=github&logoColor=white)](https://github.com/WahyuDevWeb)
[![YouTube](https://img.shields.io/badge/YouTube-@wahyudevweb-D61F26?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@wahyudevweb)
[![TikTok](https://img.shields.io/badge/TikTok-@wahyudevweb-0A0A0A?style=flat-square&logo=tiktok&logoColor=white)](https://www.tiktok.com/@wahyudevweb)
[![Email](https://img.shields.io/badge/Email-wahyuramadhandev@gmail.com-0A0A0A?style=flat-square&logo=gmail&logoColor=white)](mailto:wahyuramadhandev@gmail.com)

[Gabung Saluran WhatsApp Resmi](https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c)

<sub>&copy; 2026 Wahyu Ramadhan &middot; GalaxyHub Tools &amp; API</sub>

</div>
