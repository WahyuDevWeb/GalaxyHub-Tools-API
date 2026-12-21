/**
 * Zero-API-Key rule-based AI Auto-Reply engine for GalaxyHub Tools & API.
 * Strictly answers ONLY questions about the GalaxyHub website & features,
 * refuses personal/private queries, and points users to About -> Telegram @WahyuDevWeb (24 Jam)
 * for fast direct response from the Admin.
 */

const TELEGRAM_TIP =
  '\n\nUntuk fast respon langsung dari Admin (Online 24 Jam), silakan masuk ke menu **About** lalu hubungi **Telegram @WahyuDevWeb**.';

function normalizeText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function generateWebsiteAiReply(userMessage: string, adminOnline: boolean): string {
  const q = normalizeText(userMessage);

  // 1. Refuse personal / private / secret questions
  const personalPatterns = [
    /\b(umur|usia|ultah|ulang tahun|tanggal lahir|kapan lahir)\b/,
    /\b(alamat|rumah|tinggal di mana|tinggal dimana|kota mana|lokasi rumah|kampung)\b/,
    /\b(pacar|menikah|jomblo|istri|suami|keluarga|orang tua|ortu|sekolah dimana|kampus)\b/,
    /\b(nomor hp|no hp|no wa pribadi|nomor pribadi|telepon pribadi|gaji|penghasilan|harta|nik|ktp)\b/,
    /\b(password admin|sandi admin|token github|secret|env|api key admin|key asli|bocorin key|lihat key server|sumber api|asal api|url asli|endpoint asli)\b/,
  ];
  if (personalPatterns.some((re) => re.test(q))) {
    return (
      'Maaf ya, saya AI asisten khusus panduan **website GalaxyHub** dan tidak dapat menjawab informasi pribadi pemilik website maupun kredensial rahasia server.\n\n' +
      'Silakan tanyakan seputar cara menggunakan **Tools API**, **Snippet Library**, **API Key Bot pribadi**, atau **TopUp Limit**.' +
      TELEGRAM_TIP
    );
  }

  // 2. TopUp / Limit / Harga / SeaBank / QRIS
  if (/\b(topup|top up|isi ulang|beli limit|paket|harga|bayar|seabank|qris|limit habis|kuota|saldo|plus|pro|max|transfer)\b/.test(q)) {
    return (
      '**Panduan TopUp Limit GalaxyHub:**\n' +
      'Buka menu **TopUp** di navigasi atas, lalu pilih paket yang Anda butuhkan:\n' +
      '• **Paket Plus**: 3.000 Limit — **Rp 10.800**\n' +
      '• **Paket Pro**: 5.000 Limit — **Rp 15.800**\n' +
      '• **Paket Max**: 10.000 Limit — **Rp 20.800**\n\n' +
      '**Metode Pembayaran:**\n' +
      '• **Manual SeaBank** (Aktif): No. Rek **901590547224** a.n. **Wahyu Ramadhan**. Setelah transfer, kirim konfirmasi di halaman TopUp agar Admin menambahkan limit ke akun Anda.\n' +
      '• **QRIS Otomatis 24 Jam**: Saat ini sedang **Maintenance**.\n\n' +
      'Setiap 1x eksekusi endpoint yang berhasil akan mengurangi 1 Limit.' +
      TELEGRAM_TIP
    );
  }

  // 3. API Key (Personal Bot Key & Shared Server Key)
  if (/\b(api key|apikey|key bot|ubah key|ganti key|custom key|rotasi|key server)\b/.test(q)) {
    return (
      '**Tentang API Key di GalaxyHub:**\n' +
      '• **API Key Bot Pribadi**: Buka menu **API Docs**, Anda bebas **mengubah / custom sendiri** key bot pribadi atau klik **Rotasi Key** untuk membuat key acak baru. Key ini digunakan di skrip Bot WhatsApp/Telegram Anda (`?apikey=...` atau header `x-api-key`).\n' +
      '• **API Key Server**: Anda **tidak perlu** daftar atau mengambil API key sendiri di luar web ini! Seluruh user otomatis memakai 1 jalur API Key server yang sudah disediakan oleh Admin.' +
      TELEGRAM_TIP
    );
  }

  // 4. Snippets / Kode Bot WA
  if (/\b(snippet|kode|script|bot wa|whatsapp|scraper|download kode|salin kode)\b/.test(q)) {
    return (
      '**Cara Menggunakan Snippet Library & Kode Bot:**\n' +
      '1. Buka menu **Snippets** (atau tab **Snippet Library** di dalam menu **Tools**).\n' +
      '2. Cari snippet berdasarkan nama atau filter kategori (AI, Downloader, Canvas, Search, Komik, Tools, dll.).\n' +
      '3. Klik kartu snippet untuk membuka isi kode lengkap, lalu tekan **Salin Kode** atau **Unduh**.' +
      TELEGRAM_TIP
    );
  }

  // 5. Tools / REST API / Cara pakai endpoint
  if (/\b(cara pakai|cara menggunakan|endpoint|tools|tool|jalankan|run|tes|api docs|dokumentasi|curl|fetch|request)\b/.test(q)) {
    return (
      '**Cara Menggunakan Tools & REST API GalaxyHub:**\n' +
      '1. Masuk ke menu **Tools** dan pilih kategori atau cari nama endpoint.\n' +
      '2. Klik kartu tool untuk membuka panel eksekusi.\n' +
      '3. Isi parameter yang diminta (jika ada), lalu klik **Jalankan Endpoint**.\n' +
      '4. Ingin dipasang ke bot? Pindah ke tab **Kode Bot / API** di dalam modal tool untuk menyalin contoh **cURL, JavaScript, Python, atau PHP**.' +
      TELEGRAM_TIP
    );
  }

  // 6. Error / Bug / Gangguan endpoint
  if (/\b(error|eror|gagal|rusak|lemot|lambat|timeout|bug|tidak bisa|gak bisa|ga bisa|kendala|masalah)\b/.test(q)) {
    return (
      '**Jika Menemukan Error Saat Menggunakan Website:**\n' +
      '• Pastikan **sisa Limit** akun Anda masih tersedia (bisa cek di bar atas atau menu **TopUp**).\n' +
      '• Periksa apakah parameter yang wajib diisi sudah benar (misalnya format URL untuk downloader).\n' +
      '• Untuk endpoint tertentu, error bisa berasal dari server upstream yang sedang sibuk—silakan coba ulang beberapa detik kemudian.\n' +
      '• Tulis nama endpoint yang bermasalah di chat ini agar Admin dapat segera mengeceknya.' +
      TELEGRAM_TIP
    );
  }

  // 7. Account / Login / Register / Delete account
  if (/\b(daftar|register|login|masuk|logout|keluar|hapus akun|reset password|lupa password|google|akun)\b/.test(q)) {
    return (
      '**Bantuan Akun GalaxyHub:**\n' +
      '• **Daftar / Masuk**: Bisa menggunakan **Email & Password** maupun **Lanjutkan dengan Google**.\n' +
      '• **Keluar (Logout)**: Klik menu titik tiga (`⋮`) di kanan atas lalu pilih **Keluar** — semua data, limit, dan API key Anda tetap aman tersimpan.\n' +
      '• **Hapus Akun Permanen**: Bisa dilakukan dari menu `⋮` → **Hapus Akun Permanen** (akun dan riwayat Anda akan dihapus serta jumlah user aktif otomatis berkurang).' +
      TELEGRAM_TIP
    );
  }

  // 8. Greeting or general question
  if (/\b(halo|hai|hi|hello|p|assalamualaikum|selamat|pagi|siang|sore|malam|admin|min|bang|kak|tanya|bantuan|help|info)\b/.test(q)) {
    const statusLine = adminOnline
      ? 'Saat ini status Admin: **ONLINE 24 JAM** — pesan Anda juga sudah masuk ke inbox Admin.'
      : 'Saat ini Admin sedang **OFFLINE**, jadi saya (AI Auto-Reply GalaxyHub) membantu menjawab terlebih dahulu.';
    return (
      `Halo! ${statusLine}\n\n` +
      'Saya bisa membantu seputar website **GalaxyHub**:\n' +
      '• Cara pakai **Tools / REST API**\n' +
      '• **API Key Bot Pribadi** & cara ubah custom key\n' +
      '• **Snippet Library** & kode Bot WA\n' +
      '• **TopUp Limit** (Paket Plus, Pro, Max & SeaBank)\n' +
      '• Laporan **error endpoint** atau kendala akun' +
      TELEGRAM_TIP
    );
  }

  // 9. Fallback for unrelated / unknown questions
  const statusNote = adminOnline
    ? 'Pesan Anda sudah diteruskan ke Admin (status **ONLINE 24 JAM**).'
    : 'Pesan Anda sudah dicatat di inbox Admin dan akan dibaca begitu Admin online.';
  return (
    `Terima kasih atas pesannya! ${statusNote}\n\n` +
    'Sebagai **AI Auto-Reply GalaxyHub**, saya hanya menjawab pertanyaan seputar penggunaan website ini (Tools API, Snippet, API Key Bot, TopUp Limit, Akun, dan laporan error).' +
    TELEGRAM_TIP
  );
}
