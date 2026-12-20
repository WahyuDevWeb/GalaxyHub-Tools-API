# GalaxyHub Tools & API

Portal tools digital dan dokumentasi REST API bergaya **Japanese Manga (Ink-on-Newsprint)** dengan sistem **Owner/Admin Full Access**, **API Key Default Global** (user langsung pakai tanpa perlu generate key eksternal), **Saldo & TopUp Limit**, **Live Chat User ↔ Admin**, **Notifikasi Real-Time + Izin Notifikasi Browser**, autentikasi persisten anti-logout saat ganti Mode Desktop/Mobile, bar status pengguna online paling atas, serta siap di-deploy ke **GitHub + Vercel**.

Dikembangkan oleh **Wahyu Ramadhan** (`@WahyuDevWeb`).

---

## Fitur Utama

### 1. Cover Masuk & Autentikasi Editorial Manga
- Cover awal layar penuh bergaya *Tankōbon Spread* dengan ilustrasi Manga rooftop yang bersih, menampilkan ringkasan **72 Endpoint · 63 Tanpa Key · 11 Kategori**.
- Halaman **Daftar Akun**, **Masuk Akun**, dan **Lupa / Reset Password** dalam tampilan panel terpisah yang responsif di HP maupun desktop.
- Dilengkapi **tombol ikon mata** untuk melihat atau menyembunyikan password di seluruh kolom password.

### 2. Sesi Anti-Logout Saat Mode Desktop ON/OFF & Akun Anti-Hilang
- **Token sesi & cache profil** tersimpan aman di browser (`localStorage`: `gh_token`, `gh_user_cache`) dan divalidasi ulang via `Authorization: Bearer` + signed `HttpOnly` cookie sehingga **toggle Mode Desktop ON/OFF di browser atau reload halaman tidak lagi mengeluarkan akun ke halaman login**.
- **3 Lapis Penyimpanan Akun:**
  1. **Cloud Firestore** untuk akun Google (permanen lintas perangkat).
  2. **Penyimpanan Atomik Disk** (`/data/accounts.json` lokal / `/tmp/galaxyhub-accounts.json` pada serverless).
  3. **Signed Account Vault Cookie (`gh_vault`, `HttpOnly`, HMAC-SHA256)** agar akun email-OTP tetap dapat login kembali setelah logout maupun cold start server (dengan `SESSION_SECRET` tetap).
- **Anti-Spam OTP & Proteksi Akun:** Deteksi duplikat email (`409 ACCOUNT_EXISTS`), jeda kirim ulang 60 detik, batas per jam per email/IP, batas 5 percobaan salah, honeypot anti-bot, dan hashing password **`scrypt`** dengan salt acak per pengguna.
- **Logout Aman & Hapus Akun Permanen:** Logout hanya menghapus sesi sementara tanpa menghapus akun atau saldo limit. Akun baru terhapus permanen jika pemilik akun sendiri mengklik **Hapus Akun Permanen** (`⋮`) dan mengetik `HAPUS`, atau dihapus oleh Admin melalui Admin Panel.

### 3. Login Admin / Pemilik Website & Admin Panel Full Access
- **Tanpa Perlu Daftar Ulang:** Pemilik website (`wahyuramadhandev@gmail.com`) dapat langsung masuk melalui:
  - **Lanjutkan dengan Google** menggunakan email `wahyuramadhandev@gmail.com` (langsung dikenali sebagai Admin/Owner otomatis), **atau**
  - **Login Email + Password** menggunakan variabel environment server **`ADMIN_EMAIL`** dan **`ADMIN_PASSWORD`** (tidak ada password sensitif yang di-hardcode di dalam kode).
- **Fitur Lengkap Admin Panel (Tab `Admin` khusus Owner):**
  - **Ringkasan Real-Time:** Total Limit Server, Sisa Limit Server, Total Limit Dipakai Web, Total Saldo User, Jumlah User Online / Total Terdaftar, dan Chat Belum Dibaca.
  - **API Key Default Global:** Edit, simpan, dan uji koneksi (`Tes Koneksi Key` gratis tanpa kuota) 1 API Key yang otomatis dipakai seluruh user yang mendaftar.
  - **TopUp Limit Server:** Tombol langsung ke dashboard penyedia API untuk menambah kuota server dan memperbarui/menambah catatan kuota global.
  - **Atur Limit User Baru:** Konfigurasi saldo limit awal gratis bagi setiap pendaftar baru (default `50`).
  - **Manajemen Seluruh User:** Cari user, lihat nama, email, metode login, status keamanan password (`Terenkripsi scrypt` / `Google OAuth`), sisa/dipakai limit, status bergabung Saluran WhatsApp, indikator online real-time, serta tombol aksi:
    - **`+ Limit`** (tambah / set saldo limit user — otomatis mengirim notifikasi & pesan chat bahwa pembelian limit berhasil!).
    - **`Notif`** (kirim notifikasi pembelian atau pengumuman ke user tertentu maupun **Broadcast Semua User**).
    - **`Chat`** (langsung buka percakapan Live Chat dengan user tersebut).
    - **`Hapus`** (hapus akun user non-admin secara permanen).

> **Catatan Keamanan Password User:** Demi keamanan, password pengguna disimpan menggunakan hash satu arah **`scrypt`** sehingga **tidak pernah ditampilkan dalam bentuk teks biasa** di mana pun, termasuk di Admin Panel (status ditampilkan sebagai `Terenkripsi (scrypt)` atau `Google OAuth`).

### 4. API Key Default Global (Simpel untuk User)
- User yang mendaftar **tidak perlu generate atau menempel API Key eksternal sendiri**.
- Seluruh panggilan endpoint otomatis menggunakan **API Key Default Global** yang diatur Admin di Admin Panel.
- Jika Admin mengganti key di dashboard penyedia, cukup perbarui 1 kali di Admin Panel → semua user langsung terhubung kembali.
- Di halaman **API Docs**, user hanya melihat:
  - **01 · API Key Bot Pribadi (`glx_...`)** dengan tombol **Salin Key Bot** & **Rotasi Key Bot** untuk skrip Bot WhatsApp/Telegram.
  - **02 · Limit & Server Default** menampilkan **Sisa Limit**, **Total Terpakai**, status API Default (`API DEFAULT AKTIF` / `MENUNGGU ADMIN`), dan tombol **TopUp Limit**.

### 5. Sistem Saldo Limit & Modal TopUp Limit
- Setiap panggilan endpoint yang berhasil oleh user biasa mengurangi **1 limit** (Admin memiliki akses **∞ Unlimited**).
- Pengecekan **`Cek Semua Endpoint` (`probe=1`)** berjalan gratis (**0 limit terpakai**).
- Ketika limit user habis (`0`), server mengembalikan `402 LIMIT_EXHAUSTED` dan modal tool menampilkan tombol **`TopUp Limit Sekarang`**.
- **Modal TopUp Limit** (bisa dibuka dari bilah atas, menu `⋮`, halaman API Docs, maupun error limit habis) menyediakan paket cepat (`+100`, `+500`, `+1.000`, `+5.000`), jumlah kustom, dan kolom catatan transfer — otomatis mengirim pesan ke **Live Chat** dan memicu **notifikasi ke Admin**.

### 6. Live Chat User ↔ Admin & Notifikasi Real-Time
- **Tombol Mengambang Live Chat** di pojok kanan bawah dengan badge jumlah pesan belum dibaca.
- **User View:** Kirim pesan langsung ke Admin dengan tombol cepat `+ Saya mau TopUp Limit` dan `Tanya Bantuan API`.
- **Admin View:** Sidebar **Daftar Chat** berisi semua thread user, badge unread per user, sisa limit user, dan tombol pintas **`+ Limit`** langsung dari jendela chat.
- **Ikon Lonceng Notifikasi di Header (`NotificationBell`):**
  - Saat diklik, otomatis meminta **izin notifikasi perangkat/browser (`Notification.requestPermission()`)** bila status masih `default`.
  - Menampilkan daftar notifikasi pembelian limit, balasan Live Chat, request TopUp masuk (untuk Admin), dan pengumuman sistem, dengan tombol **Baca Semua**.
  - Saat ada notifikasi baru masuk, notifikasi native browser otomatis muncul jika izin sudah diaktifkan.

### 7. Bar Pengguna, Limit & Online Paling Atas
- Bilah hitam tipis paling atas halaman selalu menampilkan:
  - **Jumlah Pengguna Online & Total Akun Terdaftar** (heartbeat berkala + offline instan via `sendBeacon`).
  - **Chip Sisa Limit** (`Limit: xx` / `OWNER · ∞`) yang langsung membuka TopUp Limit (user) atau Admin Panel (Admin).
  - **Identitas Pengguna yang Sedang Login**.

### 8. Popup Wajib Gabung Saluran WhatsApp Resmi
- Setelah login, user biasa melewati popup undangan 2 langkah untuk bergabung ke **Saluran WhatsApp Resmi** (`https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c`). Status tersimpan permanen di akun (Admin langsung bebas akses).

### 9. 72 Endpoint & Cek Semua Endpoint Anti Rate-Limit
- **63 Endpoint Gratis Tanpa Key** dan **9 Endpoint Server Key** dalam 11 kategori: `Anime`, `Tools`, `Canvas`, `AI`, `Random`, `Search`, `Downloader`, `Islami`, `SMM`, `Info`, dan `Berita`.
- Mendukung output **JSON** maupun media biner (**gambar, video MP4, audio MP3**) dengan preview & tombol unduh.
- **Pengecekan `Cek Semua Endpoint` diperbaiki:** Berjalan **berurutan (`concurrency = 1`)** dengan jeda aman **`350ms`** antar request dan **auto-retry 1x bila terkena HTTP `429`** sehingga tidak lagi memicu banjir rate-limit palsu.
  - Default parameter untuk `/api/igstories/` (`instagram`) dan `/api/stalkertwiter` (`nasa`) sudah dilengkapi.
  - Catatan: beberapa endpoint pihak ketiga (seperti AI eksternal tertentu atau scraper tertentu) bisa tetap berstatus `ERROR` bila server upstream pihak ketiga sedang gangguan/lambat.
- Generator kode siap salin: `cURL`, `JavaScript fetch`, `Python requests`, dan `PHP cURL`.

### 10. Profil Developer & Halaman About
- Profil **Wahyu Ramadhan** (`@WahyuDevWeb`) dengan avatar, lencana terverifikasi biru, dan tautan ke Email, Telegram, TikTok, YouTube, GitHub, serta Saluran WhatsApp Resmi.

---

## Teknologi yang Digunakan

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend:** Express.js (full-stack lokal & serverless adapter untuk Vercel)
- **Database & Autentikasi:** Firebase Authentication + Cloud Firestore + penyimpanan atomik JSON + HMAC-signed `HttpOnly` cookie vault (`gh_vault`) + persistent client token (`gh_token`)
- **Email OTP:** Nodemailer (SMTP) & Resend REST API

---

## Struktur Proyek

```text
├── api/
│   └── index.ts                    # Serverless entry point Vercel (/api/*)
├── server/
│   └── app.ts                      # Express API, OTP, Vault, Admin, Global Key, Limit, Chat, Notif, Proxy
├── server.ts                       # Entry point lokal dev/prod (Express + Vite)
├── src/
│   ├── assets/images/              # Artwork cover Japanese Manga & fallback avatar
│   ├── components/
│   │   ├── AboutDeveloperSection.tsx
│   │   ├── AdminDashboardView.tsx  # Control Panel Owner (limit server, key global, user, notif)
│   │   ├── ApiDocsView.tsx         # Dokumentasi 72 endpoint, Bot Key, Limit & Check All anti-429
│   │   ├── AuthGate.tsx            # Cover Tankōbon, Daftar OTP, Login (ikon mata), Reset
│   │   ├── ChannelJoinGate.tsx     # Popup wajib gabung Saluran WhatsApp resmi
│   │   ├── DeleteAccountModal.tsx  # Konfirmasi hapus akun permanen (ketik HAPUS)
│   │   ├── ErrorBoundary.tsx
│   │   ├── LiveChatDrawer.tsx      # Live Chat User ↔ Admin dengan daftar thread & +Limit
│   │   ├── NotificationBell.tsx    # Ikon lonceng, izin Notification API & inbox notifikasi
│   │   ├── ToolRunnerModal.tsx     # Eksekusi endpoint JSON/media, limit badge & kode bot
│   │   ├── TopUpLimitModal.tsx     # Saldo limit & formulir request TopUp ke Admin
│   │   └── VideoBackground.tsx     # Latar tema Manga
│   ├── data/
│   │   ├── developer.ts            # Profil, avatar & tautan resmi Wahyu Ramadhan
│   │   ├── nexaEndpoints.ts        # Katalog 72 endpoint tersinkronisasi
│   │   └── toolsCatalog.ts         # Mapper katalog & 11 kategori tools
│   ├── App.tsx                     # Sesi persisten Desktop-mode, top bar, poller notif, nav & modals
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
| `GET /api/auth/status` | Publik | Status penyedia email OTP, Firebase, default key & total endpoint |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit (daftar / reset password) + cek duplikat akun |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP, simpan password `scrypt`, buat sesi & `gh_vault` |
| `POST /api/auth/login` | Publik | Login email+password (termasuk login langsung Admin via `ADMIN_PASSWORD`) |
| `POST /api/auth/logout` | Sesi | Hapus cookie sesi & tandai offline (data akun & `gh_vault` tetap aman) |
| `GET /api/auth/me` | Wajib | Info akun aktif, role, limit, status channel, API Key & presence |
| `POST /api/auth/channel-joined` | Wajib | Simpan status bergabung ke Saluran WhatsApp |
| `POST /api/auth/regenerate-key` | Wajib | Rotasi API Key Bot pribadi (`glx_...`) |
| `DELETE /api/auth/account` | Wajib | Hapus akun permanen sampai akar (disk, `gh_vault`, revoke key) |
| `POST /api/presence/heartbeat` | Wajib | Perbarui status online pengguna terdaftar |
| `POST /api/presence/offline` | Cookie | Tandai offline seketika saat tab ditutup (`sendBeacon`) |
| `GET /api/presence/stats` | Wajib | Jumlah pengguna online & total terdaftar |
| `GET /api/nexa/catalog` | Publik | Daftar 72 endpoint & 11 kategori |
| `POST /api/nexa/test-key` | Wajib | Uji validitas API Key cepat multi-fallback (0 kuota) |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy endpoint allowlist (pakai global default key; potong 1 limit kecuali `probe=1` / Admin) |
| `POST /api/limits/request-topup` | Wajib | Kirim permintaan TopUp Limit user ke Admin & Live Chat |
| `GET /api/chat/threads` | **Admin** | Daftar seluruh thread chat user beserta jumlah unread & sisa limit |
| `GET /api/chat/messages` | Wajib | Ambil riwayat chat (user: miliknya sendiri; admin: per `userEmail`) |
| `POST /api/chat/messages` | Wajib | Kirim pesan Live Chat & picu notifikasi ke penerima |
| `GET /api/notifications` | Wajib | Ambil daftar notifikasi + `unreadCount` & `unreadChatCount` |
| `POST /api/notifications/read` | Wajib | Tandai satu atau semua notifikasi sudah dibaca |
| `GET /api/admin/overview` | **Admin** | Statistik limit real-time server/web, global config & daftar semua user |
| `POST /api/admin/global-config` | **Admin** | Simpan API Key Default Global, total/tambah limit server & limit user baru |
| `POST /api/admin/users/limit` | **Admin** | Tambah/set limit user (otomatis kirim notif & chat pembelian berhasil) |
| `POST /api/admin/users/notify` | **Admin** | Kirim notifikasi individual atau broadcast (`email: "all"`) |
| `DELETE /api/admin/users/:email` | **Admin** | Hapus akun user non-admin secara permanen |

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
| `SESSION_SECRET` | **Sangat Wajib di Vercel** | Secret acak panjang (min 32 karakter) agar cookie sesi, `gh_vault`, dan API key bot valid lintas cold start serverless. |
| `ADMIN_EMAIL` | Direkomendasikan | Email pemilik/Admin (default: `wahyuramadhandev@gmail.com`). |
| `ADMIN_PASSWORD` | Opsional (Untuk login email+pw Admin) | Password login langsung Admin tanpa perlu daftar. (Alternatif: langsung login memakai tombol **Lanjutkan dengan Google** menggunakan `ADMIN_EMAIL`). |
| `NEXA_API_KEY` | Opsional | API Key Default awal server (juga dapat diatur/diubah kapan saja langsung melalui **Admin Panel**). |
| `APP_URL` | Opsional | URL publik aplikasi Anda setelah deploy (misal `https://galaxyhub-tools-api.vercel.app`). |
| `RESEND_API_KEY` | Opsi Email 1 | Kunci API dari [resend.com](https://resend.com) untuk mengirim OTP email asli. |
| `EMAIL_FROM` | Opsi Email 1 | Alamat pengirim Resend, contoh: `GalaxyHub <onboarding@resend.dev>`. |
| `SMTP_HOST` | Opsi Email 2 | Host SMTP, contoh Gmail: `smtp.gmail.com`. |
| `SMTP_PORT` | Opsi Email 2 | Port SMTP (`465` SSL/TLS atau `587` STARTTLS). |
| `SMTP_USER` | Opsi Email 2 | Alamat email pengirim SMTP. |
| `SMTP_PASS` | Opsi Email 2 | **App Password** email (wajib App Password jika menggunakan Gmail). |
| `SMTP_FROM` | Opsi Email 2 | Nama & email pengirim, contoh: `"GalaxyHub" <emailkamu@gmail.com>`. |

---

## Panduan Deploy ke GitHub & Vercel

1. **Push kode ke GitHub**
   ```bash
   git add .
   git commit -m "Add Admin Panel, Global Default API Key, Limits, Live Chat, Notifications & Desktop-mode persistence"
   git push origin main
   ```
   > File `.gitignore` sudah menggunakan `/data/` (root-anchored) sehingga folder `src/data/` selalu ikut terkirim ke GitHub dan terbaca saat build Vercel.

2. **Deploy di Vercel**
   - Import repository `GalaxyHub-Tools-API` di [vercel.com](https://vercel.com).
   - Pastikan **Framework Preset** adalah `Vite` (`vercel.json` otomatis mengarahkan `/api/*` ke `/api/index.ts`).
   - Isi environment variables (`SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `NEXA_API_KEY`, dan `RESEND_API_KEY` / `SMTP_*`), lalu klik **Deploy**.

3. **Authorized Domains Firebase Auth**
   - Buka **Firebase Console → Authentication → Settings → Authorized domains**.
   - Tambahkan domain Vercel Anda agar **Lanjutkan dengan Google** berjalan lancar (termasuk login instan Admin `wahyuramadhandev@gmail.com`).

---

## Catatan Keamanan

- Jangan pernah commit file `.env` atau membagikan API key / `SESSION_SECRET` / `ADMIN_PASSWORD` / App Password ke repository publik.
- Seluruh cookie autentikasi (`gh_session`) dan vault akun (`gh_vault`) menggunakan tanda tangan **HMAC-SHA256**, `HttpOnly`, `Secure`, `SameSite=None; Partitioned`, serta perbandingan `timingSafeEqual`.
- Password pengguna di-hash menggunakan **`scrypt`** dengan salt acak per pengguna (tidak pernah disimpan atau ditampilkan dalam bentuk teks biasa).
- Endpoint `/api/admin/*` dilindungi middleware ganda (`requireAuth` + `requireAdmin`) yang memverifikasi role Admin di sisi server.
- Proxy endpoint menggunakan **allowlist ketat** untuk mencegah SSRF / open proxy.
- Mode **Cek Semua Endpoint (`probe=1`)** berjalan berurutan dan tidak mengirim parameter aksi maupun memotong saldo limit pengguna.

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
