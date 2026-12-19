# GalaxyHub Tools & API

Portal tools digital dan dokumentasi REST API modern bertema **Neon Galaxy Glass UI** dengan animasi halus, autentikasi wajib verifikasi email nyata (OTP 6 digit & Google Sign-In terverifikasi), serta siap di-deploy ke **GitHub + Vercel**.

Dikembangkan oleh **Wahyu Ramadhan**.

---

## Fitur Utama

- **68+ Tools Siap Pakai dalam 8 Kategori**
  - **Downloader & Media (8 tools):** TikTok Downloader No-WM, TikTok Audio & Slideshow, YouTube Thumbnail & Info HD, Social & IG Link Preview (OpenGraph), Avatar Maker SVG, QR Code Studio (PNG lokal), Color Palette Maker, Galaxy Gradient Studio.
  - **AI Studio (8 tools):** AI Chat Assistant, AI Code Generator, AI Caption & Hashtag, AI Translator Pro, AI Text Summarizer, AI Edukasi Islami, AI Prompt Enhancer, AI Regex Builder *(menggunakan server-side `@google/genai`)*.
  - **Stalker & OSINT (8 tools):** GitHub User Stalker, GitHub Repo Inspector, NPM Package Lookup, IP Geolocation Tracker, DNS Record Checker, Country Explorer, HTTP Header Inspector, Username Generator.
  - **Islami (8 tools):** Jadwal Sholat Otomatis (Kemenag RI), Al-Quran Digital Arab & Terjemahan Indonesia, Ayat Pilihan Acak, Konverter Masehi ke Hijriah, 99 Asmaul Husna (offline), Tasbih & Dzikir Digital (offline), Kalkulator Zakat Mal, Kalkulator Arah Kiblat.
  - **Anime & Hiburan (8 tools):** Anime Search (MyAnimeList), Top Anime Leaderboard, Manga Search, Anime Character Lookup, Anime Art Random (SFW), Music Preview Finder (iTunes), Random Cat & Dog, Daily Advice & Quote.
  - **Search & Info (8 tools):** Wikipedia Summary (ID/EN), Cuaca & Prakiraan 5 Hari, Kurs Mata Uang Live, Kamus Inggris & Fonetik, Resep Masakan Dunia, ISS Live Tracker, Daftar 38 Provinsi Indonesia, Jam Dunia Real-Time.
  - **Developer & Crypto (12 tools):** JSON Formatter & Validator, Base64 Encode/Decode, URL Encoder & Parser, JWT Token Decoder, Hash Generator (SHA-1/256/384/512), UUID & API Key Generator, Password Generator Kuat, Regex Live Tester, Markdown Live Preview (aman/sanitized), Timestamp/Epoch Converter, Text Diff Checker, Glassmorphism CSS Builder.
  - **Creator & Sosial (8 tools):** WhatsApp Link Maker (`wa.me`), Fancy Bio Font Styler, Case & Slug Converter, Analisis Kata & Karakter, Lorem Ipsum Generator, Color Converter (HEX/RGB/HSL/CMYK), Konverter Basis Bilangan, Konverter Ukuran Data.

- **Autentikasi Wajib & Anti-Bot**
  - **Google Sign-In Terverifikasi (Firebase Auth):** Langsung aktif untuk login dengan email Google asli yang sudah terverifikasi.
  - **Registrasi Email OTP 6 Digit Asli:** Mengirim kode acak 6 digit ke inbox pengguna melalui **Resend API** atau **SMTP (Gmail App Password / Brevo / Mailgun)**.
  - Dilengkapi **rate limiting** (jeda 60 detik per pengiriman ulang, batas per jam), **batas 5 percobaan salah**, **honeypot anti-bot**, dan hashing password **`scrypt`** dengan salt acak per pengguna.

- **Dokumentasi REST API Interaktif & API Key Pribadi**
  - Setiap pengguna terverifikasi otomatis mendapatkan API Key pribadi berawalan `glx_...`.
  - Mendukung rotasi API Key, uji endpoint langsung, dan generator kode siap salin (`cURL`, `JavaScript fetch`, `Python requests`, `PHP cURL`).

- **Penyimpanan Cloud Firebase Firestore**
  - Menyimpan profil pemilik akun, API key, preferensi wallpaper, daftar tool favorit (`Saved`), dan riwayat pemakaian terbaru secara aman dengan aturan kepemilikan ketat (`firestore.rules`).

---

## Teknologi yang Digunakan

- **Frontend:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Framer Motion, Lucide Icons
- **Backend:** Express.js (full-stack & serverless adapter untuk Vercel)
- **Database & Auth:** Firebase Authentication + Cloud Firestore
- **AI Engine:** Google GenAI SDK (`@google/genai`, Interactions API di sisi server)
- **Email OTP:** Nodemailer (SMTP) & Resend REST API
- **Utilitas Lokal:** `qrcode`, `marked`, `dompurify`, Web Crypto API

---

## Struktur Proyek

```text
├── api/
│   └── index.ts                 # Serverless entry point untuk Vercel (/api/*)
├── server/
│   └── app.ts                   # Express API, OTP email, proxy publik, AI Studio
├── server.ts                    # Entry point dev/prod lokal (Express + Vite)
├── src/
│   ├── assets/images/           # Artwork Neon Galaxy & avatar developer
│   ├── components/
│   │   ├── AboutDeveloperSection.tsx
│   │   ├── ApiDocsView.tsx
│   │   ├── AuthGate.tsx
│   │   ├── ErrorBoundary.tsx
│   │   ├── StarfieldBackground.tsx
│   │   └── ToolRunnerModal.tsx
│   ├── data/
│   │   ├── developer.ts         # Data & tautan kontak Wahyu Ramadhan
│   │   └── toolsCatalog.ts      # Katalog 68+ tools, 99 Asmaul Husna, 38 provinsi
│   ├── utils/
│   │   └── clientTools.ts       # Engine tools instan offline
│   ├── App.tsx                  # Layout utama, navigasi, state & view switching
│   ├── firebase.ts              # Konfigurasi Firebase Auth & Firestore
│   ├── index.css                # Tema Neon Galaxy Glass UI & animasi CSS
│   └── main.tsx                 # Root mount + ErrorBoundary
├── firebase-applet-config.json  # Konfigurasi klien Firebase
├── firebase-blueprint.json      # Blueprint skema database Firestore
├── firestore.rules              # Aturan keamanan Firestore (owner-only)
├── vercel.json                  # Konfigurasi deploy Vercel
├── .env.example                 # Template environment variables
└── package.json
```

---

## Menjalankan di Komputer Lokal

1. **Clone repository**
   ```bash
   git clone https://github.com/USERNAME/NAMA-REPO.git
   cd NAMA-REPO
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Salin dan isi file environment**
   ```bash
   cp .env.example .env
   ```

4. **Jalankan server development**
   ```bash
   npm run dev
   ```
   Akses aplikasi di `http://localhost:3000`.

5. **Build produksi**
   ```bash
   npm run build
   npm start
   ```

---

## Konfigurasi Environment Variables

Atur variabel berikut di file `.env` (lokal) atau pada dashboard **Vercel → Settings → Environment Variables** / **AI Studio → Settings → Secrets**:

| Variabel | Wajib | Keterangan |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | Ya (untuk AI Studio) | Kunci API Gemini untuk menjalankan 8 tools AI di server. |
| `APP_URL` | Opsional | URL publik aplikasi Anda setelah deploy (misal `https://namaproject.vercel.app`). |
| `RESEND_API_KEY` | Opsi Email 1 | Kunci API dari [resend.com](https://resend.com) untuk mengirim kode OTP email asli (paling simpel untuk Vercel). |
| `EMAIL_FROM` | Opsi Email 1 | Alamat pengirim Resend, contoh: `GalaxyHub <onboarding@resend.dev>` atau domain Anda. |
| `SMTP_HOST` | Opsi Email 2 | Host SMTP, contoh Gmail: `smtp.gmail.com`. |
| `SMTP_PORT` | Opsi Email 2 | Port SMTP (`465` untuk SSL/TLS atau `587` untuk STARTTLS). |
| `SMTP_USER` | Opsi Email 2 | Alamat email pengirim SMTP (contoh: `emailkamu@gmail.com`). |
| `SMTP_PASS` | Opsi Email 2 | **App Password** email (bukan password biasa jika menggunakan Gmail). |
| `SMTP_FROM` | Opsi Email 2 | Nama & email pengirim, contoh: `"GalaxyHub" <emailkamu@gmail.com>`. |

### Tips Cepat Gmail App Password (SMTP Gratis)
1. Aktifkan **Verifikasi 2 Langkah** di akun Google Anda.
2. Buka **Google Account → Security → App passwords**.
3. Buat App Password baru untuk aplikasi `Mail` / `GalaxyHub`.
4. Masukkan kode 16 karakter tersebut ke variabel `SMTP_PASS`.

---

## Panduan Deploy ke GitHub & Vercel

1. **Upload kode ke GitHub**
   ```bash
   git init
   git add .
   git commit -m "Initial commit: GalaxyHub Tools & API"
   git branch -M main
   git remote add origin https://github.com/USERNAME/NAMA-REPO.git
   git push -u origin main
   ```

2. **Import ke Vercel**
   - Masuk ke [vercel.com](https://vercel.com) → **Add New Project**.
   - Pilih repository GitHub Anda.
   - Pastikan **Framework Preset** adalah `Vite` (`vercel.json` sudah mengatur rewrite `/api/*` ke `/api/index.ts` otomatis).

3. **Tambahkan Environment Variables**
   - Masukkan `GEMINI_API_KEY` serta konfigurasi email (`RESEND_API_KEY` atau `SMTP_*`).
   - Klik **Deploy**.

4. **Tambahkan Domain Vercel ke Firebase Auth**
   - Jika menggunakan **Google Sign-In**, buka **Firebase Console → Authentication → Settings → Authorized domains**.
   - Tambahkan domain deploy Anda (contoh: `namaproject.vercel.app`) agar popup login Google berjalan lancar.

> **Catatan Hosting Serverless (Vercel):**  
> Penyimpanan OTP dan akun email-OTP saat ini berada di memori server untuk kemudahan setup tanpa database tambahan. Pada lingkungan serverless seperti Vercel (yang bisa merotasi instance), jika trafik semakin besar disarankan menyambungkan penyimpanan OTP ke Redis (misal Upstash) atau database persisten.

---

## Cara Pasang Video Background Wajib MP4 (`pin.it/2mp37TvdH`)

Website menggunakan **`<video autoPlay loop muted playsInline>`** khusus format **`.mp4`** (bukan gambar diam), dengan kanvas animasi komik dinamis sebagai tampilan awal sebelum file video ditambahkan.

Pilih salah satu cara paling mudah:
1. **Otomatis di GitHub & Vercel (Direkomendasikan):**
   - Unduh video dari pin referensi (`https://pin.it/2mp37TvdH`) sebagai file `.mp4`.
   - Simpan file tersebut di folder **`public/bg.mp4`**, lalu push ke GitHub/Vercel. Aplikasi otomatis memutarnya di belakang halaman Login dan Dashboard.
2. **Upload Langsung di Browser:**
   - Klik tombol **Video MP4** di pojok kanan atas halaman Login atau buka menu **About → Pengaturan Video Background**.
   - Pilih file `.mp4` dari HP/laptop Anda untuk langsung diputar.
3. **Tempel URL Direct MP4:**
   - Tempel tautan direct stream berakhiran `.mp4` (contoh: `https://v1.pinimg.com/.../video.mp4`).

---

## Contoh Penggunaan REST API

Setelah login dan menyalin API Key pribadi (`glx_...`) dari menu **API Docs**:

### cURL (GET Public Tool Proxy)
```bash
curl "https://DOMAIN-ANDA/api/tools/proxy/prayer?city=Jakarta&country=Indonesia&apikey=YOUR_API_KEY"
```

### JavaScript / Node.js (`fetch`)
```js
const res = await fetch(
  "https://DOMAIN-ANDA/api/tools/proxy/github-user?username=vercel&apikey=YOUR_API_KEY"
);
const data = await res.json();
console.log(data);
```

### cURL (POST AI Studio)
```bash
curl -X POST "https://DOMAIN-ANDA/api/ai/run" \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_API_KEY" \
  -d '{"mode":"chat","prompt":"Berikan 3 tips belajar JavaScript cepat"}'
```

### Python (`requests`)
```python
import requests

res = requests.get(
    "https://DOMAIN-ANDA/api/tools/proxy/weather",
    params={"city": "Bandung", "apikey": "YOUR_API_KEY"}
)
print(res.json())
```

---

## Catatan Keamanan

- Jangan pernah commit file `.env` atau membagikan API key / App Password ke repository publik.
- Seluruh permintaan `/api/tools/*` dan `/api/ai/*` dilindungi autentikasi token sesi terverifikasi atau API Key pribadi.
- Aturan `firestore.rules` membatasi akses dokumen profil, favorit, dan riwayat hanya untuk pemilik akun (`request.auth.uid == userId`). Tinjau kembali aturan tersebut sebelum digunakan untuk skala publik luas.
- Endpoint preview & inspector URL (`og-preview`, `http-check`, `tiktok`) sudah dilengkapi pembatas skema `http/https` dan pemblokiran alamat IP internal/lokal.

---

## Developer & Kontak

**Wahyu Ramadhan** — *Full-Stack Web & API Developer*

- **Email:** [wahyuramadhandev@gmail.com](mailto:wahyuramadhandev@gmail.com)
- **Telegram:** [https://t.me/WahyuDevWeb](https://t.me/WahyuDevWeb)
- **TikTok:** [https://www.tiktok.com/@wahyudevweb](https://www.tiktok.com/@wahyudevweb)
- **YouTube:** [https://youtube.com/@wahyudevweb](https://youtube.com/@wahyudevweb)

---

© 2026 **Wahyu Ramadhan**. Dibuat dengan fokus pada kecepatan, keamanan, dan kenyamanan visual.
