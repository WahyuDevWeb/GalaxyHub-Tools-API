// Auto-synced from https://api.nexadev.my.id (builtin + index.php?action=endpoints)
// Total: 145 endpoints across 13 categories
// One-path API Key dashboard: https://api.nexadev.my.id/home

export const NEXA_API_BASE = "https://api.nexadev.my.id";
export const NEXA_DASHBOARD_URL = "https://api.nexadev.my.id/home";
export const NEXA_CODE_BASE = "https://code.nexadev.my.id";

export interface NexaEndpointParam {
  name: string;
  type: "text" | "number" | "boolean";
  required: boolean;
  placeholder: string;
  defaultValue: string;
}

export interface NexaEndpointDef {
  id: string;
  name: string;
  method: "GET" | "POST";
  path: string;
  folder: string;
  subfolder: string;
  description: string;
  outputType: string;
  needKey: boolean;
  keyParam: string;
  keyDesc: string;
  example: string;
  params: NexaEndpointParam[];
  updatedAt?: string;
}

export const NEXA_FOLDERS: string[] = [
  "AI",
  "Tools",
  "Downloader",
  "Anime",
  "Canvas",
  "Random",
  "Search",
  "Berita",
  "Info",
  "Islami",
  "MLBB",
  "Uploader",
  "SMM"
];

export const NEXA_ENDPOINTS: NexaEndpointDef[] = [
  {
    "id": "ai2",
    "name": "Suno AI Music",
    "method": "GET",
    "path": "/api/suno/",
    "folder": "AI",
    "subfolder": "",
    "description": "Membuat lagu/musik secara otomatis menggunakan Suno AI berdasarkan prompt, judul, dan style.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home.",
    "example": "https://api.nexadev.my.id/api/suno/?prompt=karnadia%2C%20patah%20hati%2C%20kenangan%2C%20malam%20sepi&title=sad&style=rock&instrument=true",
    "params": [
      {
        "name": "prompt",
        "type": "text",
        "required": true,
        "placeholder": "Deskripsi atau lirik lagu.",
        "defaultValue": ""
      },
      {
        "name": "title",
        "type": "text",
        "required": false,
        "placeholder": "Judul lagu.",
        "defaultValue": ""
      },
      {
        "name": "style",
        "type": "text",
        "required": false,
        "placeholder": "Genre/gaya musik (contoh: rock, pop, acoustic).",
        "defaultValue": ""
      },
      {
        "name": "instrument",
        "type": "boolean",
        "required": false,
        "placeholder": "Set true jika ingin musik tanpa vokal.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "ai3",
    "name": "Suno Task Status",
    "method": "GET",
    "path": "/api/sunotask/",
    "folder": "AI",
    "subfolder": "",
    "description": "Cek status dan ambil hasil pembuatan musik dari task ID Suno AI.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor.",
    "example": "https://api.nexadev.my.id/api/sunotask/?task_id=YOUR_TASK_ID",
    "params": [
      {
        "name": "task_id",
        "type": "text",
        "required": true,
        "placeholder": "Task ID hasil respon pembuatan musik Suno.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "ai4",
    "name": "Text2Music",
    "method": "GET",
    "path": "/api/text2music/",
    "folder": "AI",
    "subfolder": "",
    "description": "Mengubah deskripsi teks menjadi musik AI dengan durasi yang disesuaikan.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor.",
    "example": "https://api.nexadev.my.id/api/text2music/?prompt=karnadia%2C%20cinta%20yang%20hilang%2C%20malam%20sepi%2C%20sulit%20melupakan&duration=60",
    "params": [
      {
        "name": "prompt",
        "type": "text",
        "required": true,
        "placeholder": "Deskripsi teks musik yang ingin dibuat.",
        "defaultValue": ""
      },
      {
        "name": "duration",
        "type": "number",
        "required": false,
        "placeholder": "Durasi musik dalam detik (default: 60).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "ai5",
    "name": "Text2Music Get",
    "method": "GET",
    "path": "/api/text2musicget/",
    "folder": "AI",
    "subfolder": "",
    "description": "Mengambil hasil file audio dari task ID proses Text2Music.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor.",
    "example": "https://api.nexadev.my.id/api/text2musicget/?task_id=01bf52bb-27e6-4896-bddf-6adca95ddfb5",
    "params": [
      {
        "name": "task_id",
        "type": "text",
        "required": true,
        "placeholder": "Task ID hasil dari pembuatan Text2Music.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl1",
    "name": "Remove Background",
    "method": "GET",
    "path": "/tools/remove/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Hapus background gambar secara otomatis dengan deteksi AI tingkat tinggi.",
    "outputType": "binary-png",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/remove/?url=https://clooud.my.id/uploder/uploads/iTOxYD.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar JPG/PNG/WEBP yang ingin dihapus latarnya.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl3",
    "name": "NGL Spam",
    "method": "GET",
    "path": "/tools/nglspam/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Kirim pesan bertubi-tubi (spam) ke akun NGL berdasarkan link profil.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/nglspam/?url=https://ngl.link/username&pesan=hallo&jumlah=2",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "Link URL profil NGL tujuan.",
        "defaultValue": ""
      },
      {
        "name": "pesan",
        "type": "text",
        "required": true,
        "placeholder": "Isi pesan yang dikirim.",
        "defaultValue": ""
      },
      {
        "name": "jumlah",
        "type": "number",
        "required": true,
        "placeholder": "Jumlah pesan yang dikirim.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl4",
    "name": "HD Gambar",
    "method": "GET",
    "path": "/tools/hd/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Tingkatkan resolusi dan kualitas gambar secara otomatis menggunakan AI upscaling.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/hd/?image=https://images.unsplash.com/photo-1541963463532-d68292c34b19",
    "params": [
      {
        "name": "image",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar yang ingin ditingkatkan kualitasnya.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl5",
    "name": "Linkvertise Bypass",
    "method": "GET",
    "path": "/api/bypass",
    "folder": "Tools",
    "subfolder": "",
    "description": "Lewati link pendek otomatis seperti Linkvertise, Safelink, dll.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/bypass?url=https://linkvertise.com/519136/resource-pack-hd?o=sharing",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL link pendek yang ingin di-bypass.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl6",
    "name": "Cek Prime",
    "method": "GET",
    "path": "/api/cekprime/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Cek kalkulasi atau status point prime Nexa API.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/cekprime/?points=1000",
    "params": [
      {
        "name": "points",
        "type": "number",
        "required": true,
        "placeholder": "Jumlah point yang ingin dicek.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl7",
    "name": "Vote / Polling Channel",
    "method": "GET",
    "path": "/api/vote/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Kirim vote atau polling otomatis ke saluran/channel berdasarkan link polling dan nomor pilihan yang ditentukan.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/vote/?url=https://contoh.com/polling/123&number=1&key=YOUR_API_KEY",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "Link URL polling/vote di saluran tujuan.",
        "defaultValue": ""
      },
      {
        "name": "number",
        "type": "text",
        "required": true,
        "placeholder": "Nomor opsi pilihan polling yang ingin dipilih/dikirim.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl8",
    "name": "Autotrace",
    "method": "GET",
    "path": "/api/autotrace/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Ubah gambar raster/logo menjadi vektor secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/autotrace/?url=https%3A%2F%2Fcontoh.com%2Flogo.png",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar atau logo yang ingin di-trace.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl9",
    "name": "PNG to JPG",
    "method": "GET",
    "path": "/api/pngtojpg/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Konversi gambar format PNG menjadi JPG.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/pngtojpg/?url=https://contoh.com/gambar.png",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar PNG yang ingin dikonversi ke JPG.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl10",
    "name": "Bypass V2",
    "method": "GET",
    "path": "/api/bypassv2/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Lewati link pendek atau halaman unlock seperti link2unlock (versi 2).",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/bypassv2/?url=https://link2unlock.com/18219&key=",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL link pendek atau unlock yang ingin di-bypass.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "am3",
    "name": "AM Verif Custom",
    "method": "GET",
    "path": "/am/verif-custom/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Verifikasi AM Premium dengan orderId kustom.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/am/verif-custom/?key=&email=&link=&orderId=Caca-Dejavu",
    "params": [
      {
        "name": "email",
        "type": "text",
        "required": true,
        "placeholder": "Email akun AM.",
        "defaultValue": ""
      },
      {
        "name": "link",
        "type": "text",
        "required": true,
        "placeholder": "Link verifikasi yang diterima lewat email.",
        "defaultValue": ""
      },
      {
        "name": "orderId",
        "type": "text",
        "required": true,
        "placeholder": "Order ID kustom (contoh: Caca-Dejavu).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "tl11",
    "name": "MP4 to Foto Live",
    "method": "GET",
    "path": "/api/fotolive/",
    "folder": "Tools",
    "subfolder": "",
    "description": "Ubah video MP4 menjadi foto live (gambar bergerak).",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/fotolive/?url=https://c.termai.cc/v111/rlNTnHF.mp4",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL video MP4 yang ingin diubah menjadi foto live.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "dl1",
    "name": "AIO Downloader",
    "method": "GET",
    "path": "/api/aio",
    "folder": "Downloader",
    "subfolder": "",
    "description": "Unduh video, audio, atau reels dari TikTok, Instagram, YouTube, Facebook, Twitter, dll.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/aio?url=https://vt.tiktok.com/ZS2x9a9d",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL media video/reels dari platform sosial media.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "dl2",
    "name": "SoundCloud Downloader",
    "method": "GET",
    "path": "/api/soundcloud/",
    "folder": "Downloader",
    "subfolder": "",
    "description": "Unduh trek audio dari tautan SoundCloud.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/soundcloud/?url=https://soundcloud.com/jahseh-onfroy/criminal?utm_source=clipboard&utm_medium=text&utm_campaign=social_sharing",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL trek atau lagu SoundCloud.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "a1",
    "name": "Animekuindo Search",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Mencari judul anime subtitle Indonesia melalui database Animekuindo.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://apii.nexadev.my.id/anime?search=one+piece",
    "params": [
      {
        "name": "search",
        "type": "text",
        "required": true,
        "placeholder": "Kata kunci judul anime.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "a2",
    "name": "Animekuindo Details",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Dapatkan informasi lengkap, synopsis, genre, dan daftar episode dari Animekuindo.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://apii.nexadev.my.id/anime?details=https://s2.animekuindo.life/anime/oshi-no-ko-season-3-subtitle-indonesia/",
    "params": [
      {
        "name": "details",
        "type": "text",
        "required": true,
        "placeholder": "URL detail anime dari hasil pencarian.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "a3",
    "name": "Animekuindo Stream",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Dapatkan link streaming server video untuk episode tertentu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://apii.nexadev.my.id/anime?stream=https://s2.animekuindo.life/oshi-no-ko-season-3-episode-7-subtitle-indonesia/",
    "params": [
      {
        "name": "stream",
        "type": "text",
        "required": true,
        "placeholder": "URL streaming episode anime.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "a4",
    "name": "Animekuindo Recent",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Menampilkan daftar update episode anime subtitle Indonesia terbaru.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://apii.nexadev.my.id/anime?recent=1&page=1",
    "params": [
      {
        "name": "recent",
        "type": "number",
        "required": true,
        "placeholder": "Selalu diisi nilai 1.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman pencarian.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "a5",
    "name": "Animekuindo Completed",
    "method": "GET",
    "path": "/anime",
    "folder": "Anime",
    "subfolder": "Animekuindo",
    "description": "Menampilkan daftar anime tamat terbaru.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://apii.nexadev.my.id/anime?completed=1&page=1",
    "params": [
      {
        "name": "completed",
        "type": "number",
        "required": true,
        "placeholder": "Selalu diisi nilai 1.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as1",
    "name": "Animasu Search",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Mencari list anime sub-indo melalaui database Animasu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?search=jujutsu+kaisen",
    "params": [
      {
        "name": "search",
        "type": "text",
        "required": true,
        "placeholder": "Judul anime.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as2",
    "name": "Animasu Details",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Dapatkan info detail genre, skor, episode dan sinopsis anime Animasu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?details=https://v1.animasu.work/anime/jujutsu-kaisen-subtitle-indo/",
    "params": [
      {
        "name": "details",
        "type": "text",
        "required": true,
        "placeholder": "URL detail anime.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as3",
    "name": "Animasu Stream",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Ambil link sreaming video Animasu resolusi 360p-720p.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?stream=https://v1.animasu.work/nonton-jujutsu-kaisen-tv-episode-10-indo/",
    "params": [
      {
        "name": "stream",
        "type": "text",
        "required": true,
        "placeholder": "URL episode streaming.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as4",
    "name": "Animasu Ongoing",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat anime-anime ongoing yang sedang rilis setiap minggunya.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?ongoing=1&page=1",
    "params": [
      {
        "name": "ongoing",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Halaman list.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as5",
    "name": "Animasu Completed",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat daftar anime yang sudah tamat/selesai tayang dari Animasu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?completed=1&page=1",
    "params": [
      {
        "name": "completed",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as6",
    "name": "Animasu Popular",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat daftar anime terpopuler versi Animasu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?popular=1&page=1",
    "params": [
      {
        "name": "popular",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": true,
        "placeholder": "Nomor halaman.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "as7",
    "name": "Animasu Schedule",
    "method": "GET",
    "path": "/animasu",
    "folder": "Anime",
    "subfolder": "Animasu",
    "description": "Lihat jadwal tayang mingguan anime dari Animasu.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/animasu?schedule=1",
    "params": [
      {
        "name": "schedule",
        "type": "number",
        "required": true,
        "placeholder": "Nilai 1.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "km1",
    "name": "Komiku Home",
    "method": "GET",
    "path": "/komiku/home",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Menampilkan halaman beranda komik/manga dari Komiku.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komiku/home?page=1",
    "params": [
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "km2",
    "name": "Komiku Latest",
    "method": "GET",
    "path": "/komiku/latest",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Menampilkan daftar update chapter terbaru dari Komiku.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komiku/latest?page=1",
    "params": [
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "km3",
    "name": "Komiku Details",
    "method": "GET",
    "path": "/komiku/details",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mengambil detail informasi dan daftar chapter komik berdasarkan slug.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komiku/details?slug=yu-gi-oh-ocg-structures",
    "params": [
      {
        "name": "slug",
        "type": "text",
        "required": true,
        "placeholder": "Slug judul komik.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "km4",
    "name": "Komiku Search",
    "method": "GET",
    "path": "/komiku/search",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mencari judul komik di Komiku berdasarkan kata kunci.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komiku/search?q=one+piece&page=1",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": true,
        "placeholder": "Kata kunci pencarian.",
        "defaultValue": ""
      },
      {
        "name": "page",
        "type": "number",
        "required": false,
        "placeholder": "Nomor halaman (default: 1).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "km5",
    "name": "Komiku Chapter",
    "method": "GET",
    "path": "/komiku/chapter",
    "folder": "Anime",
    "subfolder": "Komiku",
    "description": "Mengambil gambar/halaman chapter komik berdasarkan slug.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komiku/chapter?slug=...",
    "params": [
      {
        "name": "slug",
        "type": "text",
        "required": true,
        "placeholder": "Slug chapter komik.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv1",
    "name": "Brat Canvas",
    "method": "GET",
    "path": "/api/canvas/brat",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah teks menjadi format stiker/gambar bergaya tren minimalis Brat.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/canvas/brat?text=halo%20nexa",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Kata-kata atau kalimat teks.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv2",
    "name": "Bratvid Canvas",
    "method": "GET",
    "path": "/api/canvas/bratvid",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah teks menjadi video klip animasi minimalis berlatar belakang neon hijau Brat.",
    "outputType": "video",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/canvas/bratvid?text=halo%20nexa",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks sticker.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv3",
    "name": "WMP1 Canvas",
    "method": "GET",
    "path": "/wmp1",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Render teks dalam visualisasi retro bergaya pemutar musik Windows Media Player v1.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/wmp1?text=ngapain+cemburu|kan|cuman+sebatas|teman",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Teks lirik, gunakan pembatas \"|\" untuk baris baru.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv4",
    "name": "WMP2 Canvas",
    "method": "GET",
    "path": "/wmp2",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Render teks visualisasi audio bergaya Windows Media Player v2 retro.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/wmp2?text=ngapain+cemburu|kan|cuman+sebatas|teman",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Lirik teks dipisah dengan karakter \"|\".",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv5",
    "name": "Nokia Canvas",
    "method": "GET",
    "path": "/nokia",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup layar ponsel legendaris Nokia jadul berisikan sms kustom.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/nokia?text=kata-kata+hari+ini&from=nexa&date=08/06/2026&time=12:00&title=nexa",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi SMS teks yang masuk.",
        "defaultValue": ""
      },
      {
        "name": "from",
        "type": "text",
        "required": true,
        "placeholder": "Pengirim pesan SMS.",
        "defaultValue": ""
      },
      {
        "name": "date",
        "type": "text",
        "required": false,
        "placeholder": "Tanggal opsional (Format: DD/MM/YYYY).",
        "defaultValue": ""
      },
      {
        "name": "time",
        "type": "text",
        "required": false,
        "placeholder": "Waktu opsional (Format: HH:MM).",
        "defaultValue": ""
      },
      {
        "name": "title",
        "type": "text",
        "required": false,
        "placeholder": "Judul header layar.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv8",
    "name": "IQC",
    "method": "GET",
    "path": "/api/canvas/iqc",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat quote card seperti iphone.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/canvas/iqc?text=hasbunallah+wa+nikmal+wakil",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks quote.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv9",
    "name": "TTQC (TikTok Quote Card)",
    "method": "GET",
    "path": "/ttqc",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat quote card bergaya tangkapan layar komentar/chat TikTok.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ttqc?url=https://clooud.my.id/uploder/uploads/fRkHHO.jpeg&name=NexaDev&text=halo+gua+nexa",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL foto profil pengguna.",
        "defaultValue": ""
      },
      {
        "name": "name",
        "type": "text",
        "required": true,
        "placeholder": "Nama pengguna yang ditampilkan.",
        "defaultValue": ""
      },
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks quote/komentar.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv10",
    "name": "Fake FF solo",
    "method": "GET",
    "path": "/fakeff",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup profil game Free Fire versi 2 dengan dukungan karakter unicode pada nickname.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/fakeff?usn=NexaDev",
    "params": [
      {
        "name": "usn",
        "type": "text",
        "required": true,
        "placeholder": "Nickname/username yang ditampilkan pada profil.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv17",
    "name": "Fake FF Squad",
    "method": "GET",
    "path": "/api/fakeff4/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup Free Fire mode Squad dengan 4 nickname pemain kustom.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/fakeff4/?nickname1=Satu&nickname2=Dua&nickname3=Tiga&nickname4=Empat",
    "params": [
      {
        "name": "nickname1",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 1.",
        "defaultValue": ""
      },
      {
        "name": "nickname2",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 2.",
        "defaultValue": ""
      },
      {
        "name": "nickname3",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 3.",
        "defaultValue": ""
      },
      {
        "name": "nickname4",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 4.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv18",
    "name": "Fake FF Quintet",
    "method": "GET",
    "path": "/api/fakeff5/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup Free Fire mode Quintet dengan 5 nickname pemain kustom.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/fakeff5/?nickname1=A&nickname2=B&nickname3=C&nickname4=D&nickname5=E",
    "params": [
      {
        "name": "nickname1",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 1.",
        "defaultValue": ""
      },
      {
        "name": "nickname2",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 2.",
        "defaultValue": ""
      },
      {
        "name": "nickname3",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 3.",
        "defaultValue": ""
      },
      {
        "name": "nickname4",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 4.",
        "defaultValue": ""
      },
      {
        "name": "nickname5",
        "type": "text",
        "required": true,
        "placeholder": "Nickname pemain 5.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv11",
    "name": "IQC Dark",
    "method": "GET",
    "path": "/iqc-dark",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat pertanyaan dengan tema gelap (dark mode), lengkap dengan gambar dan waktu.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/iqc-dark?text=aku+lucu+gak%3F&time=01.27&url=https://clooud.my.id/uploder/uploads/fRkHHO.jpeg",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks pertanyaan/quote.",
        "defaultValue": ""
      },
      {
        "name": "time",
        "type": "text",
        "required": false,
        "placeholder": "Waktu yang ditampilkan (Format: HH.MM).",
        "defaultValue": ""
      },
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar pendukung yang ditampilkan pada card.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv12",
    "name": "Instagram Story Image",
    "method": "GET",
    "path": "/igstory-img",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup tampilan Instagram Story lengkap dengan foto, avatar, dan nama pengguna.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/igstory-img?photo=https://clooud.my.id/uploder/uploads/jaoCqc.jpeg&avatar=https://clooud.my.id/uploder/uploads/Mbasnl.jpeg&usn=nexadev&name=Nexa",
    "params": [
      {
        "name": "photo",
        "type": "text",
        "required": true,
        "placeholder": "URL foto utama story.",
        "defaultValue": ""
      },
      {
        "name": "avatar",
        "type": "text",
        "required": true,
        "placeholder": "URL foto profil/avatar pengguna.",
        "defaultValue": ""
      },
      {
        "name": "usn",
        "type": "text",
        "required": true,
        "placeholder": "Username pengguna.",
        "defaultValue": ""
      },
      {
        "name": "name",
        "type": "text",
        "required": true,
        "placeholder": "Nama tampilan (display name) pengguna.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv13",
    "name": "Fake Call",
    "method": "GET",
    "path": "/fakecall",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Mockup tampilan layar panggilan masuk (fake incoming call) dengan foto profil dan durasi kustom.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/fakecall?ppurl=https://clooud.my.id/uploder/uploads/SggiMA.jpeg&name=NexaDev&duration=19.45",
    "params": [
      {
        "name": "ppurl",
        "type": "text",
        "required": true,
        "placeholder": "URL foto profil penelepon.",
        "defaultValue": ""
      },
      {
        "name": "name",
        "type": "text",
        "required": true,
        "placeholder": "Nama penelepon yang ditampilkan.",
        "defaultValue": ""
      },
      {
        "name": "duration",
        "type": "text",
        "required": true,
        "placeholder": "Durasi panggilan (Format: MM.SS).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv14",
    "name": "QCWA (Quote Card WhatsApp) + Gambar",
    "method": "GET",
    "path": "/qcwa",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat WhatsApp lengkap dengan lampiran gambar, mendukung mode terang/gelap.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/qcwa?usn=raja+iblis&phone=6287876034799&pp=https://clooud.my.id/uploder/uploads/BJLnsy.png&text=btw+ini+my+bini+gw&mode=light&tag=ara-ara&img=https://clooud.my.id/uploder/uploads/MRzOni.jpg",
    "params": [
      {
        "name": "usn",
        "type": "text",
        "required": true,
        "placeholder": "Nama kontak pengirim pesan.",
        "defaultValue": ""
      },
      {
        "name": "phone",
        "type": "text",
        "required": true,
        "placeholder": "Nomor telepon kontak (format internasional).",
        "defaultValue": ""
      },
      {
        "name": "pp",
        "type": "text",
        "required": true,
        "placeholder": "URL foto profil kontak.",
        "defaultValue": ""
      },
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks pesan chat.",
        "defaultValue": ""
      },
      {
        "name": "mode",
        "type": "text",
        "required": false,
        "placeholder": "Tema tampilan: light atau dark (default: light).",
        "defaultValue": ""
      },
      {
        "name": "tag",
        "type": "text",
        "required": false,
        "placeholder": "Label/tag tambahan pada gambar.",
        "defaultValue": ""
      },
      {
        "name": "img",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar lampiran yang disertakan dalam chat.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv15",
    "name": "QCWA (Quote Card WhatsApp)",
    "method": "GET",
    "path": "/qcwa",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Quote card bergaya chat WhatsApp tanpa lampiran gambar, mendukung mode terang/gelap.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/qcwa?usn=raja+iblis&phone=6287876034799&pp=https://clooud.my.id/uploder/uploads/BJLnsy.png&text=btw+ini+my+bini+gw&mode=light&tag=ara-ara",
    "params": [
      {
        "name": "usn",
        "type": "text",
        "required": true,
        "placeholder": "Nama kontak pengirim pesan.",
        "defaultValue": ""
      },
      {
        "name": "phone",
        "type": "text",
        "required": true,
        "placeholder": "Nomor telepon kontak (format internasional).",
        "defaultValue": ""
      },
      {
        "name": "pp",
        "type": "text",
        "required": true,
        "placeholder": "URL foto profil kontak.",
        "defaultValue": ""
      },
      {
        "name": "text",
        "type": "text",
        "required": true,
        "placeholder": "Isi teks pesan chat.",
        "defaultValue": ""
      },
      {
        "name": "mode",
        "type": "text",
        "required": false,
        "placeholder": "Tema tampilan: light atau dark (default: light).",
        "defaultValue": ""
      },
      {
        "name": "tag",
        "type": "text",
        "required": false,
        "placeholder": "Label/tag tambahan pada gambar.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv16",
    "name": "Drake Meme",
    "method": "GET",
    "path": "/drakmeme",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat meme perbandingan klasik Drake dengan dua teks pilihan.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/drakmeme?text1=baso&text2=mieayam",
    "params": [
      {
        "name": "text1",
        "type": "text",
        "required": true,
        "placeholder": "Teks atas (pilihan yang ditolak).",
        "defaultValue": ""
      },
      {
        "name": "text2",
        "type": "text",
        "required": true,
        "placeholder": "Teks bawah (pilihan yang disukai).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv19",
    "name": "MP4 to ASCII Art",
    "method": "GET",
    "path": "/api/toascli/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah video MP4 menjadi video ASCII art full color.",
    "outputType": "video",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/toascli/?url=https://c.termai.cc/v130/lUwyo.mp4",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL video MP4 yang ingin diubah ke ASCII art.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv20",
    "name": "Music Card",
    "method": "GET",
    "path": "/api/musiccard/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat video MP4 kartu music player dari judul lagu dan nama artis.",
    "outputType": "video",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/musiccard/?lagu=amnesia&artis=Al-Ghazali",
    "params": [
      {
        "name": "lagu",
        "type": "text",
        "required": true,
        "placeholder": "Judul lagu.",
        "defaultValue": ""
      },
      {
        "name": "artis",
        "type": "text",
        "required": true,
        "placeholder": "Nama artis atau penyanyi.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv21",
    "name": "Foto to ASCII Art",
    "method": "GET",
    "path": "/api/pngtoascli/",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Ubah foto menjadi gambar ASCII art.",
    "outputType": "binary-png",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/pngtoascli/?url=https://clooud.my.id/uploder/uploads/qifebjnteq.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL foto yang ingin diubah ke ASCII art.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "cv22",
    "name": "Smeme",
    "method": "GET",
    "path": "/smeme",
    "folder": "Canvas",
    "subfolder": "",
    "description": "Buat meme dari gambar dengan teks atas dan bawah.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexaadev.my.id/smeme?url=https://picsum.photos/id/237/800/600.jpg&top=Halo%20bree&bottom=Ini%20smeme",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL gambar yang ingin dijadikan meme.",
        "defaultValue": ""
      },
      {
        "name": "top",
        "type": "text",
        "required": true,
        "placeholder": "Teks bagian atas.",
        "defaultValue": ""
      },
      {
        "name": "bottom",
        "type": "text",
        "required": true,
        "placeholder": "Teks bagian bawah.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "r1",
    "name": "Random PAP",
    "method": "GET",
    "path": "/api/random/pap",
    "folder": "Random",
    "subfolder": "",
    "description": "Mengambil gambar PAP / foto kasual acak estetis dari server.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/random/pap",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "r2",
    "name": "Random Anime",
    "method": "GET",
    "path": "/api/random/anime",
    "folder": "Random",
    "subfolder": "",
    "description": "Mengambil gambar wallpaper / fanart anime acak kualitas HD.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/random/anime",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "src1",
    "name": "MCPDL Search",
    "method": "GET",
    "path": "/api/mcpdl/",
    "folder": "Search",
    "subfolder": "",
    "description": "Mencari add-on, mod, skin, texture, atau map Minecraft PE/Bedrock dari MCPDL.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/mcpdl/?q=lucky+block",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": true,
        "placeholder": "Kata kunci pencarian Minecraft.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "nw1",
    "name": "FF News Feed",
    "method": "GET",
    "path": "/berita/ffnews/",
    "folder": "Berita",
    "subfolder": "",
    "description": "Mengambil berita, event, dan update terbaru seputar game Free Fire secara langsung.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/berita/ffnews/",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "in1",
    "name": "Info Gempa BMKG",
    "method": "GET",
    "path": "/tools/infogempa/",
    "folder": "Info",
    "subfolder": "",
    "description": "Menampilkan data seismik gempa bumi terbaru berskala di atas 5.0 SR langsung dari BMKG.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/infogempa/",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "in2",
    "name": "Info Cuaca",
    "method": "GET",
    "path": "/api/cuaca",
    "folder": "Info",
    "subfolder": "",
    "description": "Cek informasi perkiraan cuaca kota tertentu secara real-time.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/cuaca?q=bandung&index=1",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": true,
        "placeholder": "Nama kota atau wilayah.",
        "defaultValue": ""
      },
      {
        "name": "index",
        "type": "number",
        "required": false,
        "placeholder": "Indeks hari/sesi cuaca.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "in3",
    "name": "Metadata Channel",
    "method": "GET",
    "path": "/api/channel/",
    "folder": "Info",
    "subfolder": "",
    "description": "Mengambil informasi metadata dan detail dari saluran (channel) WhatsApp.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/channel/?url=https://whatsapp.com/channel/0029Vb7TkCcD38CStrAMMb3N",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": true,
        "placeholder": "URL channel WhatsApp.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is1",
    "name": "Doa Harian",
    "method": "GET",
    "path": "/api/doa",
    "folder": "Islami",
    "subfolder": "",
    "description": "Kumpulan doa harian lengkap beserta transliterasi arab, latin, dan terjemahan bahasa Indonesia.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/doa",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "is2",
    "name": "Jadwal Sholat Docs",
    "method": "GET",
    "path": "/jadwalsholat/docs",
    "folder": "Islami",
    "subfolder": "",
    "description": "Dokumentasi endpoint, parameter apatch, dan string patch Jadwal Shalat API.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/docs",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "is3",
    "name": "Jadwal Sholat Provinsi",
    "method": "GET",
    "path": "/jadwalsholat/provinsi",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil daftar seluruh provinsi untuk jadwal shalat.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/provinsi",
    "params": [],
    "updatedAt": ""
  },
  {
    "id": "is4",
    "name": "Jadwal Sholat Kab/Kota",
    "method": "GET",
    "path": "/jadwalsholat/kabkota",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil daftar kabupaten/kota berdasarkan provinsi.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/kabkota?provinsi=Jawa%20Barat",
    "params": [
      {
        "name": "provinsi",
        "type": "text",
        "required": true,
        "placeholder": "Nama provinsi.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is5",
    "name": "Jadwal Sholat Bulanan",
    "method": "GET",
    "path": "/jadwalsholat/jadwal",
    "folder": "Islami",
    "subfolder": "",
    "description": "Ambil jadwal shalat bulanan berdasarkan provinsi, kabupaten/kota, bulan, dan tahun.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/jadwal?provinsi=Jawa%20Barat&kabkota=Kab.%20Kuningan&bulan=12&tahun=2026",
    "params": [
      {
        "name": "provinsi",
        "type": "text",
        "required": true,
        "placeholder": "Nama provinsi.",
        "defaultValue": ""
      },
      {
        "name": "kabkota",
        "type": "text",
        "required": true,
        "placeholder": "Nama kabupaten/kota.",
        "defaultValue": ""
      },
      {
        "name": "bulan",
        "type": "number",
        "required": true,
        "placeholder": "Nomor bulan (1-12).",
        "defaultValue": ""
      },
      {
        "name": "tahun",
        "type": "number",
        "required": true,
        "placeholder": "Tahun (contoh: 2026).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is6",
    "name": "Jadwal Sholat Update Meta",
    "method": "GET",
    "path": "/jadwalsholat/meta",
    "folder": "Islami",
    "subfolder": "",
    "description": "Mengubah metadata provinsi, kabkota, bulan, tahun, dan bulan_nama pada cache jadwal.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/meta?provinsi=Jawa%20Barat&kabkota=Kab.%20Kuningan&bulan=12&tahun=2026&bulan_nama=Desember",
    "params": [
      {
        "name": "provinsi",
        "type": "text",
        "required": false,
        "placeholder": "Nama provinsi.",
        "defaultValue": ""
      },
      {
        "name": "kabkota",
        "type": "text",
        "required": false,
        "placeholder": "Nama kabupaten/kota.",
        "defaultValue": ""
      },
      {
        "name": "bulan",
        "type": "number",
        "required": false,
        "placeholder": "Nomor bulan.",
        "defaultValue": ""
      },
      {
        "name": "tahun",
        "type": "number",
        "required": false,
        "placeholder": "Tahun.",
        "defaultValue": ""
      },
      {
        "name": "bulan_nama",
        "type": "text",
        "required": false,
        "placeholder": "Nama bulan.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is7",
    "name": "Jadwal Sholat Single Patch",
    "method": "GET",
    "path": "/jadwalsholat/patch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch satu waktu shalat dan/atau metadata wilayah & periode.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/patch?tanggal=2026-12-04&waktu=maghrib&jam=18:05&bulan_nama=Desember",
    "params": [
      {
        "name": "tanggal",
        "type": "text",
        "required": true,
        "placeholder": "Tanggal format YYYY-MM-DD.",
        "defaultValue": ""
      },
      {
        "name": "waktu",
        "type": "text",
        "required": true,
        "placeholder": "Waktu shalat (imsak, subuh, terbit, dhuha, dzuhur, ashar, maghrib, isya).",
        "defaultValue": ""
      },
      {
        "name": "jam",
        "type": "text",
        "required": true,
        "placeholder": "Jam format HH:MM.",
        "defaultValue": ""
      },
      {
        "name": "bulan_nama",
        "type": "text",
        "required": false,
        "placeholder": "Nama bulan opsional.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is8",
    "name": "Jadwal Sholat Array Patch",
    "method": "GET",
    "path": "/jadwalsholat/apatch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch banyak jadwal sekaligus memakai JSON array pada parameter apatch (atau patch[]).",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/apatch?apatch=%5B%7B%22tanggal%22%3A%222026-12-04%22%2C%22waktu%22%3A%22maghrib%22%2C%22jam%22%3A%2218%3A05%22%7D%2C%7B%22tanggal%22%3A%222026-12-05%22%2C%22waktu%22%3A%22subuh%22%2C%22jam%22%3A%2204%3A20%22%7D%5D",
    "params": [
      {
        "name": "apatch",
        "type": "text",
        "required": true,
        "placeholder": "JSON array jadwal yang ingin di-patch.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "is9",
    "name": "Jadwal Sholat String Patch",
    "method": "GET",
    "path": "/jadwalsholat/spatch",
    "folder": "Islami",
    "subfolder": "",
    "description": "Patch jadwal memakai format string dipisah titik koma (;) dan pipe (|): YYYY-MM-DD|waktu|HH:MM.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/jadwalsholat/spatch?spatch=2026-12-04%7Cmaghrib%7C18%3A05%3B2026-12-05%7Csubuh%7C04%3A20",
    "params": [
      {
        "name": "spatch",
        "type": "text",
        "required": true,
        "placeholder": "String patch format YYYY-MM-DD|waktu|HH:MM.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "ml1",
    "name": "Build ML",
    "method": "GET",
    "path": "/api/buildml/",
    "folder": "MLBB",
    "subfolder": "",
    "description": "Mengambil rekomendasi build item, emblem, dan spell hero Mobile Legends.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/buildml/?hero=fanny&key=",
    "params": [
      {
        "name": "hero",
        "type": "text",
        "required": true,
        "placeholder": "Nama hero Mobile Legends (contoh: fanny).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "ml2",
    "name": "Stalker ML",
    "method": "GET",
    "path": "/api/stalkml/",
    "folder": "MLBB",
    "subfolder": "",
    "description": "Mengecek informasi profil dan nickname akun Mobile Legends berdasarkan User ID dan Zone ID.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/stalkml/?id=12345678&zone=1234&key=",
    "params": [
      {
        "name": "id",
        "type": "text",
        "required": true,
        "placeholder": "User ID akun Mobile Legends.",
        "defaultValue": ""
      },
      {
        "name": "zone",
        "type": "text",
        "required": true,
        "placeholder": "Zone ID / Server ID akun Mobile Legends.",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "up1",
    "name": "File Uploader",
    "method": "POST",
    "path": "/uploder/",
    "folder": "Uploader",
    "subfolder": "",
    "description": "Unggah file multimedia (JPG, PNG, WEBP, MP3, MP4, dll) via form-data. Mengembalikan response JSON dengan data URL file, tipe, ukuran, dan masa kedaluwarsa.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://clooud.my.id/uploder/",
    "params": [
      {
        "name": "files[]",
        "type": "text",
        "required": true,
        "placeholder": "Berkas biner file unggahan (multipart/form-data).",
        "defaultValue": ""
      }
    ],
    "updatedAt": ""
  },
  {
    "id": "custom_1784239677_7529",
    "name": "Komik indo search",
    "method": "GET",
    "path": "/komik",
    "folder": "Anime",
    "subfolder": "komikindo",
    "description": "Mencari judul komik subtitle Indonesia melalui database komik indo",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik?q=nano",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "nano machine",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-18T17:32:35+00:00"
  },
  {
    "id": "custom_1784239874_7804",
    "name": "komik indo stream",
    "method": "GET",
    "path": "/komik",
    "folder": "Anime",
    "subfolder": "komikindo",
    "description": "Dapatkan link streaming server gambar untuk episode tertentu",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik?slug=the-great-ruler-chapter-304",
    "params": [
      {
        "name": "slug",
        "type": "text",
        "required": false,
        "placeholder": "the-great-ruler-chapter-304",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-19T12:28:03+00:00"
  },
  {
    "id": "custom_1784239968_5596",
    "name": "komik indo update",
    "method": "GET",
    "path": "/komik",
    "folder": "Anime",
    "subfolder": "komikindo",
    "description": "dapatkan update komik indo",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik?page=1",
    "params": [
      {
        "name": "page",
        "type": "text",
        "required": false,
        "placeholder": "1",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-19T12:28:15+00:00"
  },
  {
    "id": "custom_1784240037_6387",
    "name": "komik indo daftar",
    "method": "GET",
    "path": "/komik/daftar",
    "folder": "Anime",
    "subfolder": "komikindo",
    "description": "ambil daftar komik indo",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik/daftar?page=1",
    "params": [
      {
        "name": "page",
        "type": "text",
        "required": false,
        "placeholder": "1",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-18T17:33:29+00:00"
  },
  {
    "id": "custom_1784240149_8544",
    "name": "komik indo details",
    "method": "GET",
    "path": "/komik",
    "folder": "Anime",
    "subfolder": "komik indo",
    "description": "Dapatkan info detail genre, skor, episode dan sinopsis komik indo.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik?slug=the-great-ruler",
    "params": [
      {
        "name": "slug",
        "type": "text",
        "required": false,
        "placeholder": "the-great-ruler",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-19T12:28:32+00:00"
  },
  {
    "id": "custom_1784240212_3024",
    "name": "komik indo page",
    "method": "GET",
    "path": "/komik",
    "folder": "Anime",
    "subfolder": "komikindo",
    "description": "ambil page dari komik indo",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/komik?page=2",
    "params": [
      {
        "name": "page",
        "type": "text",
        "required": false,
        "placeholder": "2",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-18T17:34:00+00:00"
  },
  {
    "id": "custom_1784280649_2399",
    "name": "Reaction Channel",
    "method": "GET",
    "path": "/api/rch",
    "folder": "Tools",
    "subfolder": "reaction",
    "description": "gunakan reaction untuk react emoji pada massage channel WhatsApp kalian",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/api/rch?url=&reaction=&key=",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://whatsapp.com/channel/0029Vb7TkCcD38CStrAMMb3N/4550",
        "defaultValue": ""
      },
      {
        "name": "reaction",
        "type": "text",
        "required": false,
        "placeholder": "🔥",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-17T09:30:49+00:00"
  },
  {
    "id": "custom_1784291589_6194",
    "name": "Fake ff duo",
    "method": "GET",
    "path": "/fakeffduo",
    "folder": "Canvas",
    "subfolder": "Fakeffduo",
    "description": "buat Fake ff duo mu sekarang 🔥",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/fakeffduo/?nickname1=nexa&nickname2=nexaa",
    "params": [
      {
        "name": "nickname1",
        "type": "text",
        "required": false,
        "placeholder": "NexaDev",
        "defaultValue": ""
      },
      {
        "name": "nickname2",
        "type": "text",
        "required": false,
        "placeholder": "Xy Pemula",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-16T18:41:16+00:00"
  },
  {
    "id": "custom_1784539626_3839",
    "name": "chat Gpt3",
    "method": "GET",
    "path": "/ai/chatgptpro",
    "folder": "AI",
    "subfolder": "",
    "description": "Ai Endpoint Chat Gpt3",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/chatgptpro/?q=apa%20itu%20axios",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "apa itu axios",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T09:27:06+00:00"
  },
  {
    "id": "custom_1784540073_8363",
    "name": "chat gpt4",
    "method": "GET",
    "path": "/ai/gpt4",
    "folder": "AI",
    "subfolder": "gpt4",
    "description": "Endpoint API untuk interaksi tanya-jawab dan pemrosesan teks menggunakan model AI GPT-4.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/gpt4/?q=apa%20itu%20php",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "apa itu php",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T09:34:33+00:00"
  },
  {
    "id": "custom_1784541516_2391",
    "name": "felo ai",
    "method": "GET",
    "path": "/ai/felo",
    "folder": "AI",
    "subfolder": "felo",
    "description": "Endpoint pencarian cerdas berbasis Felo AI untuk memberikan jawaban terstruktur beserta referensi informasi dari internet.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/felo/?q=apa%20itu%20javascript",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "apa itu javascript",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T09:58:36+00:00"
  },
  {
    "id": "custom_1784542772_1778",
    "name": "Meta Llama 7.1",
    "method": "GET",
    "path": "/ai/llama",
    "folder": "AI",
    "subfolder": "Llama",
    "description": "Endpoint kecerdasan buatan berbasis Llama untuk menjawab pertanyaan, pemrosesan teks, dan tugas percakapan umum.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/llama/?q=apa%20itu%20php",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "apa itu php",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T10:19:32+00:00"
  },
  {
    "id": "custom_1784547223_8158",
    "name": "quote bucin",
    "method": "GET",
    "path": "/api/random/quotebucin",
    "folder": "Random",
    "subfolder": "quotebucin",
    "description": "Endpoint untuk mendapatkan kata-kata romantis/bucin acak dalam format JSON.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/random/quotebucin/",
    "params": [],
    "updatedAt": "2026-07-20T11:34:41+00:00"
  },
  {
    "id": "custom_1784547842_6557",
    "name": "deepsek ai",
    "method": "GET",
    "path": "/ai/deepsek",
    "folder": "AI",
    "subfolder": "deepsek",
    "description": "AI berbasis DeepSeek dengan reasoning mendalam. Selalu menampilkan proses berpikir (think) dan jawaban akhir.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/deepsek/?text=apa+nodejs",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": false,
        "placeholder": "apa itu node.js",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T11:44:02+00:00"
  },
  {
    "id": "custom_1784548512_7396",
    "name": "yt search",
    "method": "GET",
    "path": "/tools/ytsearch",
    "folder": "Search",
    "subfolder": "ytsearch",
    "description": "YouTube Search",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/ytsearch/?q=karna+kamu",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "karna kamu",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-15T00:48:24+00:00"
  },
  {
    "id": "custom_1784549869_3234",
    "name": "spotify play",
    "method": "GET",
    "path": "/api/spotifyplay",
    "folder": "Downloader",
    "subfolder": "spotifyplay",
    "description": "Endpoint pencarian dan pemutar lagu Spotify untuk mengunduh audio serta mengambil metadata musik secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/spotifyplay/?q=karna+kamu",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "karna kamu",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T12:17:49+00:00"
  },
  {
    "id": "custom_1784550694_2828",
    "name": "yt play",
    "method": "GET",
    "path": "/api/ytplay",
    "folder": "Downloader",
    "subfolder": "ytplay",
    "description": "Endpoint pencarian dan pemutar media YouTube untuk mengunduh audio serta mengambil metadata secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ytplay/?q=alone",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "cocomelon",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-09-08T01:54:17+00:00"
  },
  {
    "id": "custom_1784551346_6446",
    "name": "apple music",
    "method": "GET",
    "path": "/api/applemusic",
    "folder": "Downloader",
    "subfolder": "apple music",
    "description": "Endpoint pengunduh lagu Apple Music untuk mengunduh audio MP3 dan mengambil metadata lagu secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/applemusic/?url=https://music.apple.com/us/song/unholy-confessions/898356745",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://music.apple.com/us/song/unholy-confessions/898356745",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T12:42:26+00:00"
  },
  {
    "id": "custom_1784576901_1889",
    "name": "Instagram download  (All post types)",
    "method": "GET",
    "path": "/api/ig",
    "folder": "Downloader",
    "subfolder": "Instagram",
    "description": "Endpoint pengunduh konten Instagram untuk mengunduh foto, video, Reels, atau Carousel secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ig/?url=https://www.instagram.com/reel/Da_eH4pva9C/?igsh=MWpzNXdhbjE1cjZmOA==",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://www.instagram.com/reel/Da_eH4pva9C/?igsh=MWpzNXdhbjE1cjZmOA==",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T19:48:21+00:00"
  },
  {
    "id": "custom_1784577180_6296",
    "name": "Facebook downloader",
    "method": "GET",
    "path": "/api/fb",
    "folder": "Downloader",
    "subfolder": "Facebook",
    "description": "Endpoint pengunduh video Facebook untuk mengunduh video publik dalam kualitas SD/HD secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/fb/?url=https://www.facebook.com/share/r/176Gd2Y3F5/",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://api.nexadev.my.id/api/fb/?url=https://www.facebook.com/share/r/176Gd2Y3F5/",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T19:53:00+00:00"
  },
  {
    "id": "custom_1784577622_9870",
    "name": "capcut downloader",
    "method": "GET",
    "path": "/api/capcut",
    "folder": "Downloader",
    "subfolder": "capcut",
    "description": "Endpoint pengunduh video dan template CapCut tanpa watermark secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/capcut/?url=https://www.capcut.com/tv2/ZSXXSAX2q/",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://www.capcut.com/tv2/ZSXXSAX2q/",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T20:00:22+00:00"
  },
  {
    "id": "custom_1784578651_4610",
    "name": "snaptik",
    "method": "GET",
    "path": "/api/snaptik/",
    "folder": "Downloader",
    "subfolder": "snaptik",
    "description": "Endpoint pengunduh video TikTok tanpa watermark untuk mengunduh media dan audio secara instan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/snaptik/?url=https://vt.tiktok.com/ZSXXAnbkc/",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url link vidio tiktok",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T20:19:36+00:00"
  },
  {
    "id": "custom_1784579293_2423",
    "name": "AL-Quran",
    "method": "GET",
    "path": "/api/quran/",
    "folder": "Islami",
    "subfolder": "quran",
    "description": "Endpoint pencarian ayat Al-Qur'an untuk mengambil teks Arab, latin, dan terjemahan berdasarkan nomor surah dan ayat.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/quran/?surah=1&ayat=1",
    "params": [
      {
        "name": "surah",
        "type": "text",
        "required": false,
        "placeholder": "2",
        "defaultValue": ""
      },
      {
        "name": "ayat",
        "type": "text",
        "required": false,
        "placeholder": "1",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-10T15:46:44+00:00"
  },
  {
    "id": "custom_1784580105_8861",
    "name": "AM Premium - Send",
    "method": "GET",
    "path": "/am/send/",
    "folder": "Tools",
    "subfolder": "amsend",
    "description": "Kirim permintaan verifikasi/aktivasi akun Amazon Prime ke alamat email tujuan",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/am/send/?email=&key=YOUR_KEY",
    "params": [
      {
        "name": "email",
        "type": "text",
        "required": false,
        "placeholder": "isi dengan email kamu",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T20:41:45+00:00"
  },
  {
    "id": "custom_1784580225_1833",
    "name": "AM Premium - Verif",
    "method": "GET",
    "path": "/am/verif/",
    "folder": "Tools",
    "subfolder": "amverif",
    "description": "Verifikasi akun menggunakan link/kode konfirmasi yang diterima melalui email.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/am/verif/?email=user@email.com&link=https://alight-creative.firebaseapp.com/__/auth/links?link=https://alightcreative.com/auth_action/?apiKey%3DAIzaSyDrZ9jr_Y16lt&key=YOUR_KEY",
    "params": [
      {
        "name": "email",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      },
      {
        "name": "link",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-20T20:47:00+00:00"
  },
  {
    "id": "custom_1784687415_2512",
    "name": "AL-Quran Full audio",
    "method": "GET",
    "path": "/api/quranaudio/",
    "folder": "Islami",
    "subfolder": "quranaudio",
    "description": "Quran Audio API Wrapper adalah skrip/endpoint berbasis PHP yang mengambil data ayat Al-Qur'an beserta audio bacaannya secara otomatis, kemudian menyajikannya kembali dalam format JSON yang rapi",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/quranaudio/?surah=1&surat=1&mode=full",
    "params": [
      {
        "name": "surah",
        "type": "text",
        "required": false,
        "placeholder": "1",
        "defaultValue": ""
      },
      {
        "name": "surat",
        "type": "text",
        "required": false,
        "placeholder": "1",
        "defaultValue": ""
      },
      {
        "name": "mode",
        "type": "text",
        "required": false,
        "placeholder": "full",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-10T15:58:40+00:00"
  },
  {
    "id": "custom_1784766765_1656",
    "name": "Instagram view",
    "method": "GET",
    "path": "/api/instagramview/",
    "folder": "SMM",
    "subfolder": "Instagramview",
    "description": "api Untuk suntik Instagram Reals vidio",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/api/instagramview/?url=&quantity=100",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url reals vidio",
        "defaultValue": ""
      },
      {
        "name": "quantity",
        "type": "text",
        "required": false,
        "placeholder": "jumlah",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-23T00:32:45+00:00"
  },
  {
    "id": "custom_1784776312_3257",
    "name": "WhatsApp Channel member",
    "method": "GET",
    "path": "/api/channelmem/",
    "folder": "SMM",
    "subfolder": "WhatsApp",
    "description": "Api Endpoint untuk menambah Member saluran",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/api/channelmem/?url=&quantity=",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan link channel kamu",
        "defaultValue": ""
      },
      {
        "name": "quantity",
        "type": "text",
        "required": false,
        "placeholder": "jumlah",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-23T03:11:52+00:00"
  },
  {
    "id": "custom_1784788119_6741",
    "name": "toqr",
    "method": "GET",
    "path": "/tools/toqr",
    "folder": "Tools",
    "subfolder": "toqr",
    "description": "buat url jadi QR",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/tools/toqr/?url=https://clooud.my.id/uploder/uploads/ISsVGW.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url foto dll bebas",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-23T06:28:39+00:00"
  },
  {
    "id": "custom_1785072413_9881",
    "name": "Spotify",
    "method": "GET",
    "path": "/api/spotify",
    "folder": "Downloader",
    "subfolder": "spotify",
    "description": "Mengambil metadata lengkap lagu Spotify beserta direct link unduhan MP3 dalam format JSON.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/spotify/?url=https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=jEdF4DG3R2ShotykgqJE4A&utm_source=copy-link",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=jEdF4DG3R2ShotykgqJE4A&utm_source=copy-link",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-26T13:26:53+00:00"
  },
  {
    "id": "custom_1785073255_3082",
    "name": "Instagram Stories",
    "method": "GET",
    "path": "/api/igstories/",
    "folder": "Downloader",
    "subfolder": "igstories",
    "description": "API untuk mengambil seluruh media Instagram Story aktif (foto/video) dari username tertentu dalam bentuk array media JSON.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/igstories/?username=",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username Ig nya",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-26T13:40:55+00:00"
  },
  {
    "id": "custom_1785127663_2096",
    "name": "mediafire",
    "method": "GET",
    "path": "/api/mediafire",
    "folder": "Downloader",
    "subfolder": "alok",
    "description": "API untuk melakukan bypass dan meng-extrak direct download link dari URL Mediafire beserta informasi file nama file, ukuran, tipe MIME",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/mediafire/?url=https://www.mediafire.com/file/v7rlj8ngxj1621f/Nexa_Bot_v1.0.0.zip/file",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url nya",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-27T04:48:21+00:00"
  },
  {
    "id": "custom_1785129748_6180",
    "name": "upscale",
    "method": "GET",
    "path": "/api/upscale",
    "folder": "Tools",
    "subfolder": "upscale",
    "description": "API untuk memperjelas, menjernihkan, dan meningkatkan resolusi gambar (HD Image Upscaling) secara otomatis dari URL gambar.",
    "outputType": "image",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/upscale/?url=https://clooud.my.id/uploder/uploads/QdhzJe.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "kasih gambar nya pakai url uploder.nexadev.my.id",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-27T05:22:28+00:00"
  },
  {
    "id": "custom_1785133957_8366",
    "name": "upscale v1",
    "method": "GET",
    "path": "/api/upscale1",
    "folder": "Tools",
    "subfolder": "upscalev1",
    "description": "API generasi terbaru untuk meng-upscale dan memperjelas resolusi gambar secara instan dengan kustomisasi tingkat perbesaran (resolusi), langsung mengembalikan raw binary image.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/upscale1/?url=https://clooud.my.id/uploder/uploads/QdhzJe.jpg&resolusi=4",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "https://clooud.my.id/uploder/uploads/QdhzJe.jpg",
        "defaultValue": ""
      },
      {
        "name": "resolusi",
        "type": "text",
        "required": false,
        "placeholder": "2/4",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-27T06:32:37+00:00"
  },
  {
    "id": "custom_1785134286_4890",
    "name": "pinterest",
    "method": "GET",
    "path": "/api/pin",
    "folder": "Downloader",
    "subfolder": "pinv2",
    "description": "API untuk mengunduh media dari link Pinterest (berupa gambar kualitas tinggi atau video MP3/MP4) beserta detail metadata postingan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/pin/?url=https://pin.it/5TJ3CCrNF",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url kamu",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-27T06:38:06+00:00"
  },
  {
    "id": "custom_1785291454_6894",
    "name": "wink",
    "method": "GET",
    "path": "/api/wink",
    "folder": "Tools",
    "subfolder": "wink",
    "description": "API berbasis AI untuk menganimasi foto wajah statis dengan (wink) dan memperjelas detail wajah secara otomatis dari URL gambar.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/wink/?url=https://clooud.my.id/uploder/uploads/XIxbPP.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url gambar",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T02:17:34+00:00"
  },
  {
    "id": "custom_1785292336_2504",
    "name": "ytmp4",
    "method": "GET",
    "path": "/api/ytmp4",
    "folder": "Downloader",
    "subfolder": "ytmp4",
    "description": "API untuk mengunduh video atau audio dari YouTube dengan kustomisasi tipe media (video/audio) dan pilihan kualitas resolusi (360p, 720p, 1080p) beserta metadata lengkap video.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ytmp4/?url=https://youtu.be/gQmLrZw5Jlg?si=LZWsf2kY90HG9nEo&type=video&quality=720p",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan link yt",
        "defaultValue": ""
      },
      {
        "name": "type",
        "type": "text",
        "required": false,
        "placeholder": "video/audio",
        "defaultValue": ""
      },
      {
        "name": "quality",
        "type": "text",
        "required": false,
        "placeholder": "720p",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T02:32:16+00:00"
  },
  {
    "id": "custom_1785292774_7205",
    "name": "Spotify playlist",
    "method": "GET",
    "path": "/api/spotifypl",
    "folder": "Downloader",
    "subfolder": "Spotifyplaylist",
    "description": "API untuk mengambil detail metadata lagu Spotify (judul, artis, thumbnail, durasi, preview audio) beserta direct link unduhan MP3 secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/spotifypl/?url=https://open.spotify.com/playlist/6Tp1XghEcLfAsZfwHZA6dK?si=FtE2Y1DsSKiy5csMSmrYXw&utm_source=copy-link&pi=TXUyK1-lRRKQC",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url playlist",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T02:39:34+00:00"
  },
  {
    "id": "custom_1785293294_3057",
    "name": "YouTube playlist",
    "method": "GET",
    "path": "/api/ytplaylist",
    "folder": "Downloader",
    "subfolder": "YouTube playlist",
    "description": "API untuk mengamankan daftar seluruh video dari playlist YouTube secara sekaligus, lengkap dengan informasi channel, total durasi, daftar item, serta link unduhan.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ytplaylist/?url=https://youtube.com/playlist?list=PLnQvfeVegcJbjCnML6FdusK-rl-oDRMXJ&si=5Y98HQ_qMhovarVr",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url playlist",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T02:48:14+00:00"
  },
  {
    "id": "custom_1785293718_6414",
    "name": "yt video",
    "method": "GET",
    "path": "/api/ytvideo",
    "folder": "Downloader",
    "subfolder": "ytvideo",
    "description": "API untuk melakukan pencarian video berdasarkan kata kunci (query) beserta informasi detail video dan direct link unduhan secara otomatis",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ytvideo/?q=cacamelon",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "masukan judul video",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T02:55:41+00:00"
  },
  {
    "id": "custom_1785294130_4213",
    "name": "c.ai",
    "method": "GET",
    "path": "/ai/cai",
    "folder": "AI",
    "subfolder": "cai",
    "description": "API untuk melakukan pencarian karakter AI di platform Character.AI berdasarkan kata kunci (query), mengembalikan daftar bot/karakter lengkap beserta Character ID, avatar, dan deskripsi profilnya.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/cai/?q=sukuna",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "sukuna",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T03:02:54+00:00"
  },
  {
    "id": "custom_1785329516_6185",
    "name": "stalker ff",
    "method": "GET",
    "path": "/api/ff",
    "folder": "Tools",
    "subfolder": "stalkerff",
    "description": "API untuk memverifikasi dan mengambil Nickname/In-Game Name (IGN) akun Free Fire berdasarkan User ID secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ff/?id=7606762852",
    "params": [
      {
        "name": "id",
        "type": "text",
        "required": false,
        "placeholder": "masukan id ff",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T12:51:56+00:00"
  },
  {
    "id": "custom_1785330076_3438",
    "name": "stalker ml",
    "method": "GET",
    "path": "/api/ml",
    "folder": "Tools",
    "subfolder": "stalkerml",
    "description": "API untuk memverifikasi serta mengekstrak Nickname/In-Game Name (IGN) akun Mobile Legends: Bang Bang berdasarkan User ID dan Server/Zone ID secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ml/?id=134972929&zone=2687",
    "params": [
      {
        "name": "id",
        "type": "text",
        "required": false,
        "placeholder": "masukan id",
        "defaultValue": ""
      },
      {
        "name": "zone",
        "type": "text",
        "required": false,
        "placeholder": "masukan zone",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:01:36+00:00"
  },
  {
    "id": "custom_1785330594_5348",
    "name": "stalker pubg",
    "method": "GET",
    "path": "/api/pubg",
    "folder": "Tools",
    "subfolder": "pubg",
    "description": "API untuk memverifikasi serta mengambil Nickname/In-Game Name (IGN) akun PUBG Mobile berdasarkan Character ID/User ID secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/pubg/?id=5119961143",
    "params": [
      {
        "name": "id",
        "type": "text",
        "required": false,
        "placeholder": "masukan id PUBG mu wok",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:09:54+00:00"
  },
  {
    "id": "custom_1785330922_6030",
    "name": "Roblox Stalker",
    "method": "GET",
    "path": "/api/roblox",
    "folder": "Tools",
    "subfolder": "roblox",
    "description": "API untuk memverifikasi dan mengambil informasi lengkap profil pengguna Roblox (User ID, status, tanggal bergabung, avatar, bio, dll) berdasarkan username secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/roblox/?username=Linkmon99",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username mu wok",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T18:38:43+00:00"
  },
  {
    "id": "custom_1785331388_5108",
    "name": "IMG to promt",
    "method": "GET",
    "path": "/ai/imgtopromt",
    "folder": "AI",
    "subfolder": "imgtopromt",
    "description": "API untuk menganalisis gambar dari URL dan mengonversinya secara otomatis menjadi kalimat deskripsi/prompt teks AI bergaya Midjourney/Stable Diffusion.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/ai/imgtopromt/?url=https://clooud.my.id/uploder/uploads/tpRbqq.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url foto",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T18:42:29+00:00"
  },
  {
    "id": "custom_1785331641_2320",
    "name": "remini",
    "method": "GET",
    "path": "/api/remini",
    "folder": "Tools",
    "subfolder": "remini",
    "description": "API untuk meningkatkan kualitas visual gambar (upscale/HD) dan memperjelas detail foto buram secara otomatis menggunakan teknologi AI Remini",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/remini?url=https://clooud.my.id/uploder/uploads/tpRbqq.jpg",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url foto",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:41:33+00:00"
  },
  {
    "id": "custom_1785332203_1108",
    "name": "ss tablet",
    "method": "GET",
    "path": "/api/ss",
    "folder": "Tools",
    "subfolder": "sstablet",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=tablet",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url website nya",
        "defaultValue": ""
      },
      {
        "name": "device",
        "type": "text",
        "required": false,
        "placeholder": "tablet",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:36:43+00:00"
  },
  {
    "id": "custom_1785332339_6470",
    "name": "ss phone",
    "method": "GET",
    "path": "/api/ss",
    "folder": "Tools",
    "subfolder": "ssphone",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=phone",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url website",
        "defaultValue": ""
      },
      {
        "name": "device",
        "type": "text",
        "required": false,
        "placeholder": "phone",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:41:15+00:00"
  },
  {
    "id": "custom_1785332443_8094",
    "name": "ss desktop",
    "method": "GET",
    "path": "/api/ss",
    "folder": "Tools",
    "subfolder": "ssdesktop",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=desktop",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "url website",
        "defaultValue": ""
      },
      {
        "name": "device",
        "type": "text",
        "required": false,
        "placeholder": "desktop",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-07-29T13:41:05+00:00"
  },
  {
    "id": "custom_1785425531_6123",
    "name": "lyric get",
    "method": "GET",
    "path": "/api/lyric",
    "folder": "Search",
    "subfolder": "lyricget",
    "description": "API untuk  mengekstrak teks lirik lagu secara utuh berdasarkan link direct URL penyedia lirik (seperti Genius).",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/lyric/?q=https://genius.com/Drake-hate-sleeping-alone-lyrics",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "masukan url lyric",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-15T00:48:54+00:00"
  },
  {
    "id": "custom_1785425590_5832",
    "name": "lyric",
    "method": "GET",
    "path": "/api/lyric",
    "folder": "Search",
    "subfolder": "lyric",
    "description": "API untuk melakukan pencarian daftar lirik lagu berdasarkan judul, nama penyanyi, atau potongan lirik. Mengembalikan daftar list hasil pencarian yang berisi judul lagu dan URL lirik terkait.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/lyric/?q=alone",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "search lyric",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-15T00:48:42+00:00"
  },
  {
    "id": "custom_1786268773_4934",
    "name": "tiktok stalker",
    "method": "GET",
    "path": "/api/tiktokstalker",
    "folder": "Tools",
    "subfolder": "tiktokstalker",
    "description": "API untuk mengekstrak dan memverifikasi detail profil akun TikTok (User ID, foto profil, statistik followers, following, total suka, status verifikasi, hingga bio) berdasarkan username secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/tiktokstalker/?username=nexadevv",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username tiktok",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-09T09:46:13+00:00"
  },
  {
    "id": "custom_1786270010_9211",
    "name": "stalker Instagram",
    "method": "GET",
    "path": "/api/instagramstalker",
    "folder": "Tools",
    "subfolder": "Instagramstalker",
    "description": "API untuk memverifikasi dan mengekstrak informasi detail profil akun Instagram (User ID, foto profil HD, nama lengkap, jumlah postingan, followers, following, bio, status verifikasi, hingga status privat) secara otomatis berdasarkan username.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/instagramstalker/?username=Kyzeee48",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username Instagram",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-09T10:07:24+00:00"
  },
  {
    "id": "custom_1786272545_9597",
    "name": "stalker Twitter",
    "method": "GET",
    "path": "/api/stalkertwiter",
    "folder": "Tools",
    "subfolder": "stalkertwiter",
    "description": "API untuk memverifikasi dan mengekstrak informasi profil pengguna Twitter/X (User ID, foto profil, header banner, nama lengkap, jumlah tweet, followers, following, lokasi, bio, hingga tanggal bergabung) berdasarkan username secara otomatis.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/stalkertwiter/?username=",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username Twitter",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-09T10:49:05+00:00"
  },
  {
    "id": "custom_1786276860_3663",
    "name": "github stalker",
    "method": "GET",
    "path": "/api/githubstalker",
    "folder": "Tools",
    "subfolder": "ghstalker",
    "description": "API untuk memverifikasi dan mengekstrak informasi detail profil pengguna GitHub (User ID, avatar HD, nama lengkap, bio, jumlah repositori publik, gists, followers, following, lokasi, email, tautan blog, hingga tanggal akun dibuat) secara otomatis berdasarkan username.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/githubstalker/?username=skayhayato-cmyk",
    "params": [
      {
        "name": "username",
        "type": "text",
        "required": false,
        "placeholder": "masukan username github",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-09T12:01:44+00:00"
  },
  {
    "id": "custom_1786539989_4261",
    "name": "Lahelu search",
    "method": "GET",
    "path": "/api/lahelu",
    "folder": "Search",
    "subfolder": "lahelu",
    "description": "Untuk mencari meme yg ada di lahelu",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/lahelu/?query=sad",
    "params": [
      {
        "name": "query",
        "type": "text",
        "required": false,
        "placeholder": "meme",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-14T19:42:35+00:00"
  },
  {
    "id": "custom_1786581109_1167",
    "name": "sound effect search",
    "method": "GET",
    "path": "/api/soundeffect",
    "folder": "Search",
    "subfolder": "soundeffect",
    "description": "Endpoint ini berfungsi untuk melakukan pencarian efek suara (sound effect) meme berdasarkan kata kunci (query).",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/soundeffect/?q=sad",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "sad",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-14T04:51:52+00:00"
  },
  {
    "id": "custom_1786581235_4978",
    "name": "sound effect detail",
    "method": "GET",
    "path": "/api/soundeffect/detail",
    "folder": "Search",
    "subfolder": "soundeffect1",
    "description": "detail dari spesifik efek suara MyInstants. Dengan memberikan URL halaman MyInstants yang valid, sistem akan melakukan ekstraksi meta data untuk mengembalikan informasi lengkap, termasuk judul asli dan direct link file MP3 (audio) yang siap untuk diputar atau diunduh oleh client.",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/soundeffect/detail/?url=https://www.myinstants.com/en/instant/sad-violin-the-meme-one/",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-14T04:52:02+00:00"
  },
  {
    "id": "custom_1786697820_4799",
    "name": "detik search",
    "method": "GET",
    "path": "/api/detik",
    "folder": "Search",
    "subfolder": "detiksearch",
    "description": "Endpoint ini berfungsi untuk melakukan pencarian artikel berita di seluruh ekosistem Detikcom berdasarkan kata kunci (query).",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/detik/?query=gempa",
    "params": [
      {
        "name": "query",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-14T08:57:00+00:00"
  },
  {
    "id": "custom_1786698336_4077",
    "name": "detik News",
    "method": "GET",
    "path": "/api/detiknews",
    "folder": "Info",
    "subfolder": "detiknews",
    "description": "Endpoint ini digunakan untuk melakukan scraping daftar berita terbaru dan headline utama langsung dari halaman beranda DetikNews",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/detiknews/",
    "params": [],
    "updatedAt": "2026-08-14T09:05:36+00:00"
  },
  {
    "id": "custom_1786736845_8221",
    "name": "Kompas news",
    "method": "GET",
    "path": "/api/kompasnews",
    "folder": "Berita",
    "subfolder": "kompas news",
    "description": "untuk mendapatkan News berita di kompas.com",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/kompasnews/",
    "params": [],
    "updatedAt": "2026-08-14T19:47:25+00:00"
  },
  {
    "id": "custom_1787366506_6675",
    "name": "Spotify download v2",
    "method": "GET",
    "path": "/api/spotify",
    "folder": "Downloader",
    "subfolder": "Spotifydl",
    "description": "Api ini untuk mendownload Atau untuk mengambil meta data mp3",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/spotifyv2?url=https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=XtbNv3PmQ4Gtbz8Ts1tIAQ&utm_source=copy-link&sci=spotify%3Acard-config%3A4RqxR7Vh1ZgcevwExir9GJ",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url spotify",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-10-13T19:03:16+00:00"
  },
  {
    "id": "custom_1787368331_3795",
    "name": "snapsave ig",
    "method": "GET",
    "path": "/api/sanapsave",
    "folder": "Downloader",
    "subfolder": "snapsave",
    "description": "api ini untuk mengambil meta data dari snapsave",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/sanapsave?url=https://www.instagram.com/reel/Dbzp_KGTxOI/?igsi=OXdiMmlpMjIyeDc5",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "masukan url instagram",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-10-10T22:15:45+00:00"
  },
  {
    "id": "custom_1787373081_9696",
    "name": "pinterest search",
    "method": "GET",
    "path": "/api/pin",
    "folder": "Search",
    "subfolder": "pinss",
    "description": "untuk mencari metadata Pinterest",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexaadev.my.id/api/pin?q=anime",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-08-22T04:31:21+00:00"
  },
  {
    "id": "custom_1788025066_5178",
    "name": "bratvid2",
    "method": "GET",
    "path": "/api/bratvid2",
    "folder": "Canvas",
    "subfolder": "bratvid2",
    "description": "generate bratvide versi 2",
    "outputType": "mp4",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/bratvid2/?text=nexa+nich🤑",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-13T17:01:11+00:00"
  },
  {
    "id": "custom_1790344087_2966",
    "name": "stickerly detail",
    "method": "GET",
    "path": "/api/stickerget",
    "folder": "Search",
    "subfolder": "stickerly",
    "description": "Untuk mengambil PNG,webp pada stickerly dengan lengkap",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/stickerget/?url=https://sticker.ly/s/75AT76",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-09-25T13:48:07+00:00"
  },
  {
    "id": "custom_1791240517_6695",
    "name": "ampreset",
    "method": "GET",
    "path": "/api/ampreset",
    "folder": "Tools",
    "subfolder": "ampreset",
    "description": "ampreset untuk mendapatkan url preset am dari comment,bio dll tiktok",
    "outputType": "",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "Gratis 100% publik tanpa API key",
    "example": "https://api.nexadev.my.id/api/ampreset/?url=https://vt.tiktok.com/ZSbQn3Sys/",
    "params": [
      {
        "name": "url",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-10-05T22:48:37+00:00"
  },
  {
    "id": "custom_1793444499_5053",
    "name": "Netflix token",
    "method": "GET",
    "path": "/api/netflix",
    "folder": "Tools",
    "subfolder": "Netflix token",
    "description": "Untuk generate Netflix token",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/api/netflix?targetCountry=IN",
    "params": [
      {
        "name": "targetCountry",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-11-01T02:33:57+00:00"
  },
  {
    "id": "custom_1793444567_2672",
    "name": "Netflix region",
    "method": "GET",
    "path": "/api/region",
    "folder": "Tools",
    "subfolder": "Netflix region",
    "description": "untuk generate region yg tersedia",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "example": "https://api.nexadev.my.id/api/region",
    "params": [],
    "updatedAt": "2026-10-31T11:02:47+00:00"
  },
  {
    "id": "custom_1797464959_1190",
    "name": "deepseek-v4-flash",
    "method": "GET",
    "path": "/api/deepseek-v4-flash",
    "folder": "AI",
    "subfolder": "deepseek-v4-flash",
    "description": "AI serbaguna dan cepat untuk kebutuhan sehari-hari, tanya jawab, bikin teks, terjemahan, hingga bantu ngoding & debug error.",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/deepseek-v4-flash/?text=apa itu php",
    "params": [
      {
        "name": "text",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-12-16T23:49:19+00:00"
  },
  {
    "id": "custom_1797610348_6535",
    "name": "cari preset capcut",
    "method": "GET",
    "path": "/api/capcutpreset",
    "folder": "Tools",
    "subfolder": "capcutpreset",
    "description": "cari preset capcut",
    "outputType": "",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "example": "https://api.nexadev.my.id/api/capcutpreset/?q=amnesia",
    "params": [
      {
        "name": "q",
        "type": "text",
        "required": false,
        "placeholder": "",
        "defaultValue": ""
      }
    ],
    "updatedAt": "2026-12-18T16:12:28+00:00"
  }
];
