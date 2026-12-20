# GalaxyHub Tools & API

Portal tools digital dan dokumentasi REST API bergaya **Japanese Manga (Ink-on-Newsprint)** dengan autentikasi persisten, bar status pengguna online di bagian paling atas, popup komunitas WhatsApp resmi, manajemen 2 API Key terpisah, pengecekan endpoint tanpa memakan kuota, serta siap di-deploy ke **GitHub + Vercel**.

Dikembangkan oleh **Wahyu Ramadhan** (`@WahyuDevWeb`).

---

## Fitur Utama

### 1. Cover Masuk & Halaman Autentikasi Editorial Manga
- Cover awal layar penuh bergaya *Tankōbon Spread* dengan ilustrasi Manga rooftop yang bersih tanpa tertutup kotak tebal, lengkap dengan ringkasan **72 Endpoint · 63 Tanpa Key · 11 Kategori**.
- Halaman **Daftar Akun**, **Masuk Akun**, dan **Lupa / Reset Password** dalam tampilan panel terpisah yang responsif di HP maupun desktop.
- Dilengkapi **tombol ikon mata** untuk melihat atau menyembunyikan password di seluruh kolom password (Daftar, Login, dan Reset Password).

### 2. Autentikasi Persisten Anti-Hilang & Anti-Spam OTP
- **Google Sign-In Terverifikasi (Firebase Auth + Cloud Firestore):** Opsi paling disarankan untuk penyimpanan permanen lintas perangkat dan deploy.
- **Registrasi Email OTP 6 Digit + Password Wajib (`>= 6` karakter):** Mengirim kode verifikasi asli ke email via **Resend API** atau **SMTP (Gmail App Password / Brevo / Mailgun)**.
- **3 Lapis Penyimpanan Akun (Tidak Hilang Saat Logout):**
  1. **Cloud Firestore** untuk akun Google (permanen lintas perangkat).
  2. **Penyimpanan Atomik Disk** (`/data/accounts.json` lokal / `/tmp/galaxyhub-accounts.json` pada serverless).
  3. **Signed Account Vault Cookie (`gh_vault`, `HttpOnly`, HMAC-SHA256)** sehingga akun email-OTP tetap dapat login kembali setelah logout maupun setelah server cold start (dengan `SESSION_SECRET` aktif).
- **Anti-Spam & Proteksi Akun:** Deteksi duplikat email (`409 ACCOUNT_EXISTS`), jeda kirim ulang 60 detik, batas per jam per email/IP, batas 5 percobaan salah, honeypot anti-bot, dan hashing password `scrypt` dengan salt acak per pengguna.
- **Hapus Akun Permanen:** Logout hanya mengakhiri sesi sementara (`gh_session`) tanpa menyentuh `gh_vault` maupun database. Akun baru terhapus sampai akar jika pemilik akun sendiri mengklik **Hapus Akun Permanen** di menu titik tiga (`⋮`) dan mengetik konfirmasi `HAPUS`.

### 3. Bar Pengguna & Pengguna Online Paling Atas (Real-Time)
- Bilah hitam tipis paling atas halaman selalu menampilkan:
  - **Jumlah Pengguna Online & Total Akun Terdaftar** yang akurat (diperbarui melalui heartbeat berkala saat tab aktif dan langsung offline ketika logout atau menutup tab via `sendBeacon`).
  - **Identitas Pengguna yang Sedang Login** (inisial + nama akun, bisa diklik untuk membuka menu akun & API Key).

### 4. Popup Wajib Gabung Saluran WhatsApp Resmi
- Setelah login, pengguna melewati undangan komunitas 2 langkah yang ringkas dan bergaya Manga: membuka **Saluran WhatsApp Resmi**, mencentang konfirmasi bergabung, lalu menekan **Masuk Sekarang**.
- Status keanggotaan tersimpan di akun (Firestore, disk, dan `gh_vault`) sehingga tidak muncul berulang kali.

### 5. 72 Endpoint & Tools Siap Pakai dalam 11 Kategori
- **63 Endpoint Gratis Tanpa Key** dan **9 Endpoint Premium (Butuh API Key)**.
- Kategori lengkap: `Anime`, `Tools`, `Canvas`, `AI`, `Random`, `Search`, `Downloader`, `Islami`, `SMM`, `Info`, dan `Berita`.
- Mendukung respons **JSON** maupun media biner (**gambar, video MP4, audio MP3**) dengan pemutar & tombol unduh langsung di modal pengujian.
- Pencarian instan, filter kategori, simpan tool favorit (`Saved`), dan riwayat penggunaan terbaru.

### 6. Pemisahan Jelas 2 API Key + Create API Key
- Di halaman **API Docs** maupun dialog **Kelola 2 API Key** (menu titik tiga `⋮` kanan atas), kedua kunci dipisah tegas agar tidak tertukar:
  - **01 · API Key Bot Pribadi (`glx_...`):** Kunci autentikasi pribadi untuk skrip Bot WhatsApp / Telegram Anda memanggil server GalaxyHub (tombol **Salin Key Bot** & **Rotasi Key Bot**).
  - **02 · API Key Server Endpoint:** Kunci terpisah untuk membuka 9 endpoint premium dan syarat menjalankan **Cek Semua Endpoint** (tombol **Create API Key**, **Simpan Key**, dan **Tes Koneksi** cepat multi-fallback).
- **Notifikasi Hasil di Bagian Atas Modal:** Pesan sukses, gagal, atau koneksi lambat langsung tampil di bagian atas modal tanpa perlu scroll ke bawah.

### 7. Dokumentasi REST API & Cek Semua Endpoint (Tanpa Kuota)
- Tombol **Cek Semua Endpoint** mewajibkan pengguna menyimpan API Key Server Endpoint terlebih dahulu.
- Pengecekan berjalan dalam mode **`probe=1` yang aman dan tidak memakan kuota** (parameter aksi seperti `url`, `email`, `quantity`, `text` tidak dikirim saat probe sehingga tidak memicu order, email, atau reaksi).
- Generator kode siap salin: `cURL`, `JavaScript fetch`, `Python requests`, dan `PHP cURL`.

### 8. Profil Developer & Halaman About
- Profil **Wahyu Ramadhan** (`@WahyuDevWeb`) dilengkapi foto profil otomatis, lencana centang biru terverifikasi, serta tautan langsung ke **Email**, **Telegram**, **TikTok**, **YouTube**, **GitHub**, dan **Saluran WhatsApp**.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend:** Express.js (full-stack lokal & serverless adapter untuk Vercel)
- **Database & Autentikasi:** Firebase Authentication + Cloud Firestore + penyimpanan atomik JSON + HMAC-signed `HttpOnly` cookie vault (`gh_vault`)
- **Email OTP:** Nodemailer (SMTP) & Resend REST API

---

## Struktur Proyek

```text
├── api/
│   └── index.ts                    # Serverless entry point Vercel (/api/*)
├── server/
│   └── app.ts                      # Express API, OTP, Vault Persistence, Presence, Key Test & Proxy
├── server.ts                       # Entry point lokal dev/prod (Express + Vite)
├── src/
│   ├── assets/images/              # Artwork cover Japanese Manga & fallback avatar
│   ├── components/
│   │   ├── AboutDeveloperSection.tsx
│   │   ├── ApiDocsView.tsx         # Dokumentasi 72 endpoint, 2 kartu key & Cek Semua Endpoint
│   │   ├── ApiKeyManagerModal.tsx  # Modal kelola 2 API Key (notifikasi di atas)
│   │   ├── AuthGate.tsx            # Cover Tankōbon, Daftar OTP, Login (ikon mata), Reset
│   │   ├── ChannelJoinGate.tsx     # Popup wajib gabung Saluran WhatsApp resmi
│   │   ├── DeleteAccountModal.tsx  # Konfirmasi hapus akun permanen (ketik HAPUS)
│   │   ├── ErrorBoundary.tsx
│   │   ├── ToolRunnerModal.tsx     # Pengujian endpoint JSON/media & cuplikan kode bot
│   │   └── VideoBackground.tsx     # Latar tema Manga
│   ├── data/
│   │   ├── developer.ts            # Profil, avatar & tautan resmi Wahyu Ramadhan
│   │   ├── nexaEndpoints.ts        # Katalog 72 endpoint tersinkronisasi
│   │   └── toolsCatalog.ts         # Mapper katalog & 11 kategori tools
│   ├── App.tsx                     # Bar paling atas (Online + User), navigasi & menu ⋮
│   ├── firebase.ts                 # Integrasi Firebase Auth & Cloud Firestore
│   ├── index.css                   # Tema Japanese Manga (Ink-on-Newsprint)
│   └── main.tsx                    # Root mount + ErrorBoundary
├── firebase-applet-config.json     # Konfigurasi klien Firebase
├── firebase-blueprint.json         # Blueprint skema Firestore
├── firestore.rules                 # Aturan keamanan Firestore (owner-only)
├── vercel.json                     # Konfigurasi rewrite & build Vercel
├── .env.example                    # Template environment variables
├── .gitignore                      # Mengabaikan /data/ root (tetap melacak src/data/)
└── package.json
```

---

## Ringkasan Endpoint Backend (`/api/*`)

| Method & Path | Autentikasi | Fungsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status penyedia email OTP, Firebase, dan total endpoint |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit (daftar / reset password) + cek duplikat akun |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP, simpan password `scrypt`, buat sesi & `gh_vault` |
| `POST /api/auth/login` | Publik | Login email + password (auto-pulih dari `gh_vault` bila cold start) |
| `POST /api/auth/logout` | Sesi | Hapus cookie sesi & tandai offline (data akun & `gh_vault` tetap aman) |
| `GET /api/auth/me` | Wajib | Info akun aktif, status channel, API Key & ringkasan presence |
| `POST /api/auth/channel-joined` | Wajib | Simpan status bergabung ke Saluran WhatsApp |
| `POST /api/auth/regenerate-key` | Wajib | Rotasi API Key Bot pribadi (`glx_...`) |
| `POST /api/auth/nexa-key` | Wajib | Simpan / kosongkan API Key Server Endpoint |
| `DELETE /api/auth/account` | Wajib | Hapus akun permanen sampai akar (disk, `gh_vault`, revoke key) |
| `POST /api/presence/heartbeat` | Wajib | Perbarui status online pengguna terdaftar (window 75 detik) |
| `POST /api/presence/offline` | Cookie | Tandai offline seketika saat tab ditutup (`sendBeacon`) |
| `GET /api/presence/stats` | Wajib | Ambil jumlah pengguna online & total terdaftar |
| `GET /api/nexa/catalog` | Publik | Daftar 72 endpoint & 11 kategori |
| `POST /api/nexa/test-key` | Wajib | Uji validitas API Key cepat multi-fallback (tanpa memakan kuota) |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy endpoint tervalidasi allowlist (mendukung `probe=1` & `raw=1`) |

---

## Menjalankan di Komputer Lokal

1. **Clone repository**
   ```bash
   git clone https://github.com/WahyuDevWeb/GalaxyHub-Tools-API.git
   cd GalaxyHub-Tools-API
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Salin dan isi environment variables**
   ```bash
   cp .env.example .env
   ```

4. **Jalankan server development**
   ```bash
   npm run dev
   ```
   Akses di `http://localhost:3000`.

5. **Verifikasi TypeScript & build produksi**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Konfigurasi Environment Variables

Atur variabel berikut pada `.env` (lokal) atau **Vercel → Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `SESSION_SECRET` | **Sangat Wajib di Vercel** | Secret acak panjang agar cookie sesi, `gh_vault`, dan API key bot tetap valid lintas cold start serverless. |
| `APP_URL` | Opsional | URL publik aplikasi Anda setelah deploy (misal `https://namaproject.vercel.app`). |
| `RESEND_API_KEY` | Opsi Email 1 | Kunci API dari [resend.com](https://resend.com) untuk mengirim OTP email asli. |
| `EMAIL_FROM` | Opsi Email 1 | Alamat pengirim Resend, contoh: `GalaxyHub <onboarding@resend.dev>`. |
| `SMTP_HOST` | Opsi Email 2 | Host SMTP, contoh Gmail: `smtp.gmail.com`. |
| `SMTP_PORT` | Opsi Email 2 | Port SMTP (`465` SSL/TLS atau `587` STARTTLS). |
| `SMTP_USER` | Opsi Email 2 | Alamat email pengirim SMTP. |
| `SMTP_PASS` | Opsi Email 2 | **App Password** email (wajib App Password jika menggunakan Gmail). |
| `SMTP_FROM` | Opsi Email 2 | Nama & email pengirim, contoh: `"GalaxyHub" <emailkamu@gmail.com>`. |

> **Penting untuk Vercel:** Pastikan **`SESSION_SECRET`** diisi dengan string acak tetap (minimal 32 karakter) di dashboard Vercel agar tanda tangan akun (`gh_vault`) dan sesi login tidak berubah saat Vercel melakukan cold start. Untuk penyimpanan akun lintas perangkat paling maksimal, gunakan **Lanjutkan dengan Google**.

---

## Panduan Deploy ke GitHub & Vercel

1. **Push kode ke GitHub**
   ```bash
   git add .
   git commit -m "Update GalaxyHub Tools & API"
   git push origin main
   ```
   > File `.gitignore` sudah menggunakan `/data/` (root-anchored) sehingga folder `src/data/` (`developer.ts`, `nexaEndpoints.ts`, `toolsCatalog.ts`) selalu ikut terkirim ke GitHub dan terbaca saat build Vercel.

2. **Deploy di Vercel**
   - Import repository `GalaxyHub-Tools-API` di [vercel.com](https://vercel.com).
   - Pastikan **Framework Preset** adalah `Vite` (`vercel.json` otomatis mengarahkan `/api/*` ke `/api/index.ts`).
   - Isi environment variables (`SESSION_SECRET` + `RESEND_API_KEY` atau `SMTP_*`), lalu klik **Deploy**.

3. **Authorized Domains Firebase Auth**
   - Buka **Firebase Console → Authentication → Settings → Authorized domains**.
   - Tambahkan domain Vercel Anda agar popup **Lanjutkan dengan Google** berjalan lancar.

---

## Catatan Keamanan

- Jangan pernah commit file `.env` atau membagikan API key / `SESSION_SECRET` / App Password ke repository publik.
- Seluruh cookie autentikasi (`gh_session`) dan vault akun (`gh_vault`) menggunakan tanda tangan **HMAC-SHA256**, `HttpOnly`, `Secure`, `SameSite=None; Partitioned`, serta perbandingan `timingSafeEqual`.
- Password di-hash menggunakan **`scrypt`** dengan salt acak per pengguna (tidak pernah disimpan dalam teks biasa).
- Proxy endpoint menggunakan **allowlist ketat** sehingga tidak dapat disalahgunakan sebagai open proxy / SSRF.
- Aturan `firestore.rules` membatasi baca/tulis/hapus profil, favorit, dan riwayat hanya kepada pemilik akun terverifikasi (`request.auth.uid == userId`).
- Mode **Cek Semua Endpoint (`probe=1`)** tidak mengirim parameter aksi sehingga aman dan tidak menghabiskan kuota.

---

## Developer & Kontak

**Wahyu Ramadhan** (`@WahyuDevWeb`) — *Full-Stack Web & API Developer*

- **Email:** [wahyuramadhandev@gmail.com](mailto:wahyuramadhandev@gmail.com)
- **Telegram:** [https://t.me/WahyuDevWeb](https://t.me/WahyuDevWeb)
- **TikTok:** [https://www.tiktok.com/@wahyudevweb](https://www.tiktok.com/@wahyudevweb)
- **YouTube:** [https://youtube.com/@wahyudevweb](https://youtube.com/@wahyudevweb)
- **GitHub:** [https://github.com/WahyuDevWeb](https://github.com/WahyuDevWeb)
- **Saluran WhatsApp:** [Gabung Saluran Resmi](https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c)

---

© 2026 **Wahyu Ramadhan**. Dibuat dengan fokus pada kecepatan, keamanan, dan estetika Manga Jepang yang tajam.
