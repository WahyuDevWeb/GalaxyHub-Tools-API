<div align="center">

# GALAXYHUB

**Portal 145 Endpoint REST API (`api.nexadev.my.id`), Snippet Library (`code.nexadev.my.id`), dan Cek Update Real-Time dalam Tema Manga Jepang Penuh.**

[![React 19](https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0A0A0A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-API_Gateway-0A0A0A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-D61F26?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0A0A0A?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_%26_Admin-0A0A0A?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)

<br />

**145 Endpoint Aktif** &nbsp;&middot;&nbsp; **13 Kategori** &nbsp;&middot;&nbsp; **28 Snippet Library** &nbsp;&middot;&nbsp; **1 Jalur API Key NexaDev (`/home`)**

[Fitur](#fitur-utama) &nbsp;&middot;&nbsp; [Environment Variables](#panduan-lengkap-environment-variables-env) &nbsp;&middot;&nbsp; [API Backend](#referensi-api-backend) &nbsp;&middot;&nbsp; [Instalasi](#menjalankan-secara-lokal) &nbsp;&middot;&nbsp; [Deploy Vercel](#deploy-ke-github--vercel) &nbsp;&middot;&nbsp; [Keamanan](#keamanan)

</div>

---

## Tentang GalaxyHub

**GalaxyHub Tools & API** adalah markas developer bertema **komik Manga Jepang penuh** dari halaman masuk, login/daftar, dashboard, dokumentasi API, notifikasi, Live Chat, hingga halaman About creator dengan centang biru terverifikasi.

Website ini terhubung secara eksklusif ke **2 sumber NexaDev**:
1. **[https://api.nexadev.my.id](https://api.nexadev.my.id)** — seluruh **145 endpoint aktif** di **13 kategori** (`73` endpoint bawaan + `72` endpoint kustom dari `index.php?action=endpoints`), terdiri dari **125 endpoint publik** dan **20 endpoint ber-key** yang terhubung satu jalur lewat **[https://api.nexadev.my.id/home](https://api.nexadev.my.id/home)**.
2. **[https://code.nexadev.my.id/?view=snippets](https://code.nexadev.my.id/?view=snippets)** — seluruh koleksi **Snippet Library** (`28` snippet unik) lengkap dengan tombol **Cek Update** dan **Update Sekarang** real-time.

Dibangun dan dirawat oleh **Wahyu Ramadhan** ([@WahyuDevWeb](https://t.me/WahyuDevWeb)).

---

## Fitur Utama

| Modul | Ringkasan |
| :--- | :--- |
| **Tema Manga Penuh** | Panel tinta tebal `#0A0A0A`, bayangan komik tegas, pola halftone/screentone, stempel hanko merah `#D61F26`, dan tipografi kontras tinggi di seluruh halaman termasuk layar masuk, Login, Daftar, Admin, Notifikasi, &amp; Live Chat. |
| **145 Endpoint · 13 Kategori** | Semua endpoint `api.nexadev.my.id` (`AI`, `Tools`, `Downloader`, `Anime`, `Canvas`, `Random`, `Search`, `Berita`, `Info`, `Islami`, `MLBB`, `Uploader`, `SMM`) siap diuji langsung dari browser. |
| **1 Jalur API Key NexaDev (`/home`)** | Cukup isi `NEXA_API_KEY` di `.env` atau tempel di **Panel Admin**. Server otomatis menyisipkan key ke semua `20` endpoint ber-key tanpa membocorkan key ke user biasa. |
| **Snippet Library Terpadu** | Tersedia langsung di menu **Snippets** maupun tab di dalam **Tools**, lengkap dengan pencarian, filter kategori, pratinjau kode penuh, tombol salin, dan unduh file. |
| **Cek Update &amp; Update Sekarang** | Sekali klik mengecek pembaruan secara real-time di **kedua sumber** (`api.nexadev.my.id` + `code.nexadev.my.id/?view=snippets`), menampilkan daftar item baru/diperbarui, dan Admin bisa langsung menekan **Update Sekarang** untuk menyinkronkan ke database tanpa salin manual. |
| **Daftar &amp; Login Ganda (Email + Google)** | Mendukung Daftar/Login langsung dengan Email &amp; Password maupun **Lanjutkan dengan Google** via Firebase Auth (dengan tombol cadangan *Mode Redirect* jika popup diblokir). |
| **Notifikasi &amp; Live Chat Responsif** | Popover notifikasi otomatis menyesuaikan layar ponsel (tidak terpotong) dan drawer Live Chat memakai tinggi `100dvh` + safe-area sehingga tombol **Kirim** selalu terlihat jelas di ponsel maupun desktop. |
| **Halaman About Verified** | Profil kreator **Wahyu Ramadhan** bergaya manga dengan lencana **centang biru terverifikasi** (`#1D9BF0`) dan kartu kontak resmi. |

---

## Panduan Lengkap Environment Variables (`.env`)

Salin `.env.example` menjadi `.env` untuk lokal, atau masukkan di **Vercel Dashboard → Project → Settings → Environment Variables**.

> **Penting:** JANGAN PERNAH mengisi password, API key, atau secret asli di `.env.example` karena file tersebut tersimpan di repository GitHub.

| Nama Variabel | Wajib? | Fungsi | Cara Mendapatkan / Mengisi |
| :--- | :---: | :--- | :--- |
| `NEXA_API_KEY` | Disarankan | Menghubungkan satu jalur **20 endpoint ber-key** dari `api.nexadev.my.id` (bisa juga diatur lewat Panel Admin). | Buka [api.nexadev.my.id/home](https://api.nexadev.my.id/home), login, lalu salin API Key Anda. |
| `SESSION_SECRET` | **Ya** (Vercel) | Kunci tanda tangan cookie sesi (`gh_session`) agar user tidak logout saat serverless cold start / redeploy. | Jalankan `openssl rand -hex 32` di terminal. |
| `APP_URL` | Opsional | URL publik aplikasi (contoh: `https://galaxyhub-tools-api.vercel.app`). | Dari menu **Vercel → Project → Domains**. |
| `PORT` | Opsional | Port server lokal (default: `3000`). | Biarkan `3000`. |
| `ADMIN_EMAIL` | **Ya** | Email pemilik website yang otomatis mendapat akses Admin penuh saat login Google maupun password. | Contoh: `wahyuramadhandev@gmail.com`. |
| `ADMIN_PASSWORD` | Opsional | Password login langsung Admin via Email &amp; Password. Jika dikosongkan, gunakan tombol **Aktivasi Admin** satu kali di layar Login. | Tentukan sendiri (minimal 6 karakter). |
| `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD` | Opsional* | Koneksi PostgreSQL / Cloud SQL untuk menyimpan akun, chat, notifikasi, `NEXA_API_KEY`, dan katalog hasil update otomatis. | *Otomatis terisi di AI Studio Cloud SQL.* Di Vercel, isi sesuai kredensial PostgreSQL eksternal Anda. |
| `FIREBASE_PROJECT_ID`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY` | Opsional | Override konfigurasi Firebase (default sudah otomatis membaca `firebase-applet-config.json`). | [Firebase Console](https://console.firebase.google.com) → **Project settings → General**. |
| `RESEND_API_KEY`, `EMAIL_FROM` | Opsional | Opsi A pengiriman kode OTP 6 digit &amp; reset password email. | Daftar di [resend.com](https://resend.com) → **API Keys**. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Opsional | Opsi B pengiriman OTP email via SMTP (Gmail App Password / Brevo). | Gunakan App Password 16 digit (bukan password login Gmail). |
| `GEMINI_API_KEY` | Opsional | Cadangan kunci Gemini sisi server jika kelak menambahkan fitur AI tambahan. | [Google AI Studio → API key](https://aistudio.google.com/apikey). |

### Catatan Tentang Peringatan GitHub Secret Scanning pada `firebase-applet-config.json`
Web API Key Firebase (`AIzaSy...`) di `firebase-applet-config.json` adalah **identifier publik sisi klien** (bukan secret rahasia). Untuk keamanan maksimal:
1. Buka **Google Cloud Console → APIs &amp; Services → Credentials**, pilih key tersebut, lalu batasi **HTTP referrers** ke `https://galaxyhub-tools-api.vercel.app/*`.
2. Pastikan **Firebase Console → Authentication → Settings → Authorized domains** hanya berisi domain resmi Anda.

---

## Arsitektur Sistem

```text
+-------------------------------------------------------------------+
|                     Browser Client (React 19)                     |
|  AuthGate | Overview | Tools | Snippets | API Docs | About | Admin|
+-------------------------------+-----------------------------------+
                                | HTTPS / Cookie HttpOnly / Bearer
                                v
+-------------------------------------------------------------------+
|                Express API Gateway (server/app.ts)                |
|  • Vercel Static Handler (api/index.ts)  • One-Path NEXA_API_KEY  |
|  • 145 Allowlisted Endpoints (13 Cat.)   • Real-Time Sync Checker |
|  • Firebase Auth + Scrypt Hashing        • Lazy PG Hydration      |
+-----------+-----------------------+-----------------------+-------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +--------------------+ +------------------+
|  Cloud SQL PostgreSQL | |   2 Sumber NexaDev | |  Firebase Auth   |
|  • users              | | • api.nexadev.my.id| |  (Google Login)  |
|  • chat_messages      | |   (145 endpoint)   | |                  |
|  • notifications      | | • code.nexadev.my.id| |                  |
|  • app_settings       | |   (?view=snippets) | |                  |
+-----------------------+ +--------------------+ +------------------+
```

---

## Referensi API Backend

### Autentikasi &amp; Akun
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status penyedia OTP, Firebase, database, total endpoint (`145`), total snippet (`28`), &amp; status `globalKeyReady` |
| `POST /api/auth/register` | Publik | Daftar langsung menggunakan Nama, Email, &amp; Password |
| `POST /api/auth/login` | Publik | Login email + password |
| `POST /api/auth/google` | Publik | Verifikasi token Google Firebase &amp; buat sesi server |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit untuk daftar/reset password |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP 6 digit &amp; simpan password `scrypt` |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pemilik pertama kali |
| `POST /api/auth/logout` | Sesi | Keluar sesi tanpa menghapus data akun |
| `GET /api/auth/me` | Wajib | Profil akun aktif &amp; peran |
| `DELETE /api/auth/account` | Wajib | Hapus akun sendiri permanen (`confirm: "HAPUS"`) |

### Katalog, Proxy, Snippet Library &amp; Sinkronisasi Real-Time
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/nexa/catalog` | Publik | Daftar lengkap 145+ endpoint aktif, 13+ kategori, &amp; status `globalKeyReady` |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy allowlist (otomatis menyisipkan `NEXA_API_KEY` untuk endpoint ber-key) |
| `GET /api/snippets/catalog` | Wajib | Katalog Snippet Library dari `code.nexadev.my.id/?view=snippets` |
| `GET /api/snippets/detail` | Wajib | Ambil isi kode lengkap berdasarkan `slug` tervalidasi |
| `GET /api/updates/check` | Wajib | Cek pembaruan real-time di `api.nexadev.my.id` dan `code.nexadev.my.id/?view=snippets` |
| `POST /api/updates/apply` | **Admin** | Terapkan &amp; simpan otomatis semua endpoint/snippet baru ke PostgreSQL |
| `GET /api/admin/nexa-config` | **Admin** | Lihat status koneksi API Key satu jalur (`maskedKey`, `source`, statistik) |
| `POST /api/admin/nexa-config` | **Admin** | Simpan atau reset `NEXA_API_KEY` langsung ke PostgreSQL |

### Live Chat, Notifikasi &amp; Admin
| Method &amp; Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/chat/threads` | **Admin** | Daftar seluruh thread chat user beserta unread count |
| `GET /api/chat/messages` | Wajib | Riwayat pesan Live Chat |
| `POST /api/chat/messages` | Wajib | Kirim pesan Live Chat &amp; picu notifikasi |
| `GET /api/notifications` | Wajib | Daftar notifikasi &amp; unread counter |
| `POST /api/notifications/read` | Wajib | Tandai notifikasi sudah dibaca |
| `GET /api/admin/overview` | **Admin** | Statistik user online/terdaftar &amp; tabel user |
| `POST /api/admin/users/notify` | **Admin** | Kirim notifikasi personal atau broadcast (`"all"`) |
| `DELETE /api/admin/users/:email` | **Admin** | Hapus akun user non-admin secara permanen |

---

## Menjalankan Secara Lokal

```bash
# 1. Clone repository
git clone https://github.com/WahyuDevWeb/GalaxyHub-Tools-API.git
cd GalaxyHub-Tools-API

# 2. Pasang dependensi
npm install

# 3. Salin template environment variables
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

1. Push kode ke branch `main`.
2. Import project di [vercel.com](https://vercel.com) dengan Framework Preset **Vite**. Entry point `/api/index.ts` kini menggunakan static import sehingga seluruh rute Express ikut ter-bundle sempurna di serverless function Vercel.
3. Tambahkan environment variables di **Vercel → Settings → Environment Variables** (`SESSION_SECRET`, `ADMIN_EMAIL`, `NEXA_API_KEY`, dan opsional `SQL_*`, `RESEND_API_KEY`/`SMTP_*`).
4. Pastikan domain `galaxyhub-tools-api.vercel.app` sudah terdaftar di **Firebase Console → Authentication → Settings → Authorized domains**.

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
