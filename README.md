# GalaxyHub Tools & API

Portal tools digital dan dokumentasi REST API bergaya **Japanese Manga (Ink-on-Newsprint)** dengan autentikasi terverifikasi, manajemen 2 API Key terpisah, pengecekan endpoint tanpa memakan kuota, serta siap di-deploy ke **GitHub + Vercel**.

Dikembangkan oleh **Wahyu Ramadhan** (`@WahyuDevWeb`).

---

## Fitur Utama

- **72 Endpoint & Tools Siap Pakai dalam 11 Kategori**
  - **63 Endpoint Gratis Tanpa Key** dan **9 Endpoint Premium (Butuh API Key)**.
  - Kategori lengkap: `Anime`, `Tools`, `Canvas`, `AI`, `Random`, `Search`, `Downloader`, `Islami`, `SMM`, `Info`, dan `Berita`.
  - Mendukung output **JSON** maupun media biner (**gambar, video MP4, audio MP3**) langsung di dalam tampilan pengujian.

- **Autentikasi Persisten & Anti-Spam OTP**
  - **Google Sign-In Terverifikasi (Firebase Auth):** Tersinkron aman dengan Cloud Firestore.
  - **Registrasi Email OTP 6 Digit + Password Wajib:** Menggunakan pengiriman email asli melalui **Resend API** atau **SMTP (Gmail App Password / Brevo / Mailgun)**.
  - **Data Akun Tidak Hilang Saat Logout:** Logout hanya menghapus sesi browser; akun, password, API Key, favorit, dan riwayat tetap aman tersimpan.
  - **Anti-Spam & Keamanan:** Deteksi email duplikat (`409`), jeda kirim ulang 60 detik, batas per jam per email/IP, batas 5 percobaan salah, honeypot anti-bot, hashing password `scrypt`, serta **tombol ikon mata** untuk melihat/menyembunyikan password (Daftar, Login, Reset Password).
  - **Hapus Akun Permanen:** Pengguna dapat menghapus akunnya sendiri secara permanen (konfirmasi ketik `HAPUS`) langsung dari menu titik tiga (`⋮`).

- **Popup Wajib Gabung Saluran WhatsApp**
  - Setelah login, pengguna diarahkan melalui popup verifikasi 2 langkah untuk bergabung ke **Saluran WhatsApp Resmi GalaxyHub** sebelum membuka akses penuh website.
  - Status keanggotaan tersimpan di akun sehingga tidak muncul berulang kali.

- **Manajemen 2 API Key Terpisah**
  - **01 · API Key Bot Pribadi (`glx_...`):** Kunci autentikasi pribadi untuk menghubungkan Bot WhatsApp / Telegram Anda ke endpoint GalaxyHub (dilengkapi tombol **Salin Key Bot** & **Rotasi Key Bot**).
  - **02 · API Key Server Endpoint:** Kunci terpisah untuk mengaktifkan endpoint premium dan wajib diisi sebelum menjalankan **Cek Semua Endpoint**. Tersedia tombol **Create API Key**, **Simpan Key**, dan **Tes Koneksi** cepat dengan notifikasi hasil langsung di bagian atas modal.

- **Dokumentasi REST API & Cek Semua Endpoint (Tanpa Kuota)**
  - Memisahkan dengan jelas kedua kartu API Key agar pengguna tidak tertukar.
  - Tombol **Cek Semua Endpoint** memverifikasi seluruh endpoint dalam mode probe aman **tanpa memakan kuota** API Key Anda.
  - Generator cuplikan kode siap salin (`cURL`, `JavaScript fetch`, `Python requests`, `PHP cURL`).

- **Pengguna Online Akurat (Real-Time Presence)**
  - Menampilkan jumlah **Pengguna Online** khusus akun terdaftar yang sedang aktif (berbasis heartbeat berkala dan langsung turun saat logout atau menutup tab).

- **Profil Developer & Halaman About**
  - Menampilkan profil **Wahyu Ramadhan** (`@WahyuDevWeb`) dengan lencana centang biru terverifikasi serta tautan langsung ke **Email**, **Telegram**, **TikTok**, **YouTube**, **GitHub**, dan **Saluran WhatsApp**.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend:** Express.js (full-stack lokal & serverless adapter untuk Vercel)
- **Database & Auth:** Firebase Authentication + Cloud Firestore + penyimpanan atomik persisten untuk akun email-OTP (`/data/accounts.json` lokal, `/tmp` pada serverless)
- **Email OTP:** Nodemailer (SMTP) & Resend REST API

---

## Struktur Proyek

```text
├── api/
│   └── index.ts                    # Serverless entry point untuk Vercel (/api/*)
├── server/
│   └── app.ts                      # Express API, Auth OTP, Presence, Proxy & Key Test
├── server.ts                       # Entry point dev/prod lokal (Express + Vite)
├── src/
│   ├── components/
│   │   ├── AboutDeveloperSection.tsx
│   │   ├── ApiDocsView.tsx         # Dokumentasi 72 endpoint & Cek Semua Endpoint
│   │   ├── ApiKeyManagerModal.tsx  # Modal kelola 2 API Key (Create / Save / Test)
│   │   ├── AuthGate.tsx            # Cover awal, Daftar OTP, Login (ikon mata), Reset
│   │   ├── ChannelJoinGate.tsx     # Popup wajib gabung Saluran WhatsApp
│   │   ├── DeleteAccountModal.tsx  # Konfirmasi hapus akun permanen
│   │   ├── ErrorBoundary.tsx
│   │   ├── ToolRunnerModal.tsx     # Pengujian endpoint & generator kode bot
│   │   └── VideoBackground.tsx     # Latar tema Manga
│   ├── data/
│   │   ├── developer.ts            # Profil & tautan resmi Wahyu Ramadhan
│   │   ├── nexaEndpoints.ts        # Daftar 72 endpoint tersinkronisasi
│   │   └── toolsCatalog.ts         # Mapper katalog & kategori tools
│   ├── App.tsx                     # Layout utama, heartbeat presence & menu titik tiga (⋮)
│   ├── firebase.ts                 # Integrasi Firebase Auth & Firestore
│   ├── index.css                   # Tema Japanese Manga (Ink-on-Newsprint)
│   └── main.tsx                    # Root mount + ErrorBoundary
├── firebase-applet-config.json     # Konfigurasi klien Firebase
├── firebase-blueprint.json         # Blueprint skema database Firestore
├── firestore.rules                 # Aturan keamanan Firestore (owner-only)
├── vercel.json                     # Konfigurasi deploy Vercel
├── .env.example                    # Template environment variables
├── .gitignore                      # Mengabaikan /data/ root (tetap menjaga src/data/)
└── package.json
```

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
   Akses aplikasi di `http://localhost:3000`.

5. **Build & cek TypeScript**
   ```bash
   npm run lint
   npm run build
   npm start
   ```

---

## Konfigurasi Environment Variables

Atur variabel berikut di `.env` (lokal) atau pada **Vercel → Settings → Environment Variables**:

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `SESSION_SECRET` | Disarankan (Produksi) | Secret acak untuk tanda tangan cookie sesi & API key bot (`glx_...`). |
| `APP_URL` | Opsional | URL publik aplikasi Anda setelah deploy (misal `https://namaproject.vercel.app`). |
| `RESEND_API_KEY` | Opsi Email 1 | Kunci API dari [resend.com](https://resend.com) untuk mengirim kode OTP email asli. |
| `EMAIL_FROM` | Opsi Email 1 | Alamat pengirim Resend, contoh: `GalaxyHub <onboarding@resend.dev>`. |
| `SMTP_HOST` | Opsi Email 2 | Host SMTP, contoh Gmail: `smtp.gmail.com`. |
| `SMTP_PORT` | Opsi Email 2 | Port SMTP (`465` SSL/TLS atau `587` STARTTLS). |
| `SMTP_USER` | Opsi Email 2 | Alamat email pengirim SMTP. |
| `SMTP_PASS` | Opsi Email 2 | **App Password** email (bukan password biasa jika menggunakan Gmail). |
| `SMTP_FROM` | Opsi Email 2 | Nama & email pengirim, contoh: `"GalaxyHub" <emailkamu@gmail.com>`. |

---

## Panduan Deploy ke GitHub & Vercel

1. **Push kode ke GitHub**
   ```bash
   git add .
   git commit -m "Update GalaxyHub Tools & API"
   git push origin main
   ```
   > File `.gitignore` sudah menggunakan `/data/` (di-anchor ke root) sehingga folder `src/data/` tetap ikut ter-push ke GitHub dan terbaca oleh Vercel.

2. **Import ke Vercel**
   - Masuk ke [vercel.com](https://vercel.com) → **Add New Project** → pilih repository `GalaxyHub-Tools-API`.
   - Framework preset: `Vite` (`vercel.json` sudah mengatur rewrite `/api/*` ke `/api/index.ts`).
   - Tambahkan environment variables di atas, lalu klik **Deploy**.

3. **Tambahkan Domain Vercel ke Firebase Auth**
   - Buka **Firebase Console → Authentication → Settings → Authorized domains**.
   - Tambahkan domain deploy Anda agar login Google berjalan lancar.

---

## Catatan Keamanan

- Jangan pernah commit file `.env` atau membagikan API key / App Password ke repository publik.
- Seluruh endpoint proxy dan data presence dilindungi autentikasi token sesi (`HttpOnly` cookie), Bearer token Firebase, atau API Key Bot pribadi (`glx_...`).
- Aturan `firestore.rules` membatasi baca/tulis/hapus profil, favorit, dan riwayat hanya untuk pemilik akun yang terverifikasi (`request.auth.uid == userId`).
- Mode **Cek Semua Endpoint** hanya memeriksa konektivitas & validitas kunci tanpa mengirim parameter aksi yang memakan kuota.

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

© 2026 **Wahyu Ramadhan**. Dibuat dengan fokus pada kecepatan, keamanan, dan tampilan Manga yang tajam.
