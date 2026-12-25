<div align="center">

# GALAXYHUB

**Portal 154 Endpoint REST API (`api.nexadev.my.id`), Sinkronisasi Kuota Real-Time, PWA Installable, dan Cek Update Akurat dalam Tema Manga Jepang Penuh.**

[![React 19](https://img.shields.io/badge/React-19-0A0A0A?style=flat-square&logo=react&logoColor=white)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-0A0A0A?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Express](https://img.shields.io/badge/Express-API_Gateway-0A0A0A?style=flat-square&logo=express&logoColor=white)](https://expressjs.com)
[![Cloudflare D1](https://img.shields.io/badge/Cloudflare_D1-SQLite_Database-D61F26?style=flat-square&logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/d1/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-0A0A0A?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase Auth](https://img.shields.io/badge/Firebase-Auth_%26_Admin-0A0A0A?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com)
[![PWA Ready](https://img.shields.io/badge/PWA-WebAPK_Ready-D61F26?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

<br />

**154 Endpoint Aktif** &nbsp;&middot;&nbsp; **13 Kategori** &nbsp;&middot;&nbsp; **Database Tunggal Cloudflare D1** &nbsp;&middot;&nbsp; **OTP Gmail SMTP Gratis** &nbsp;&middot;&nbsp; **PWA / WebAPK**

[Fitur](#fitur-utama) &nbsp;&middot;&nbsp; [Panduan `.env` Lengkap](#panduan-lengkap-environment-variables-14-variabel-inti) &nbsp;&middot;&nbsp; [Arsitektur](#arsitektur-sistem) &nbsp;&middot;&nbsp; [API Backend](#referensi-api-backend) &nbsp;&middot;&nbsp; [Lokal](#menjalankan-secara-lokal) &nbsp;&middot;&nbsp; [Deploy Vercel](#deploy-ke-github--vercel)

</div>

---

## Tentang GalaxyHub

**GalaxyHub Tools & API** adalah markas developer bertema **komik Manga Jepang penuh** dari halaman masuk, login/daftar, dashboard, dokumentasi API, notifikasi, Live Chat, Panel Admin, hingga halaman About creator dengan centang biru terverifikasi.

Website ini terhubung langsung ke **[https://api.nexadev.my.id](https://api.nexadev.my.id)** — seluruh **154 endpoint aktif** di **13 kategori** (**134 endpoint publik** dan **20 endpoint ber-key** satu jalur lewat **[https://api.nexadev.my.id/home](https://api.nexadev.my.id/home)**). Alur kuota berjalan satu arah: **`api.nexadev.my.id` → GalaxyHub → User**, sehingga user biasa hanya memakai **API Key GalaxyHub (`glx_...`)** dan tidak pernah melihat API Key upstream server.

Seluruh penyimpanan permanen memakai **1 penyedia database tunggal: Cloudflare D1** (tabel dibuat otomatis saat server pertama kali aktif). Dibangun dan dirawat oleh **Wahyu Ramadhan** ([@WahyuDevWeb](https://t.me/WahyuDevWeb)).

---

## Fitur Utama

| Modul | Ringkasan |
| :--- | :--- |
| **Tema Manga Penuh & Responsif** | Panel tinta `#0A0A0A`, bayangan komik tegas, pola halftone, aksen `#D61F26`, dan layout rapi di layar HP maupun desktop. |
| **154 Endpoint · 13 Kategori** | Semua endpoint `api.nexadev.my.id` (`AI`, `Tools`, `Downloader`, `Anime`, `Canvas`, `Random`, `Search`, `Berita`, `Info`, `Islami`, `MLBB`, `Uploader`, `SMM`) siap diuji langsung dari browser beserta contoh kode **cURL, JS, Python, dan PHP**. |
| **PWA / WebAPK Android & Pull-to-Refresh** | Bisa langsung dipasang sebagai aplikasi di layar utama HP (`vite-plugin-pwa`, Service Worker `autoUpdate`, ikon adaptif *maskable*, indikator mode offline). Mendukung **tarik ke bawah (Pull-to-Refresh)** untuk memuat ulang halaman & mengecek pembaruan aplikasi tanpa harus membuka menu titik tiga browser. |
| **1 Jalur API Key Server (`NEXA_API_KEY`)** | Cukup 1 API Key milik Admin dari `/home` untuk seluruh `20` endpoint ber-key. User memakai API Key GalaxyHub (`glx_...`) pribadi dengan tombol **Salin Key** & **Ganti Key**. |
| **Auto-Login & Sinkron Limit Real-Time (`/home`)** | Username, Password, dan Cookie `PHPSESSID` cukup diisi **langsung dari Panel Admin** (tidak perlu repot masuk `.env` Vercel), otomatis terenkripsi **AES-256-GCM** dan disimpan permanen di Cloudflare D1. |
| **Pendaftaran Ketat & OTP Gmail SMTP Gratis** | Pendaftaran akun baru lewat **Email maupun Google** wajib menggunakan akun **`@gmail.com` asli** (tanpa alias `+` / format palsu) dan wajib memasukkan **kode OTP 6 digit dari email** (dikirim ke semua user via **Gmail SMTP + App Password**, tanpa perlu beli domain). Setelah verifikasi OTP, popup **Gabung Saluran WhatsApp** tetap mengingat status saat user kembali dari aplikasi WA di HP. |
| **Saldo Awal `0` & Limit Atomik Anti-Kedip** | User baru terdaftar selalu mulai dengan **saldo `0` limit**. Pemotongan kuota, TopUp, dan edit limit Admin memakai mekanisme atomik **CAS + versi monotonik** di Cloudflare D1 agar angka sisa limit tidak berkedip atau berubah sendiri. |
| **Status Online Gabungan Akurat (User + Admin)** | Menghitung total akun terverifikasi **User + Admin = 1 total** langsung dari database (contoh: 1 user + 1 admin = `2 Online`). Status tetap Online walau user menutup browser, dan berkurang hanya saat akun dihapus permanen. |
| **Cek Update Micro-Diff & Salin Update** | Khusus Admin. Fingerprint **SHA-256** tanpa cache untuk mendeteksi perubahan sekecil apa pun (endpoint baru, perubahan parameter/field, dan endpoint dihapus). |
| **TopUp Limit & Kontrol Penuh Admin** | Paket **Plus** (`3.000` limit / `Rp 10.800`), **Pro** (`5.000` limit / `Rp 15.800`), **Max** (`10.000` limit / `Rp 20.800`). Manual **SeaBank** (`901590547224` a.n. `Wahyu Ramadhan`) aktif; QRIS otomatis berstatus *Maintenance*. |
| **Live Chat & Notifikasi Global** | Avatar inisial huruf pertama otomatis di header chat. Admin bisa mengirim notifikasi personal atau **Broadcast Notif** (judul permanen **`Pengumuman GalaxyHub`**, tinggal isi pesan) serta tombol **Hapus Semua Notif**. Toggle **Admin Online / AI Auto-Reply** tersinkron real-time lintas perangkat via Cloudflare D1. |

---

## Panduan Lengkap Environment Variables (14 Variabel Inti)

Kamu **hanya perlu mengisi 14 variabel penting ini saja** di Vercel (tidak perlu mengisi `SQL_*`, `PORT`, atau `NEXA_HOME_*` karena sudah ditangani otomatis atau diatur lewat Panel Admin).

> **Peringatan Keamanan:** JANGAN PERNAH menaruh API key, password, token, atau secret asli di file `.env.example` maupun repository GitHub!
>
> **Cara memasukkan ke Vercel:**
> 1. Buka **[vercel.com/dashboard](https://vercel.com/dashboard)** → pilih project **GalaxyHub**
> 2. Buka **Settings → Environment Variables**
> 3. Tambahkan ke-14 variabel di bawah satu per satu
> 4. Centang **Production**, **Preview**, dan **Development** → klik **Save**
> 5. Buka tab **Deployments** → klik ikon `⋯` pada deploy terbaru → klik **Redeploy**

### Ringkasan Cepat 14 Variabel

| No | Variabel | Sumber / Link Langsung |
| :---: | :--- | :--- |
| 1 | `NEXA_API_KEY` | **[api.nexadev.my.id/home](https://api.nexadev.my.id/home)** |
| 2 | `SESSION_SECRET` | **[generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)** |
| 3 | `ADMIN_EMAIL` | Alamat Gmail pribadi pemilik website |
| 4 | `ADMIN_PASSWORD` | Tentukan sendiri (minimal 6 karakter, wajib untuk mengunci login Admin) |
| 5 | `CLOUDFLARE_ACCOUNT_ID` | **[dash.cloudflare.com](https://dash.cloudflare.com)** → Workers & Pages → D1 |
| 6 | `CLOUDFLARE_D1_DATABASE_ID` | **[dash.cloudflare.com](https://dash.cloudflare.com)** → Workers & Pages → D1 |
| 7 | `CLOUDFLARE_API_TOKEN` | **[dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)** |
| 8 | `GMAIL_APP_PASSWORD` | **[myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)** *(opsional `GMAIL_USER`, default `ADMIN_EMAIL`)* |
| 9 | `FIREBASE_API_KEY` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |
| 10 | `FIREBASE_AUTH_DOMAIN` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |
| 11 | `FIREBASE_PROJECT_ID` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |
| 12 | `FIREBASE_STORAGE_BUCKET` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |
| 13 | `FIREBASE_MESSAGING_SENDER_ID` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |
| 14 | `FIREBASE_APP_ID` | **[console.firebase.google.com](https://console.firebase.google.com)** → Project settings |

---

### 1. API Key Utama Server (`NEXA_API_KEY`)

- **Link:** **[https://api.nexadev.my.id/home](https://api.nexadev.my.id/home)**
- **Langkah mengambil:**
  1. Buka **[https://api.nexadev.my.id/home](https://api.nexadev.my.id/home)** lalu daftar atau login akun Anda.
  2. Di halaman **Dashboard**, salin **API Key** Anda.
  3. Tempel nilai tersebut ke variabel **`NEXA_API_KEY`** di Vercel.
- **Catatan Auto-Login (`/home`):** Username, Password, dan Cookie `PHPSESSID` **tidak perlu dimasukkan ke Vercel** — cukup isi langsung dari **Panel Admin** website. Server otomatis mengenkripsinya dengan **AES-256-GCM** (menggunakan `SESSION_SECRET`) dan menyimpannya permanen di Cloudflare D1, lengkap dengan pembaruan cookie otomatis saat sesi habis.

---

### 2. Kunci Keamanan Sesi, OTP & Enkripsi (`SESSION_SECRET`)

- **Link:** **[https://generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)**
- **Langkah mengambil:**
  1. Buka **[https://generate-secret.vercel.app/32](https://generate-secret.vercel.app/32)**.
  2. Salin langsung teks acak yang muncul di layar (minimal 32 karakter), **atau** jalankan perintah ini di terminal:
     ```bash
     openssl rand -hex 32
     ```
  3. Tempel ke variabel **`SESSION_SECRET`** di Vercel.
- **Fungsi:** Mengamankan cookie login, API key user (`glx_...`), hash kode OTP 6 digit, dan mengenkripsi kredensial Auto-Login di Cloudflare D1.

---

### 3. Akun Pemilik / Admin Panel (`ADMIN_EMAIL`, `ADMIN_PASSWORD` — Wajib!)

- **Link:** Tidak perlu daftar — gunakan alamat Gmail pribadi Anda.
- **Langkah mengisi:**
  1. Isi **`ADMIN_EMAIL`** dengan alamat Gmail pemilik website (contoh: `wahyuramadhandev@gmail.com`).
  2. Isi **`ADMIN_PASSWORD`** dengan password login Admin pilihan Anda (**minimal 6 karakter**).
- **Fungsi:** Mengaktifkan login langsung **Email + Password** di menu **Login Khusus Admin** sekaligus otomatis mengunci rute *Aktivasi Pertama Kali* agar akun pemilik tidak bisa diambil alih orang lain.

---

### 4. Database Cloudflare D1 (`CLOUDFLARE_*` — Wajib!)

Tanpa 3 variabel Cloudflare D1 ini, data (akun user, saldo limit, TopUp, Live Chat, notifikasi, API Key, & kredensial Auto-Login) **tidak akan tersimpan permanen** saat refresh/redeploy di Vercel.

#### A. Cara mengambil `CLOUDFLARE_ACCOUNT_ID` dan `CLOUDFLARE_D1_DATABASE_ID`
- **Link:** **[https://dash.cloudflare.com](https://dash.cloudflare.com)**
- **Langkah-langkah:**
  1. Daftar atau login di **[https://dash.cloudflare.com](https://dash.cloudflare.com)**.
  2. Pada menu samping kiri, klik **Workers & Pages → D1 SQL Database**.
  3. Klik tombol **Create** (atau **Create database**).
  4. Beri nama database (misal: `galaxyhub-db`) → klik **Create**.
  5. Di halaman detail database yang baru dibuat, salin:
     - **Account ID** → tempel ke **`CLOUDFLARE_ACCOUNT_ID`**
     - **Database ID** → tempel ke **`CLOUDFLARE_D1_DATABASE_ID`**
     *(Kamu juga bisa melihat keduanya di URL browser: `dash.cloudflare.com/<ACCOUNT_ID>/workers/d1/databases/<DATABASE_ID>`)*

#### B. Cara mengambil `CLOUDFLARE_API_TOKEN`
- **Link:** **[https://dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)**
- **Langkah-langkah:**
  1. Buka **[https://dash.cloudflare.com/profile/api-tokens](https://dash.cloudflare.com/profile/api-tokens)**.
  2. Klik **Create Token**.
  3. Gulir ke paling bawah, pada bagian **Custom token**, klik **Get started** (*Create Custom Token*).
  4. Isi nama token (misal: `GalaxyHub D1`).
  5. Pada bagian **Permissions**, atur menjadi:
     - **Account** &nbsp;|&nbsp; **D1** &nbsp;|&nbsp; **Edit**
  6. Pada bagian **Account Resources**, pilih **Include → All accounts** (atau pilih akun Anda).
  7. Klik **Continue to summary** → **Create Token**.
  8. **Salin token yang muncul segera** (hanya tampil 1 kali!) → tempel ke **`CLOUDFLARE_API_TOKEN`**.

> **Otomatis Buat Tabel:** Kamu **tidak perlu** membuat tabel manual. Saat server pertama kali diakses, tabel `users`, `chat_messages`, `notifications`, dan `app_settings` otomatis dibuat di Cloudflare D1 (file referensi skema tersedia di `migrations/d1_schema.sql`).
>
> **Catatan Performa Hosting:** Karena aplikasi di-host di **Vercel**, server terhubung ke Cloudflare D1 melalui **Cloudflare D1 HTTPS REST API** (direct binding tanpa HTTPS hanya tersedia jika hosting-nya dipindah ke Cloudflare Workers/Pages). Data lama dari database sebelumnya tidak otomatis berpindah ke database D1 yang baru.

---

### 5. Kirim Kode OTP 6 Digit ke Semua User (`GMAIL_APP_PASSWORD` — Gratis Tanpa Domain!)

Pendaftaran akun baru (baik lewat **Email** maupun **Google**) dan Reset Password wajib memverifikasi **kode OTP 6 digit** yang dikirim langsung melalui **Gmail SMTP (`smtp.gmail.com:465`)** menggunakan **Sandi Aplikasi Google (App Password)**. Tanpa perlu membeli domain, mendukung pengiriman ke **semua user** hingga **500 email/hari**, dan langsung masuk Inbox.

- **Link:** **[https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)**
- **Langkah-langkah:**
  1. Buka **[https://myaccount.google.com/security](https://myaccount.google.com/security)** lalu aktifkan **Verifikasi 2 Langkah**.
  2. Buka **[https://myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords)**.
  3. Buat Sandi Aplikasi baru (misal: `GalaxyHub OTP`) lalu salin kode **16 karakter** yang muncul.
  4. Tempel kode tersebut ke **`GMAIL_APP_PASSWORD`** di Vercel (spasi otomatis dibersihkan oleh server).
  5. *(Opsional)* Isi **`GMAIL_USER`** jika email pengirim berbeda dari `ADMIN_EMAIL`.

---

### 6. Firebase Google Login (6 Variabel `FIREBASE_*`)

- **Link:** **[https://console.firebase.google.com](https://console.firebase.google.com)**
- **Langkah mengambil ke-6 variabel:**
  1. Buka **[https://console.firebase.google.com](https://console.firebase.google.com)** lalu pilih project Firebase Anda.
  2. Klik ikon gerigi (**Project settings**) di kiri atas → buka tab **General**.
  3. Gulir ke bagian **Your apps** → pilih aplikasi Web (jika belum ada, klik ikon **`</>`** untuk membuatnya).
  4. Pada bagian **SDK setup and configuration**, pilih radio button **Config**, lalu salin masing-masing nilai berikut ke Vercel:

| Variabel di Vercel | Nilai di `firebaseConfig` |
| :--- | :--- |
| `FIREBASE_API_KEY` | `apiKey` |
| `FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `FIREBASE_PROJECT_ID` | `projectId` |
| `FIREBASE_STORAGE_BUCKET` | `storageBucket` |
| `FIREBASE_MESSAGING_SENDER_ID` | `messagingSenderId` |
| `FIREBASE_APP_ID` | `appId` |

- **2 Pengaturan Wajib di Firebase Console (agar Login Google tidak gagal):**
  1. Buka **Authentication → Sign-in method** → aktifkan **Google** → **Save**.
  2. Buka **Authentication → Settings → Authorized domains** → klik **Add domain** → masukkan domain Vercel Anda (contoh: `galaxyhub-tools-api.vercel.app`).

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
|  • 154 Allowlisted Endpoints (13 Kat.)• SHA-256 Micro-Diff Sync   |
|  • Auto-Login /home (AES-256-GCM)     • Gmail SMTP OTP 6 Digit    |
|  • Atomic CAS Limit & Online Count    • Cloudflare D1 REST API    |
+-----------+-----------------------+-----------------------+-------+
            |                       |                       |
            v                       v                       v
+-----------------------+ +--------------------+ +------------------+
|     Cloudflare D1     | |   api.nexadev.my.id| |  Firebase Auth   |
|  • users              | | • 154 Endpoint API | |  (Google Login)  |
|  • chat_messages      | | • /home Auto-Login | |                  |
|  • notifications      | |   & Limit Real-Time| |                  |
|  • app_settings       | |                    | |                  |
+-----------------------+ +--------------------+ +------------------+
```

---

## Referensi API Backend

### Autentikasi & Akun
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/auth/status` | Publik | Cek status aktif `emailProvider` (`gmail-smtp`), `firebaseEnabled`, `globalKeyReady`, `databaseConnected`, dan `databaseProvider` (`cloudflare-d1`) |
| `POST /api/auth/send-otp` | Publik | Kirim kode OTP 6 digit ke email `@gmail.com` asli (daftar Email, daftar Google, maupun reset password) |
| `POST /api/auth/verify-otp` | Publik | Verifikasi OTP 6 digit, simpan akun baru dengan saldo awal `0` limit, & hash password `scrypt` |
| `POST /api/auth/register` | Publik | Daftar akun baru `@gmail.com` (wajib verifikasi OTP email) |
| `POST /api/auth/login` | Publik | Login email + password (dengan proteksi brute-force) |
| `POST /api/auth/google` | Publik | Verifikasi token Google Firebase (akun baru wajib OTP email) |
| `POST /api/auth/admin-claim` | Satu Kali | Aktivasi password Admin pemilik pertama kali saat belum dikonfigurasi |
| `POST /api/auth/regenerate-key` | Wajib | Ganti API Key bot pribadi (`glx_...`) dengan key acak baru |
| `POST /api/auth/logout` | Sesi | Keluar sesi tanpa menghapus data akun |
| `GET /api/auth/me` | Wajib | Profil akun aktif, saldo limit berversi, total online akurat, & peran |
| `DELETE /api/auth/account` | Wajib | Hapus akun sendiri permanen (`confirm: "HAPUS"`) |

### Katalog, Proxy, Auto-Login & Cek Update Real-Time
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/gateway/catalog` | Publik | Daftar 154+ endpoint aktif, 13+ kategori, & status `globalKeyReady` |
| `GET/POST /api/gateway/proxy` | Wajib | Proxy allowlist (otomatis menyisipkan `NEXA_API_KEY`, cek kuota server, & potong limit user secara atomik) |
| `GET /api/updates/check` | **Admin** | Cek update real-time (hash SHA-256, diff per-field, endpoint baru/diperbarui/dihapus, & `reportText` untuk **Salin Update**) |
| `POST /api/updates/apply` | **Admin** | Terapkan & simpan seluruh pembaruan endpoint ke Cloudflare D1 & katalog aktif |
| `GET /api/admin/nexa-config` | **Admin** | Status koneksi API Key satu jalur (`maskedKey`, `source`, `persistedToDb`) |
| `POST /api/admin/nexa-config/verify` | **Admin** | Uji keaslian API Key ke `api.nexadev.my.id` & simpan otomatis ke Cloudflare D1 bila valid |
| `GET/POST /api/admin/nexa-limit` | **Admin** | Kelola Auto-Login `/home` (Username/Password terenkripsi AES-256-GCM), cache `PHPSESSID`, putuskan sesi, & atur limit manual |
| `POST /api/admin/nexa-limit/sync` | **Admin** | Tarik sisa limit real-time dari `/home` (otomatis login ulang bila sesi habis) |

### Live Chat, TopUp Limit, Notifikasi & Admin
| Method & Path | Akses | Deskripsi |
| :--- | :---: | :--- |
| `GET /api/status/admin-live` | Publik | Status real-time **Admin Online 24 Jam**, **AI Auto-Reply**, & `globalKeyReady` |
| `POST /api/presence/heartbeat` | Wajib | Sinkron angka total online gabungan akurat (**User + Admin**) langsung dari database |
| `POST /api/admin/live-status` | **Admin** | Toggle ON/OFF Admin Online 24 Jam & AI Auto-Reply |
| `GET/POST /api/topup/orders` | Wajib | Lihat riwayat / kirim konfirmasi TopUp manual SeaBank (dengan bukti gambar) |
| `POST /api/admin/topup/:id/approve` | **Admin** | Setujui TopUp & tambahkan limit ke user secara atomik |
| `POST /api/admin/topup/:id/reject` | **Admin** | Tolak pesanan TopUp |
| `POST /api/admin/users/limit` | **Admin** | Tambah, kurangi, atur, atau reset limit user secara atomik |
| `GET /api/chat/threads` | **Admin** | Daftar thread chat user & unread counter |
| `GET/POST /api/chat/messages` | Wajib | Riwayat / kirim pesan Live Chat (+ balasan AI saat Admin OFF; Admin tidak bisa chat diri sendiri) |
| `GET /api/notifications` | Wajib | Daftar notifikasi & unread counter |
| `POST /api/notifications/read` | Wajib | Tandai notifikasi dibaca |
| `DELETE /api/admin/notifications/:id` | **Admin** | Hapus notifikasi global (bersih di semua user & Admin) |
| `DELETE /api/admin/notifications` | **Admin** | Bersihkan seluruh notifikasi |
| `GET /api/admin/overview` | **Admin** | Statistik total online akurat, limit server, status Auto-Login/DB, TopUp pending, & tabel user |
| `POST /api/admin/users/notify` | **Admin** | Kirim notifikasi personal ke user atau broadcast (`"all"`) — tidak pernah ke diri sendiri |
| `DELETE /api/admin/users/:email` | **Admin** | Hapus akun user non-admin permanen (mengurangi angka total online) |

---

## Menjalankan Secara Lokal

```bash
# 1. Clone repository
git clone https://github.com/WahyuDevWeb/GalaxyHub-Tools-API.git
cd GalaxyHub-Tools-API

# 2. Pasang dependensi
npm install

# 3. Salin template environment variables lalu isi ke-14 nilainya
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

1. Push kode terbaru ke branch `main` repository GitHub Anda.
2. Import repository di **[vercel.com](https://vercel.com)** dengan Framework Preset **Vite** (`api/index.ts` otomatis menangani seluruh rute `/api/*`).
3. Tambahkan **14 Environment Variables** inti di **Vercel → Settings → Environment Variables** (centang *Production, Preview, Development*):
   - `NEXA_API_KEY`
   - `SESSION_SECRET`
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`
   - `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_D1_DATABASE_ID`, `CLOUDFLARE_API_TOKEN`
   - `GMAIL_APP_PASSWORD` *(opsional: `GMAIL_USER`, default memakai `ADMIN_EMAIL`)*
   - `FIREBASE_API_KEY`, `FIREBASE_AUTH_DOMAIN`, `FIREBASE_PROJECT_ID`, `FIREBASE_STORAGE_BUCKET`, `FIREBASE_MESSAGING_SENDER_ID`, `FIREBASE_APP_ID`
4. Klik **Save**, lalu **Redeploy** deployment terbaru agar semua variabel terbaca.
5. Pastikan domain Vercel Anda sudah didaftarkan di **Firebase Console → Authentication → Settings → Authorized domains** dan **Google** aktif di **Sign-in method**.
6. Buka `https://<domain-vercel-kamu>/api/auth/status` dan pastikan muncul:
   - `"databaseConnected": true` & `"databaseProvider": "cloudflare-d1"`
   - `"emailProviderConfigured": true` & `"emailProvider": "gmail-smtp"`
   - `"firebaseEnabled": true`, `"adminPasswordConfigured": true`, & `"globalKeyReady": true`
7. Login sebagai Admin menggunakan `ADMIN_EMAIL` & `ADMIN_PASSWORD`, lalu isi Username/Password/Cookie `api.nexadev.my.id/home` langsung di **Panel Admin**.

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
