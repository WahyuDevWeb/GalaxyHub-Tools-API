export interface NexaParamDef {
  name: string;
  type: 'string' | 'number' | 'boolean';
  required: boolean;
  placeholder: string;
  defaultValue?: string;
}

export interface NexaEndpointDef {
  id: string;
  name: string;
  method: 'GET' | 'POST';
  path: string;
  folder: string;
  subfolder: string;
  description: string;
  needKey: boolean;
  keyParam: string;
  outputType: string;
  params: NexaParamDef[];
}

export const NEXA_API_BASE = 'https://api.nexadev.my.id';
export const NEXA_DASHBOARD_URL = 'https://api.nexadev.my.id/home/dashboard.php';
export const NEXA_CODE_BASE = 'https://code.nexadev.my.id';
export const DITZZZX_GIST_BASE = 'https://gist.ditzzzx.my.id';

export const NEXA_FOLDERS: string[] = [
  "Tools",
  "Downloader",
  "Anime",
  "Canvas",
  "Random",
  "Search",
  "Berita",
  "Info",
  "Islami",
  "Uploader"
];

// Strictly synced FREE-ONLY endpoints (needKey === false) from https://api.nexadev.my.id/
// Total: 62 free endpoints (0 paid / dashboard-key endpoints included).
export const NEXA_ENDPOINTS: NexaEndpointDef[] = [
  {
    "id": "tl1",
    "name": "Remove Background",
    "method": "GET",
    "path": "/tools/remove/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Hapus background gambar secara otomatis dengan deteksi AI tingkat tinggi.",
    "needKey": false,
    "keyParam": "",
    "outputType": "binary-png",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar JPG/PNG/WEBP yang ingin dihapus latarnya.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/iTOxYD.jpg"
      }
    ]
  },
  {
    "id": "tl3",
    "name": "NGL Spam",
    "method": "GET",
    "path": "/tools/nglspam/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Kirim pesan bertubi-tubi (spam) ke akun NGL berdasarkan link profil.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "Link URL profil NGL tujuan.",
        "defaultValue": "https://ngl.link/username"
      },
      {
        "name": "pesan",
        "type": "string",
        "required": true,
        "placeholder": "Isi pesan yang dikirim.",
        "defaultValue": "hallo"
      },
      {
        "name": "jumlah",
        "type": "number",
        "required": true,
        "placeholder": "Jumlah pesan yang dikirim.",
        "defaultValue": "2"
      }
    ]
  },
  {
    "id": "tl4",
    "name": "HD Gambar",
    "method": "GET",
    "path": "/tools/hd/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Tingkatkan resolusi dan kualitas gambar secara otomatis menggunakan AI upscaling.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "image",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar yang ingin ditingkatkan kualitasnya.",
        "defaultValue": "https://images.unsplash.com/photo-1541963463532-d68292c34b19"
      }
    ]
  },
  {
    "id": "tl8",
    "name": "Autotrace",
    "method": "GET",
    "path": "/api/autotrace/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Ubah gambar raster/logo menjadi vektor secara otomatis.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar atau logo yang ingin di-trace."
      }
    ]
  },
  {
    "id": "tl9",
    "name": "PNG to JPG",
    "method": "GET",
    "path": "/api/pngtojpg/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Konversi gambar format PNG menjadi JPG.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar PNG yang ingin dikonversi ke JPG."
      }
    ]
  },
  {
    "id": "tl11",
    "name": "MP4 to Foto Live",
    "method": "GET",
    "path": "/api/fotolive/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Ubah video MP4 menjadi foto live (gambar bergerak).",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL video MP4 yang ingin diubah menjadi foto live.",
        "defaultValue": "https://c.termai.cc/v111/rlNTnHF.mp4"
      }
    ]
  },
  {
    "id": "dl1",
    "name": "AIO Downloader",
    "method": "GET",
    "path": "/api/aio",
    "folder": "Downloader",
    "subfolder": "",
    "description": "Unduh video, audio, atau reels dari TikTok, Instagram, YouTube, Facebook, Twitter, dll.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL media video/reels dari platform sosial media.",
        "defaultValue": "https://vt.tiktok.com/ZS2x9a9d"
      }
    ]
  },
  {
    "id": "dl2",
    "name": "SoundCloud Downloader",
    "method": "GET",
    "path": "/api/soundcloud/",
    "folder": "Downloader",
    "subfolder": "",
    "description": "Unduh trek audio dari tautan SoundCloud.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL trek atau lagu SoundCloud.",
        "defaultValue": "https://soundcloud.com/jahseh-onfroy/criminal?utm_source=clipboard"
      }
    ]
  },
  {
    "id": "a1",
    "name": "Animekuindo Search",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Mencari judul anime subtitle Indonesia melalui database Animekuindo.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "search",
        "type": "string",
        "required": true,
        "placeholder": "Kata kunci judul anime.",
        "defaultValue": "one piece"
      }
    ]
  },
  {
    "id": "a2",
    "name": "Animekuindo Details",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Dapatkan informasi lengkap, synopsis, genre, dan daftar episode dari Animekuindo.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "details",
        "type": "string",
        "required": true,
        "placeholder": "URL detail anime dari hasil pencarian.",
        "defaultValue": "https://s2.animekuindo.life/anime/oshi-no-ko-season-3-subtitle-indonesia/"
      }
    ]
  },
  {
    "id": "a3",
    "name": "Animekuindo Stream",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Dapatkan link streaming server video untuk episode tertentu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "stream",
        "type": "string",
        "required": true,
        "placeholder": "URL streaming episode anime.",
        "defaultValue": "https://s2.animekuindo.life/oshi-no-ko-season-3-episode-7-subtitle-indonesia/"
      }
    ]
  },
  {
    "id": "a4",
    "name": "Animekuindo Recent",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Menampilkan daftar update episode anime subtitle Indonesia terbaru.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "recent",
        "type": "number",
        "required": true,
        "placeholder": "Selalu diisi nilai 1.",
        "defaultValue": "1"
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman pencarian.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "a5",
    "name": "Animekuindo Completed",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Menampilkan daftar anime tamat terbaru.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "completed",
        "type": "number",
        "required": true,
        "placeholder": "Selalu diisi nilai 1.",
        "defaultValue": "1"
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "as1",
    "name": "Animasu Search",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Mencari list anime sub-indo melalaui database Animasu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "search",
        "type": "string",
        "required": true,
        "placeholder": "Judul anime.",
        "defaultValue": "jujutsu kaisen"
      }
    ]
  },
  {
    "id": "as2",
    "name": "Animasu Details",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Dapatkan info detail genre, skor, episode dan sinopsis anime Animasu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "details",
        "type": "string",
        "required": true,
        "placeholder": "URL detail anime.",
        "defaultValue": "https://v1.animasu.work/anime/jujutsu-kaisen-subtitle-indo/"
      }
    ]
  },
  {
    "id": "as3",
    "name": "Animasu Stream",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Ambil link sreaming video Animasu resolusi 360p-720p.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "stream",
        "type": "string",
        "required": true,
        "placeholder": "URL episode streaming.",
        "defaultValue": "https://v1.animasu.work/nonton-jujutsu-kaisen-tv-episode-10-indo/"
      }
    ]
  },
  {
    "id": "as4",
    "name": "Animasu Ongoing",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat anime-anime ongoing yang sedang rilis setiap minggunya.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "ongoing",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": "1"
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Halaman list.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "as5",
    "name": "Animasu Completed",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat daftar anime yang sudah tamat/selesai tayang dari Animasu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "completed",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": "1"
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "as6",
    "name": "Animasu Popular",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat daftar anime terpopuler versi Animasu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "popular",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": "1"
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "as7",
    "name": "Animasu Schedule",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat jadwal tayang mingguan anime dari Animasu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "schedule",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "km1",
    "name": "Komiku Home",
    "method": "GET",
    "path": "/komiku/home",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Menampilkan halaman beranda komik/manga dari Komiku.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "km2",
    "name": "Komiku Latest",
    "method": "GET",
    "path": "/komiku/latest",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Menampilkan daftar update chapter terbaru dari Komiku.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "km3",
    "name": "Komiku Details",
    "method": "GET",
    "path": "/komiku/details",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mengambil detail informasi dan daftar chapter komik berdasarkan slug.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "slug",
        "type": "string",
        "required": true,
        "placeholder": "Slug judul komik.",
        "defaultValue": "yu-gi-oh-ocg-structures"
      }
    ]
  },
  {
    "id": "km4",
    "name": "Komiku Search",
    "method": "GET",
    "path": "/komiku/search",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mencari judul komik di Komiku berdasarkan kata kunci.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": true,
        "placeholder": "Kata kunci pencarian.",
        "defaultValue": "one piece"
      },
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "km5",
    "name": "Komiku Chapter",
    "method": "GET",
    "path": "/komiku/chapter",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mengambil gambar/halaman chapter komik berdasarkan slug.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "slug",
        "type": "string",
        "required": true,
        "placeholder": "Slug chapter komik.",
        "defaultValue": "..."
      }
    ]
  },
  {
    "id": "cv1",
    "name": "Brat Canvas",
    "method": "GET",
    "path": "/api/canvas/brat",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah teks menjadi format stiker/gambar bergaya tren minimalis Brat.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Kata-kata atau kalimat teks.",
        "defaultValue": "halo nexa"
      }
    ]
  },
  {
    "id": "cv2",
    "name": "Bratvid Canvas",
    "method": "GET",
    "path": "/api/canvas/bratvid",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah teks menjadi video klip animasi minimalis berlatar belakang neon hijau Brat.",
    "needKey": false,
    "keyParam": "",
    "outputType": "video",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks sticker.",
        "defaultValue": "halo nexa"
      }
    ]
  },
  {
    "id": "cv3",
    "name": "WMP1 Canvas",
    "method": "GET",
    "path": "/wmp1",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Render teks dalam visualisasi retro bergaya pemutar musik Windows Media Player v1.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Teks lirik, gunakan pembatas \"|\" untuk baris baru.",
        "defaultValue": "ngapain cemburu|kan|cuman sebatas|teman"
      }
    ]
  },
  {
    "id": "cv4",
    "name": "WMP2 Canvas",
    "method": "GET",
    "path": "/wmp2",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Render teks visualisasi audio bergaya Windows Media Player v2 retro.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Lirik teks dipisah dengan karakter \"|\".",
        "defaultValue": "ngapain cemburu|kan|cuman sebatas|teman"
      }
    ]
  },
  {
    "id": "cv5",
    "name": "Nokia Canvas",
    "method": "GET",
    "path": "/nokia",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup layar ponsel legendaris Nokia jadul berisikan sms kustom.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi SMS teks yang masuk.",
        "defaultValue": "kata-kata hari ini"
      },
      {
        "name": "from",
        "type": "string",
        "required": true,
        "placeholder": "Pengirim pesan SMS.",
        "defaultValue": "nexa"
      },
      {
        "name": "date",
        "type": "string",
        "required": false,
        "placeholder": "Tanggal opsional (Format: DD/MM/YYYY).",
        "defaultValue": "08/06/2026"
      },
      {
        "name": "time",
        "type": "string",
        "required": false,
        "placeholder": "Waktu opsional (Format: HH:MM).",
        "defaultValue": "12:00"
      },
      {
        "name": "title",
        "type": "string",
        "required": false,
        "placeholder": "Judul header layar.",
        "defaultValue": "nexa"
      }
    ]
  },
  {
    "id": "cv8",
    "name": "IQC",
    "method": "GET",
    "path": "/api/canvas/iqc",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat quote card seperti iphone.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks quote.",
        "defaultValue": "hasbunallah wa nikmal wakil"
      }
    ]
  },
  {
    "id": "cv9",
    "name": "TTQC (TikTok Quote Card)",
    "method": "GET",
    "path": "/ttqc",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat quote card bergaya tangkapan layar komentar/chat TikTok.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL foto profil pengguna.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/fRkHHO.jpeg"
      },
      {
        "name": "name",
        "type": "string",
        "required": true,
        "placeholder": "Nama pengguna yang ditampilkan.",
        "defaultValue": "NexaDev"
      },
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks quote/komentar.",
        "defaultValue": "halo gua nexa"
      }
    ]
  },
  {
    "id": "cv10",
    "name": "Fake FF solo",
    "method": "GET",
    "path": "/fakeff",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup profil game Free Fire versi 2 dengan dukungan karakter unicode pada nickname.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "usn",
        "type": "string",
        "required": true,
        "placeholder": "Nickname/username yang ditampilkan pada profil.",
        "defaultValue": "NexaDev"
      }
    ]
  },
  {
    "id": "cv17",
    "name": "Fake FF Squad",
    "method": "GET",
    "path": "/api/fakeff4/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup Free Fire mode Squad dengan 4 nickname pemain kustom.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "nickname1",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 1.",
        "defaultValue": "Satu"
      },
      {
        "name": "nickname2",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 2.",
        "defaultValue": "Dua"
      },
      {
        "name": "nickname3",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 3.",
        "defaultValue": "Tiga"
      },
      {
        "name": "nickname4",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 4.",
        "defaultValue": "Empat"
      }
    ]
  },
  {
    "id": "cv18",
    "name": "Fake FF Quintet",
    "method": "GET",
    "path": "/api/fakeff5/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup Free Fire mode Quintet dengan 5 nickname pemain kustom.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "nickname1",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 1.",
        "defaultValue": "A"
      },
      {
        "name": "nickname2",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 2.",
        "defaultValue": "B"
      },
      {
        "name": "nickname3",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 3.",
        "defaultValue": "C"
      },
      {
        "name": "nickname4",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 4.",
        "defaultValue": "D"
      },
      {
        "name": "nickname5",
        "type": "string",
        "required": true,
        "placeholder": "Nickname pemain 5.",
        "defaultValue": "E"
      }
    ]
  },
  {
    "id": "cv11",
    "name": "IQC Dark",
    "method": "GET",
    "path": "/iqc-dark",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat pertanyaan dengan tema gelap (dark mode), lengkap dengan gambar dan waktu.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks pertanyaan/quote.",
        "defaultValue": "aku lucu gak?"
      },
      {
        "name": "time",
        "type": "string",
        "required": false,
        "placeholder": "Waktu yang ditampilkan (Format: HH.MM).",
        "defaultValue": "01.27"
      },
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar pendukung yang ditampilkan pada card.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/fRkHHO.jpeg"
      }
    ]
  },
  {
    "id": "cv12",
    "name": "Instagram Story Image",
    "method": "GET",
    "path": "/igstory-img",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup tampilan Instagram Story lengkap dengan foto, avatar, dan nama pengguna.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "photo",
        "type": "string",
        "required": true,
        "placeholder": "URL foto utama story.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/jaoCqc.jpeg"
      },
      {
        "name": "avatar",
        "type": "string",
        "required": true,
        "placeholder": "URL foto profil/avatar pengguna.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/Mbasnl.jpeg"
      },
      {
        "name": "usn",
        "type": "string",
        "required": true,
        "placeholder": "Username pengguna.",
        "defaultValue": "nexadev"
      },
      {
        "name": "name",
        "type": "string",
        "required": true,
        "placeholder": "Nama tampilan (display name) pengguna.",
        "defaultValue": "Nexa"
      }
    ]
  },
  {
    "id": "cv13",
    "name": "Fake Call",
    "method": "GET",
    "path": "/fakecall",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup tampilan layar panggilan masuk (fake incoming call) dengan foto profil dan durasi kustom.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "ppurl",
        "type": "string",
        "required": true,
        "placeholder": "URL foto profil penelepon.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/SggiMA.jpeg"
      },
      {
        "name": "name",
        "type": "string",
        "required": true,
        "placeholder": "Nama penelepon yang ditampilkan.",
        "defaultValue": "NexaDev"
      },
      {
        "name": "duration",
        "type": "string",
        "required": true,
        "placeholder": "Durasi panggilan (Format: MM.SS).",
        "defaultValue": "19.45"
      }
    ]
  },
  {
    "id": "cv14",
    "name": "QCWA (Quote Card WhatsApp) + Gambar",
    "method": "GET",
    "path": "/qcwa",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat WhatsApp lengkap dengan lampiran gambar, mendukung mode terang/gelap.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "usn",
        "type": "string",
        "required": true,
        "placeholder": "Nama kontak pengirim pesan.",
        "defaultValue": "raja iblis"
      },
      {
        "name": "phone",
        "type": "string",
        "required": true,
        "placeholder": "Nomor telepon kontak (format internasional).",
        "defaultValue": "6287876034799"
      },
      {
        "name": "pp",
        "type": "string",
        "required": true,
        "placeholder": "URL foto profil kontak.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/BJLnsy.png"
      },
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks pesan chat.",
        "defaultValue": "btw ini my bini gw"
      },
      {
        "name": "mode",
        "type": "string",
        "required": false,
        "placeholder": "Tema tampilan: light atau dark (default: light).",
        "defaultValue": "light"
      },
      {
        "name": "tag",
        "type": "string",
        "required": false,
        "placeholder": "Label/tag tambahan pada gambar.",
        "defaultValue": "ara-ara"
      },
      {
        "name": "img",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar lampiran yang disertakan dalam chat.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/MRzOni.jpg"
      }
    ]
  },
  {
    "id": "cv15",
    "name": "QCWA (Quote Card WhatsApp)",
    "method": "GET",
    "path": "/qcwa",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat WhatsApp tanpa lampiran gambar, mendukung mode terang/gelap.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "usn",
        "type": "string",
        "required": true,
        "placeholder": "Nama kontak pengirim pesan.",
        "defaultValue": "raja iblis"
      },
      {
        "name": "phone",
        "type": "string",
        "required": true,
        "placeholder": "Nomor telepon kontak (format internasional).",
        "defaultValue": "6287876034799"
      },
      {
        "name": "pp",
        "type": "string",
        "required": true,
        "placeholder": "URL foto profil kontak.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/BJLnsy.png"
      },
      {
        "name": "text",
        "type": "string",
        "required": true,
        "placeholder": "Isi teks pesan chat.",
        "defaultValue": "btw ini my bini gw"
      },
      {
        "name": "mode",
        "type": "string",
        "required": false,
        "placeholder": "Tema tampilan: light atau dark (default: light).",
        "defaultValue": "light"
      },
      {
        "name": "tag",
        "type": "string",
        "required": false,
        "placeholder": "Label/tag tambahan pada gambar.",
        "defaultValue": "ara-ara"
      }
    ]
  },
  {
    "id": "cv16",
    "name": "Drake Meme",
    "method": "GET",
    "path": "/drakmeme",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat meme perbandingan klasik Drake dengan dua teks pilihan.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "text1",
        "type": "string",
        "required": true,
        "placeholder": "Teks atas (pilihan yang ditolak).",
        "defaultValue": "baso"
      },
      {
        "name": "text2",
        "type": "string",
        "required": true,
        "placeholder": "Teks bawah (pilihan yang disukai).",
        "defaultValue": "mieayam"
      }
    ]
  },
  {
    "id": "cv19",
    "name": "MP4 to ASCII Art",
    "method": "GET",
    "path": "/api/toascli/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah video MP4 menjadi video ASCII art full color.",
    "needKey": false,
    "keyParam": "",
    "outputType": "video",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL video MP4 yang ingin diubah ke ASCII art.",
        "defaultValue": "https://c.termai.cc/v130/lUwyo.mp4"
      }
    ]
  },
  {
    "id": "cv20",
    "name": "Music Card",
    "method": "GET",
    "path": "/api/musiccard/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat video MP4 kartu music player dari judul lagu dan nama artis.",
    "needKey": false,
    "keyParam": "",
    "outputType": "video",
    "params": [
      {
        "name": "lagu",
        "type": "string",
        "required": true,
        "placeholder": "Judul lagu.",
        "defaultValue": "amnesia"
      },
      {
        "name": "artis",
        "type": "string",
        "required": true,
        "placeholder": "Nama artis atau penyanyi.",
        "defaultValue": "Al-Ghazali"
      }
    ]
  },
  {
    "id": "cv21",
    "name": "Foto to ASCII Art",
    "method": "GET",
    "path": "/api/pngtoascli/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah foto menjadi gambar ASCII art.",
    "needKey": false,
    "keyParam": "",
    "outputType": "binary-png",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL foto yang ingin diubah ke ASCII art.",
        "defaultValue": "https://clooud.my.id/uploder/uploads/qifebjnteq.jpg"
      }
    ]
  },
  {
    "id": "cv22",
    "name": "Smeme",
    "method": "GET",
    "path": "/smeme",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat meme dari gambar dengan teks atas dan bawah.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL gambar yang ingin dijadikan meme.",
        "defaultValue": "https://picsum.photos/id/237/800/600.jpg"
      },
      {
        "name": "top",
        "type": "string",
        "required": true,
        "placeholder": "Teks bagian atas.",
        "defaultValue": "Halo bree"
      },
      {
        "name": "bottom",
        "type": "string",
        "required": true,
        "placeholder": "Teks bagian bawah.",
        "defaultValue": "Ini smeme"
      }
    ]
  },
  {
    "id": "r1",
    "name": "Random PAP",
    "method": "GET",
    "path": "/api/random/pap",
    "folder": "Random",
    "subfolder": "",
    "description": "Mengambil gambar PAP / foto kasual acak estetis dari server.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": []
  },
  {
    "id": "r2",
    "name": "Random Anime",
    "method": "GET",
    "path": "/api/random/anime",
    "folder": "Random",
    "subfolder": "",
    "description": "Mengambil gambar wallpaper / fanart anime acak kualitas HD.",
    "needKey": false,
    "keyParam": "",
    "outputType": "image",
    "params": []
  },
  {
    "id": "src1",
    "name": "MCPDL Search",
    "method": "GET",
    "path": "/api/mcpdl/",
    "folder": "Search",
    "subfolder": "",
    "description": "Mencari add-on, mod, skin, texture, atau map Minecraft PE/Bedrock dari MCPDL.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": true,
        "placeholder": "Kata kunci pencarian Minecraft.",
        "defaultValue": "lucky block"
      }
    ]
  },
  {
    "id": "nw1",
    "name": "FF News Feed",
    "method": "GET",
    "path": "/berita/ffnews/",
    "folder": "Berita",
    "subfolder": "",
    "description": "Mengambil berita, event, dan update terbaru seputar game Free Fire secara langsung.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": []
  },
  {
    "id": "in1",
    "name": "Info Gempa BMKG",
    "method": "GET",
    "path": "/tools/infogempa/",
    "folder": "Info",
    "subfolder": "",
    "description": "Menampilkan data seismik gempa bumi terbaru berskala di atas 5.0 SR langsung dari BMKG.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": []
  },
  {
    "id": "in2",
    "name": "Info Cuaca",
    "method": "GET",
    "path": "/api/cuaca",
    "folder": "Info",
    "subfolder": "",
    "description": "Cek informasi perkiraan cuaca kota tertentu secara real-time.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": true,
        "placeholder": "Nama kota atau wilayah.",
        "defaultValue": "bandung"
      },
      {
        "name": "index",
        "type": "number",
        "required": false,
        "placeholder": "Indeks hari/sesi cuaca.",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "in3",
    "name": "Metadata Channel",
    "method": "GET",
    "path": "/api/channel/",
    "folder": "Info",
    "subfolder": "",
    "description": "Mengambil informasi metadata dan detail dari saluran (channel) WhatsApp.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": true,
        "placeholder": "URL channel WhatsApp.",
        "defaultValue": "https://whatsapp.com/channel/0029Vb7TkCcD38CStrAMMb3N"
      }
    ]
  },
  {
    "id": "is1",
    "name": "Doa Harian",
    "method": "GET",
    "path": "/api/doa",
    "folder": "Islami",
    "subfolder": "",
    "description": "Kumpulan doa harian lengkap beserta transliterasi arab, latin, dan terjemahan bahasa Indonesia.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": []
  },
  {
    "id": "is2",
    "name": "Jadwal Sholat Docs",
    "method": "GET",
    "path": "/jadwalsholat/docs",
    "folder": "Islami",
    "subfolder": "",
    "description": "Dokumentasi endpoint, parameter apatch, dan string patch Jadwal Shalat API.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": []
  },
  {
    "id": "is3",
    "name": "Jadwal Sholat Provinsi",
    "method": "GET",
    "path": "/jadwalsholat/provinsi",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil daftar seluruh provinsi untuk jadwal shalat.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": []
  },
  {
    "id": "is4",
    "name": "Jadwal Sholat Kab/Kota",
    "method": "GET",
    "path": "/jadwalsholat/kabkota",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil daftar kabupaten/kota berdasarkan provinsi.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "provinsi",
        "type": "string",
        "required": true,
        "placeholder": "Nama provinsi.",
        "defaultValue": "Jawa Barat"
      }
    ]
  },
  {
    "id": "is5",
    "name": "Jadwal Sholat Bulanan",
    "method": "GET",
    "path": "/jadwalsholat/jadwal",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil jadwal shalat bulanan berdasarkan provinsi, kabupaten/kota, bulan, dan tahun.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "provinsi",
        "type": "string",
        "required": true,
        "placeholder": "Nama provinsi.",
        "defaultValue": "Jawa Barat"
      },
      {
        "name": "kabkota",
        "type": "string",
        "required": true,
        "placeholder": "Nama kabupaten/kota.",
        "defaultValue": "Kab. Kuningan"
      },
      {
        "name": "bulan",
        "type": "number",
        "required": true,
        "placeholder": "Nomor bulan (1-12).",
        "defaultValue": "12"
      },
      {
        "name": "tahun",
        "type": "number",
        "required": true,
        "placeholder": "Tahun (contoh: 2026).",
        "defaultValue": "2026"
      }
    ]
  },
  {
    "id": "is6",
    "name": "Jadwal Sholat Update Meta",
    "method": "GET",
    "path": "/jadwalsholat/meta",
    "folder": "Islami",
    "subfolder": "",
    "description": "Mengubah metadata provinsi, kabkota, bulan, tahun, dan bulan_nama pada cache jadwal.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "provinsi",
        "type": "string",
        "required": false,
        "placeholder": "Nama provinsi.",
        "defaultValue": "Jawa Barat"
      },
      {
        "name": "kabkota",
        "type": "string",
        "required": false,
        "placeholder": "Nama kabupaten/kota.",
        "defaultValue": "Kab. Kuningan"
      },
      {
        "name": "bulan",
        "type": "number",
        "required": false,
        "placeholder": "Nomor bulan.",
        "defaultValue": "12"
      },
      {
        "name": "tahun",
        "type": "number",
        "required": false,
        "placeholder": "Tahun.",
        "defaultValue": "2026"
      },
      {
        "name": "bulan_nama",
        "type": "string",
        "required": false,
        "placeholder": "Nama bulan.",
        "defaultValue": "Desember"
      }
    ]
  },
  {
    "id": "is7",
    "name": "Jadwal Sholat Single Patch",
    "method": "GET",
    "path": "/jadwalsholat/patch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch satu waktu shalat dan/atau metadata wilayah & periode.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "tanggal",
        "type": "string",
        "required": true,
        "placeholder": "Tanggal format YYYY-MM-DD.",
        "defaultValue": "2026-12-04"
      },
      {
        "name": "waktu",
        "type": "string",
        "required": true,
        "placeholder": "Waktu shalat (imsak, subuh, terbit, dhuha, dzuhur, ashar, maghrib, isya).",
        "defaultValue": "maghrib"
      },
      {
        "name": "jam",
        "type": "string",
        "required": true,
        "placeholder": "Jam format HH:MM.",
        "defaultValue": "18:05"
      },
      {
        "name": "bulan_nama",
        "type": "string",
        "required": false,
        "placeholder": "Nama bulan opsional.",
        "defaultValue": "Desember"
      }
    ]
  },
  {
    "id": "is8",
    "name": "Jadwal Sholat Array Patch",
    "method": "GET",
    "path": "/jadwalsholat/apatch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch banyak jadwal sekaligus memakai JSON array pada parameter apatch (atau patch[]).",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "apatch",
        "type": "string",
        "required": true,
        "placeholder": "JSON array jadwal yang ingin di-patch.",
        "defaultValue": "[{\"tanggal\":\"2026-12-04\",\"waktu\":\"maghrib\",\"jam\":\"18:05\"},{\"tanggal\":\"2026-12-05\",\"waktu\":\"subuh\",\"jam\":\"04:20\"}]"
      }
    ]
  },
  {
    "id": "is9",
    "name": "Jadwal Sholat String Patch",
    "method": "GET",
    "path": "/jadwalsholat/spatch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch jadwal memakai format string dipisah titik koma (;) dan pipe (|): YYYY-MM-DD|waktu|HH:MM.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "spatch",
        "type": "string",
        "required": true,
        "placeholder": "String patch format YYYY-MM-DD|waktu|HH:MM.",
        "defaultValue": "2026-12-04|maghrib|18:05;2026-12-05|subuh|04:20"
      }
    ]
  },
  {
    "id": "up1",
    "name": "File Uploader",
    "method": "POST",
    "path": "/uploder/",
    "folder": "Uploader",
    "subfolder": "",
    "description": "Unggah file multimedia (JPG, PNG, WEBP, MP3, MP4, dll) via form-data. Mengembalikan response JSON dengan data URL file, tipe, ukuran, dan masa kedaluwarsa.",
    "needKey": false,
    "keyParam": "",
    "outputType": "",
    "params": [
      {
        "name": "files[]",
        "type": "string",
        "required": true,
        "placeholder": "Berkas biner file unggahan (multipart/form-data)."
      }
    ]
  }
];
