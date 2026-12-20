# GalaxyHub Tools & API

Portal tools digital, dokumentasi **62 REST API Gratis**, dan perpustakaan **215+ Code Snippet Gratis** bergaya **Japanese Manga (Ink-on-Newsprint)** dengan penyimpanan permanen **PostgreSQL (Cloud SQL + Drizzle ORM)**, desain baru **Entry Screen Developer Coding**, **Studio Monograph About Developer**, **Admin Panel**, **Live Chat User ↔ Admin**, **Notifikasi Real-Time + Izin Notifikasi Browser**, serta sesi persisten anti-logout saat ganti Mode Desktop/Mobile.

Dikembangkan oleh **Wahyu Ramadhan** (`@WahyuDevWeb`).

---

## Fitur Utama

### 1. Penyimpanan Permanen PostgreSQL (Cloud SQL + Drizzle ORM)
- Seluruh akun user, hash password **`scrypt`**, status saluran WhatsApp, statistik request, riwayat **Live Chat**, dan **Notifikasi** disimpan permanen di database **PostgreSQL** (`users`, `chat_messages`, `notifications`, `app_settings`).
- Data tidak akan pernah hilang saat restart server, logout, atau toggle Mode Desktop ON/OFF — hanya terhapus bila pemilik akun menghapus permanen (`HAPUS`) atau dihapus oleh **Admin**.

### 2. Integrasi 3 Sumber Gratis Sekaligus
1. **62 Endpoint REST API Gratis** (`needKey: false`) dalam **10 kategori**: `Tools`, `Downloader`, `Anime`, `Canvas`, `Random`, `Search`, `Berita`, `Info`, `Islami`, dan `Uploader`.
2. **Pustaka Code Snippet A** — 30 snippet bot/web gratis yang diparsing langsung di sisi server dengan cache 5 menit.
3. **Pustaka Code Snippet B** — 185 snippet Node.js/JS gratis melalui API JSON terpadu dengan cache 5 menit.
- Halaman **Snippets** menggabungkan **215+ kode gratis** dengan pencarian instan, filter sumber & kategori, penampil kode syntax monospace, tombol **Salin Kode**, dan **Unduh `.js`**.

### 3. Desain Baru Cover Masuk (Developer Coding Hero)
- Tampilan awal masuk web dirombak penuh menjadi split-screen editorial modern:
  - Sisi kiri menampilkan ilustrasi Manga eksklusif **developer sedang coding di malam hari** (`manga_coder_hero`) dengan nuansa tinta hitam dan aksen merah.
  - Sisi kanan menampilkan headline ringkas **`Bangun Lebih Cepat.`**, tombol **Masuk Akun**, **Daftar Akun Baru**, **Lanjutkan dengan Google**, serta ringkasan **62 API Gratis · 215+ Code Snippet · 10 Kategori**.
  - Seluruh kolom password dilengkapi **tombol ikon mata**.

### 4. Desain Baru Halaman About / Developer (Studio Monograph)
- Halaman **About** dirancang ulang dengan banner ilustrasi meja kerja malam Tokyo (`manga_creator_desk`), layout asimetris 12 kolom dengan lencana terverifikasi biru, daftar kapabilitas bersih, dan buku kontak monokrom ke Email, Telegram, TikTok, YouTube, GitHub, serta Saluran WhatsApp Resmi.

### 5. Sesi Anti-Logout Saat Mode Desktop ON/OFF & Akun Anti-Hilang
- Token sesi tervalidasi via `Authorization: Bearer` + signed `HttpOnly` cookie sehingga toggle Mode Desktop ON/OFF atau reload halaman tidak mengeluarkan akun.
- **Anti-Spam OTP & Proteksi Akun:** Deteksi duplikat email (`409 ACCOUNT_EXISTS`), jeda kirim ulang 60 detik, batas per jam per email/IP, batas 5 percobaan salah, honeypot anti-bot, dan hashing password **`scrypt`** dengan salt acak per pengguna.
- Verifikasi token Google dilakukan secara kriptografis di sisi server menggunakan **`firebase-admin`**.

### 6. Admin Panel & Pemilik Website
- Pemilik website (`wahyuramadhandev@gmail.com`) dapat masuk via **Lanjutkan dengan Google** atau **Email + Password** menggunakan variabel environment server **`ADMIN_EMAIL`** dan **`ADMIN_PASSWORD`** (tidak ada password sensitif di-hardcode di kode).
- Fitur di tab **Admin**:
  - Statistik ringkas real-time pengguna terdaftar, pengguna online, dan pesan masuk.
  - Daftar lengkap user (nama, email, metode login, status keamanan password, jumlah request, status saluran WhatsApp, indikator online).
  - **Kirim Notifikasi** ke user tertentu maupun **Broadcast Semua User**.
  - Pintasan **Chat** langsung ke user dan hapus akun user non-admin secara permanen.

> **Catatan Keamanan Password User:** Password pengguna disimpan menggunakan hash satu arah **`scrypt`** sehingga **tidak pernah ditampilkan dalam bentuk teks biasa** di mana pun, termasuk di Admin Panel.

### 7. Live Chat User ↔ Admin & Notifikasi Real-Time
- **Tombol Mengambang Live Chat** di pojok kanan bawah dengan badge unread.
- **User View:** Kirim pesan langsung ke Admin dengan tombol cepat **`Lapor Endpoint Error`** dan **`Request Tools Baru`**.
- **Admin View:** Daftar seluruh thread chat user lengkap dengan indikator pesan belum dibaca.
- **Ikon Lonceng Notifikasi (`NotificationBell`):** Klik untuk melihat notifikasi & meminta **izin notifikasi perangkat/browser (`Notification.requestPermission()`)** sehingga balasan chat maupun pengumuman otomatis muncul di browser.

### 8. Popup Wajib Gabung Saluran WhatsApp Resmi & Bar Online Teratas
- Bilah hitam tipis paling atas selalu menampilkan jumlah **Pengguna Online / Total Terdaftar**, status **`GRATIS · TANPA BATAS`**, dan identitas akun yang sedang login.
- Setelah login, user biasa melewati popup undangan 2 langkah untuk bergabung ke **Saluran WhatsApp Resmi** (`https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c`). Status tersimpan permanen (Admin bebas akses langsung).

### 9. Cek Semua Endpoint Anti Rate-Limit & Generator Kode Bot
- Di halaman **API Docs**, pengguna dapat menyalin atau merotasi **Bot Key pribadi (`glx_...`)** dan menjalankan **`Cek Semua Endpoint`**.
- Pengecekan berjalan **berurutan (`concurrency = 1`)** dengan jeda aman **`350ms`** antar request dan **auto-retry 1x bila terkena HTTP `429`** agar tidak memicu rate-limit palsu.
- Mendukung output **JSON** maupun media biner (**gambar, video MP4, audio MP3**) serta generator kode siap salin (`cURL`, `JavaScript fetch`, `Python requests`, `PHP cURL`).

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
│   └── app.ts                      # Express API, OTP, Vault, Admin, Chat, Notif, API Proxy & Snippets
├── server.ts                       # Entry point lokal dev/prod (Express + Vite)
├── src/
│   ├── assets/images/              # Artwork cover Manga Tankōbon & Studio Monograph
│   ├── components/
│   │   ├── AboutDeveloperSection.tsx # Profil Developer bergaya Studio Monograph
│   │   ├── AdminDashboardView.tsx    # Panel Admin (user list, online dot, broadcast notif, chat)
│   │   ├── ApiDocsView.tsx           # Dokumentasi 62 API Gratis, Bot Key & Check All anti-429
│   │   ├── AuthGate.tsx              # Cover Tankōbon Spread, Daftar OTP, Login (ikon mata), Reset
│   │   ├── ChannelJoinGate.tsx       # Popup wajib gabung Saluran WhatsApp resmi
│   │   ├── CodeSnippetsView.tsx      # Pustaka 215+ Code Snippet gratis (Pustaka A & B)
│   │   ├── DeleteAccountModal.tsx    # Konfirmasi hapus akun permanen (ketik HAPUS)
│   │   ├── ErrorBoundary.tsx
│   │   ├── LiveChatDrawer.tsx        # Live Chat User ↔ Admin (lapor error / request tools)
│   │   ├── NotificationBell.tsx      # Ikon lonceng, izin Notification API & inbox notifikasi
│   │   ├── ToolRunnerModal.tsx       # Eksekusi endpoint JSON/media gratis & kode bot
│   │   └── VideoBackground.tsx       # Latar tema Manga
│   ├── data/
│   │   ├── developer.ts              # Profil, aset ilustrasi, avatar & tautan resmi
│   │   ├── nexaEndpoints.ts          # Katalog 62 REST API gratis (needKey === false)
│   │   └── toolsCatalog.ts           # Mapper katalog & 10 kategori tools gratis
│   ├── App.tsx                       # Sesi persisten Desktop-mode, top bar, poller notif & navigasi
│   ├── firebase.ts                   # Integrasi Firebase Auth & Cloud Firestore
│   ├── index.css                     # Tema Japanese Manga (Ink-on-Newsprint)
│   └── main.tsx                      # Root mount + ErrorBoundary
├── firebase-applet-config.json       # Konfigurasi klien Firebase
├── firebase-blueprint.json           # Blueprint skema Firestore
├── firestore.rules                   # Aturan keamanan Firestore (owner-only)
├── vercel.json                       # Konfigurasi rewrite & build Vercel
├── .env.example                      # Template environment variables
├── .gitignore                        # Mengabaikan /data/ root (tetap melacak src/data/)
└── package.json
```

---

## Ringkasan Endpoint Backend (`/api/*`)

| Method & Path | Autentikasi | Fungsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status penyedia email OTP, Firebase & total 62 endpoint gratis |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit (daftar / reset password) + cek duplikat akun |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP, simpan password `scrypt`, buat sesi & `gh_vault` |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pertama kali (tersimpan terenkripsi `scrypt` di PostgreSQL; otomatis terkunci setelah dipakai atau jika `ADMIN_PASSWORD` diisi) |
| `POST /api/auth/login` | Publik | Login email+password (termasuk login Admin via `ADMIN_PASSWORD` atau hash ter-claim) |
| `POST /api/auth/logout` | Sesi | Hapus cookie sesi & tandai offline (data akun & `gh_vault` tetap aman) |
| `GET /api/auth/me` | Wajib | Info akun aktif, role, status channel, API Key bot & presence |
| `POST /api/auth/channel-joined` | Wajib | Simpan status bergabung ke Saluran WhatsApp |
| `POST /api/auth/regenerate-key` | Wajib | Rotasi API Key Bot pribadi (`glx_...`) |
| `DELETE /api/auth/account` | Wajib | Hapus akun permanen (disk, `gh_vault`, revoke key) |
| `POST /api/presence/heartbeat` | Wajib | Perbarui status online pengguna terdaftar |
| `POST /api/presence/offline` | Cookie | Tandai offline seketika saat tab ditutup (`sendBeacon`) |
| `GET /api/presence/stats` | Wajib | Jumlah pengguna online & total terdaftar |
| `GET /api/nexa/catalog` | Publik | Daftar 62 endpoint REST API gratis & 10 kategori |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy endpoint allowlist gratis tanpa potongan kuota/limit |
| `GET /api/snippets/catalog` | Wajib | Katalog gabungan ~215 code snippet gratis (`Pustaka A` & `Pustaka B`) |
| `GET /api/snippets/detail` | Wajib | Ambil isi kode snippet berdasarkan `source` (`s1`\|`s2`) dan `slug` tervalidasi |
| `GET /api/chat/threads` | **Admin** | Daftar seluruh thread chat user beserta jumlah unread |
| `GET /api/chat/messages` | Wajib | Ambil riwayat chat (user: miliknya sendiri; admin: per `userEmail`) |
| `POST /api/chat/messages` | Wajib | Kirim pesan Live Chat & picu notifikasi ke penerima |
| `GET /api/notifications` | Wajib | Ambil daftar notifikasi + `unreadCount` & `unreadChatCount` |
| `POST /api/notifications/read` | Wajib | Tandai satu atau semua notifikasi sudah dibaca |
| `GET /api/admin/overview` | **Admin** | Statistik user online/terdaftar & daftar seluruh akun |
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
| `ADMIN_PASSWORD` | Opsional | Password login langsung Admin tanpa perlu daftar. (Alternatif: langsung login memakai **Lanjutkan dengan Google** menggunakan `ADMIN_EMAIL`). |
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
   git commit -m "Free 3-source edition: 62 free APIs, 215+ code snippets, remove TopUp, redesign Auth & About"
   git push origin main
   ```
   > File `.gitignore` sudah menggunakan `/data/` (root-anchored) sehingga folder `src/data/` selalu ikut terkirim ke GitHub dan terbaca saat build Vercel.

2. **Deploy di Vercel**
   - Import repository `GalaxyHub-Tools-API` di [vercel.com](https://vercel.com).
   - Pastikan **Framework Preset** adalah `Vite` (`vercel.json` otomatis mengarahkan `/api/*` ke `/api/index.ts`).
   - Isi environment variables (`SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, dan `RESEND_API_KEY` / `SMTP_*`), lalu klik **Deploy**.

3. **Authorized Domains Firebase Auth**
   - Buka **Firebase Console → Authentication → Settings → Authorized domains**.
   - Tambahkan domain Vercel Anda agar **Lanjutkan dengan Google** berjalan lancar.

---

## Catatan Keamanan

- Jangan pernah commit file `.env` atau membagikan `SESSION_SECRET`, `ADMIN_PASSWORD`, atau App Password ke repository publik.
- Seluruh cookie autentikasi (`gh_session`) dan vault akun (`gh_vault`) menggunakan tanda tangan **HMAC-SHA256**, `HttpOnly`, `Secure`, `SameSite=None; Partitioned`, serta perbandingan `timingSafeEqual`.
- Password pengguna di-hash menggunakan **`scrypt`** dengan salt acak per pengguna (tidak pernah disimpan atau ditampilkan dalam bentuk teks biasa).
- Endpoint `/api/admin/*` dilindungi middleware ganda (`requireAuth` + `requireAdmin`) yang memverifikasi role Admin di sisi server.
- Proxy endpoint dan `/api/snippets/detail` menggunakan **allowlist ketat** serta validasi regex `slug` (`^[a-zA-Z0-9._-]+$`) untuk mencegah SSRF / path traversal.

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
