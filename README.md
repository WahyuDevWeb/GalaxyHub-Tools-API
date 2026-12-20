<div align="center">

# GALAXYHUB

**Portal REST API Gratis, Pustaka Code Snippet, & Playground Bot dalam Satu Workspace.**

[![React 19](https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0A0A0A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-API_Gateway-0A0A0A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Drizzle_ORM-D61F26?style=flat-square&logo=postgresql&logoColor=white)](https://orm.drizzle.team)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0A0A0A?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_%26_Admin-0A0A0A?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)

<br />

**62 Endpoint REST API Gratis** &nbsp;&middot;&nbsp; **215+ Code Snippet Siap Salin** &nbsp;&middot;&nbsp; **10 Kategori Aktif** &nbsp;&middot;&nbsp; **Database Permanen PostgreSQL**

[Fitur](#fitur-utama) &nbsp;&middot;&nbsp; [Arsitektur](#arsitektur-sistem) &nbsp;&middot;&nbsp; [API Backend](#referensi-api-backend) &nbsp;&middot;&nbsp; [Instalasi](#menjalankan-secara-lokal) &nbsp;&middot;&nbsp; [Deploy](#deploy-ke-github--vercel) &nbsp;&middot;&nbsp; [Keamanan](#keamanan)

</div>

---

## Tentang GalaxyHub

**GalaxyHub Tools & API** adalah platform developer yang menyatukan pengujian endpoint REST API gratis, pustaka snippet JavaScript/Node.js siap pakai, generator kode bot (`cURL`, `fetch`, `Python`, `PHP`), live chat user-admin, dan notifikasi real-time dalam satu antarmuka editorial yang bersih dan cepat.

Dibangun dan dirawat oleh **Wahyu Ramadhan** ([@WahyuDevWeb](https://t.me/WahyuDevWeb)).

---

## Fitur Utama

| Modul | Ringkasan |
| :--- | :--- |
| **Katalog 62 REST API Gratis** | Seluruh endpoint yang membutuhkan API key berbayar sudah disaring keluar. Tersedia dalam 10 kategori: `Tools`, `Downloader`, `Anime`, `Canvas`, `Random`, `Search`, `Berita`, `Info`, `Islami`, dan `Uploader`. |
| **Pustaka 215+ Code Snippets** | Menggabungkan 2 pustaka kode gratis (`Pustaka A` dan `Pustaka B`) dengan pencarian instan, filter sumber & kategori, pratinjau kode monospace, tombol **Salin**, dan **Unduh `.js`**. |
| **Cek Semua Endpoint Anti-429** | Pengujian massal berjalan berurutan (`concurrency = 1`) dengan jeda aman `350ms` dan retry otomatis `1x` saat rate-limit agar hasil akurat. |
| **Penyimpanan Permanen PostgreSQL** | Akun pengguna, riwayat Live Chat, notifikasi, dan konfigurasi pemilik tersimpan aman di PostgreSQL (`Cloud SQL + Drizzle ORM`). Data tidak hilang saat logout, restart server, maupun ganti Mode Desktop ON/OFF. |
| **Entry Screen & About Monograph** | Halaman masuk dengan ilustrasi komik Manga dinamis developer coding serta halaman About bergaya *Studio Monograph*. |
| **Autentikasi Berlapis** | Login Google via **Firebase Auth** (diverifikasi kriptografis di server via `firebase-admin`), daftar OTP email, reset password, tombol ikon mata pada seluruh input password, dan proteksi anti-spam OTP. |
| **Admin Panel Pemilik** | Statistik user online & terdaftar real-time, daftar lengkap pengguna, kirim notifikasi individual/broadcast, pintasan Live Chat, dan hapus akun permanen. |
| **Live Chat & Notifikasi Browser** | Chat dua arah user ↔ Admin secara real-time ditambah lonceng notifikasi yang meminta izin `Notification API` browser secara otomatis saat diklik. |
| **Gerbang Saluran WhatsApp** | Undangan 2 langkah setelah login untuk bergabung ke Saluran WhatsApp Resmi (status tersimpan permanen di database; Admin bebas akses langsung). |

---

## Arsitektur Sistem

```text
+-------------------------------------------------------------------+
|                     Browser Client (React 19)                     |
|  AuthGate  |  Tools Catalog  |  Snippets  |  API Docs  |  Admin   |
+-------------------------------+-----------------------------------+
                                | HTTPS / Cookie HttpOnly / Bearer
                                v
+-------------------------------------------------------------------+
|                Express API Gateway (server/app.ts)                |
|  • Firebase Admin ID Token Verifier   • Scrypt Password Hashing   |
|  • Strict Allowlist API Proxy         • Slug-Validated Snippets   |
|  • HMAC Session & Vault Cookies       • Lazy PostgreSQL Hydration |
+-----------+-----------------------+-----------------------+-------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +------------------+ +--------------------+
|  Cloud SQL PostgreSQL | | 3 Sumber Gratis  | |   Firebase Auth    |
|  • users              | | • 62 REST API    | |   & Cloud          |
|  • chat_messages      | | • Pustaka A (30) | |   Firestore        |
|  • notifications      | | • Pustaka B (185)| |   (Google Login)   |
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

## Struktur Proyek

```text
├── api/
│   └── index.ts                      # Adapter serverless Vercel (/api/*)
├── server/
│   └── app.ts                        # Express API Gateway, Auth, Proxy, Snippets, Admin, Chat
├── server.ts                         # Entry point lokal dev & produksi
├── src/
│   ├── assets/images/                # Fotografi hero coding & artwork studio monograph
│   ├── db/
│   │   ├── drizzle.config.ts         # Konfigurasi Drizzle Kit (PostgreSQL Unix socket)
│   │   ├── index.ts                  # Pool koneksi lazy PostgreSQL (Object Method)
│   │   ├── schema.ts                 # Definisi 4 tabel PostgreSQL
│   │   └── users.ts                  # Query helper terparameterisasi + two-layer errors
│   ├── lib/
│   │   └── firebase-admin.ts         # Verifikasi kriptografis Firebase ID Token
│   ├── components/
│   │   ├── AuthGate.tsx              # Entry screen sinematik, Login, OTP, Reset, Admin Claim
│   │   ├── AboutDeveloperSection.tsx # Profil developer bergaya Studio Monograph
│   │   ├── AdminDashboardView.tsx    # Panel kendali Admin pemilik website
│   │   ├── ApiDocsView.tsx           # Dokumentasi 62 endpoint, Bot Key & Check All anti-429
│   │   ├── CodeSnippetsView.tsx      # Pustaka gabungan 215+ code snippet gratis
│   │   ├── ToolRunnerModal.tsx       # Eksekusi endpoint JSON/media & generator kode bot
│   │   ├── LiveChatDrawer.tsx        # Panel Live Chat user ↔ Admin
│   │   ├── NotificationBell.tsx      # Lonceng notifikasi & izin browser Notification API
│   │   ├── ChannelJoinGate.tsx       # Gerbang undangan Saluran WhatsApp Resmi
│   │   └── DeleteAccountModal.tsx    # Konfirmasi hapus akun permanen (ketik HAPUS)
│   ├── data/
│   │   ├── developer.ts              # Profil, aset gambar & tautan sosial resmi
│   │   ├── nexaEndpoints.ts          # 62 definisi endpoint REST API gratis
│   │   └── toolsCatalog.ts           # Mapper katalog & 10 kategori tools
│   ├── App.tsx                       # Shell aplikasi, sesi persisten & navigasi
│   └── firebase.ts                   # Client SDK Firebase Auth & Firestore
├── .env.example                      # Template environment variables (tanpa rahasia)
├── vercel.json                       # Routing build & API Vercel
└── package.json
```

---

## Referensi API Backend

### Autentikasi & Akun
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Status penyedia OTP, Firebase, database, & jumlah endpoint gratis |
| `POST /api/auth/send-otp` | Publik | Kirim OTP 6 digit untuk daftar akun baru atau reset password |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP, hash password `scrypt`, simpan permanen ke PostgreSQL |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pemilik pertama kali (terkunci otomatis setelah dipakai) |
| `POST /api/auth/login` | Publik | Login email + password (termasuk Admin via `ADMIN_PASSWORD` / hash ter-claim) |
| `POST /api/auth/logout` | Sesi | Hapus sesi sementara tanpa menghapus data akun |
| `GET /api/auth/me` | Wajib | Profil akun aktif, peran, Bot Key, & statistik pengguna online |
| `POST /api/auth/channel-joined` | Wajib | Simpan status bergabung Saluran WhatsApp Resmi |
| `POST /api/auth/regenerate-key` | Wajib | Rotasi API Key Bot pribadi (`glx_...`) |
| `DELETE /api/auth/account` | Wajib | Hapus akun sendiri secara permanen dari PostgreSQL (`confirm: "HAPUS"`) |

### Tools, Snippets, & Presence
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/nexa/catalog` | Publik | Daftar 62 REST API gratis & 10 kategori |
| `GET/POST /api/nexa/proxy` | Wajib | Proxy allowlist endpoint gratis |
| `GET /api/snippets/catalog` | Wajib | Katalog gabungan 215+ code snippet gratis (cache 5 menit) |
| `GET /api/snippets/detail` | Wajib | Isi kode snippet berdasarkan `source` (`s1`\|`s2`) & `slug` tervalidasi |
| `POST /api/presence/heartbeat` | Wajib | Perbarui status online pengguna terdaftar |
| `POST /api/presence/offline` | Cookie | Tandai offline instan saat tab ditutup (`sendBeacon`) |

### Live Chat, Notifikasi, & Admin
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/chat/threads` | **Admin** | Daftar seluruh thread chat user beserta jumlah unread |
| `GET /api/chat/messages` | Wajib | Ambil riwayat chat (otomatis menandai sudah dibaca) |
| `POST /api/chat/messages` | Wajib | Kirim pesan Live Chat & picu notifikasi |
| `GET /api/notifications` | Wajib | Daftar notifikasi + `unreadCount` & `unreadChatCount` |
| `POST /api/notifications/read` | Wajib | Tandai notifikasi sudah dibaca |
| `GET /api/admin/overview` | **Admin** | Ringkasan user online/terdaftar & daftar seluruh akun |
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
2. Import project di [vercel.com](https://vercel.com) dengan Framework Preset **Vite** (`vercel.json` otomatis mengarahkan `/api/*` ke `/api/index.ts`).
3. Tambahkan environment variables yang dibutuhkan di **Vercel → Settings → Environment Variables** (`SESSION_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `RESEND_API_KEY` / `SMTP_*`, serta kredensial `SQL_*` PostgreSQL Anda).
   > **Penting:** Seluruh 62 REST API gratis dan 215+ Code Snippets langsung berjalan tanpa perlu API key eksternal. **Jangan pernah mengisi password atau API key asli ke dalam `.env.example`** karena file tersebut dipublikasikan di GitHub.
4. Tambahkan domain Vercel Anda pada **Firebase Console → Authentication → Settings → Authorized domains** agar tombol **Lanjutkan dengan Google** bekerja mulus.

---

## Keamanan

- Seluruh password di-hash satu arah menggunakan **`scrypt`** dengan salt acak per pengguna — tidak pernah disimpan atau ditampilkan dalam bentuk teks biasa.
- Login Admin mendukung **Google Sign-In (`ADMIN_EMAIL`)**, environment variable **`ADMIN_PASSWORD`**, atau **aktivasi satu kali (`POST /api/auth/admin-claim`)** yang otomatis terkunci permanen setelah disimpan di PostgreSQL.
- Seluruh query PostgreSQL menggunakan **Drizzle ORM terparameterisasi** untuk mencegah injeksi SQL.
- Cookie sesi (`gh_session`) dan vault akun (`gh_vault`) ditandatangani dengan **HMAC-SHA256**, `HttpOnly`, `Secure`, `SameSite=None; Partitioned`, serta validasi `timingSafeEqual`.
- Rute proxy API dan pengambilan snippet dilindungi **allowlist ketat** serta regex slug (`^[a-zA-Z0-9._-]+$`).

---

<div align="center">

### Developer & Kontak

**Wahyu Ramadhan** (`@WahyuDevWeb`) · *Full-Stack Web & API Developer*

[![Telegram](https://img.shields.io/badge/Telegram-@WahyuDevWeb-0A0A0A?style=flat-square&logo=telegram&logoColor=white)](https://t.me/WahyuDevWeb)
[![GitHub](https://img.shields.io/badge/GitHub-@WahyuDevWeb-0A0A0A?style=flat-square&logo=github&logoColor=white)](https://github.com/WahyuDevWeb)
[![YouTube](https://img.shields.io/badge/YouTube-@wahyudevweb-D61F26?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@wahyudevweb)
[![TikTok](https://img.shields.io/badge/TikTok-@wahyudevweb-0A0A0A?style=flat-square&logo=tiktok&logoColor=white)](https://www.tiktok.com/@wahyudevweb)
[![Email](https://img.shields.io/badge/Email-wahyuramadhandev@gmail.com-0A0A0A?style=flat-square&logo=gmail&logoColor=white)](mailto:wahyuramadhandev@gmail.com)

[Gabung Saluran WhatsApp Resmi](https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c)

<sub>&copy; 2026 Wahyu Ramadhan &middot; GalaxyHub Tools &amp; API</sub>

</div>
