export interface NexaEndpointParam {
  name: string;
  type: string;
  required: boolean;
  placeholder: string;
  defaultValue: string;
}

export interface NexaEndpointDef {
  id: string;
  name: string;
  method: 'GET' | 'POST';
  path: string;
  description: string;
  folder: string;
  subfolder: string;
  outputType: '' | 'image' | 'binary-png' | 'mp4' | 'video' | 'mp3' | string;
  example: string;
  needKey: boolean;
  keyParam: string;
  keyDesc: string;
  params: NexaEndpointParam[];
}

export const NEXA_API_BASE = 'https://api.nexadev.my.id';
export const NEXA_DASHBOARD_URL = 'https://api.nexadev.my.id/home/dashboard.php';
export const NEXA_FOLDERS = [
  "Anime",
  "Tools",
  "Canvas",
  "AI",
  "Random",
  "Search",
  "Downloader",
  "Islami",
  "SMM",
  "Info",
  "Berita"
] as const;

export const NEXA_ENDPOINTS: NexaEndpointDef[] = [
  {
    "id": "custom_1784239677_7529",
    "name": "Komik indo search",
    "method": "GET",
    "path": "/komik",
    "description": "Mencari judul komik subtitle Indonesia melalui database komik indo",
    "folder": "Anime",
    "subfolder": "komikindo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik?q=nano",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "nano machine",
        "defaultValue": "nano"
      }
    ]
  },
  {
    "id": "custom_1784239874_7804",
    "name": "komik indo stream",
    "method": "GET",
    "path": "/komik",
    "description": "Dapatkan link streaming server gambar untuk episode tertentu",
    "folder": "Anime",
    "subfolder": "komikindo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik?slug=the-great-ruler-chapter-304",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "slug",
        "type": "string",
        "required": false,
        "placeholder": "the-great-ruler-chapter-304",
        "defaultValue": "the-great-ruler-chapter-304"
      }
    ]
  },
  {
    "id": "custom_1784239968_5596",
    "name": "komik indo update",
    "method": "GET",
    "path": "/komik",
    "description": "dapatkan update komik indo",
    "folder": "Anime",
    "subfolder": "komikindo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik?page=1",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "page",
        "type": "string",
        "required": false,
        "placeholder": "1",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "custom_1784240037_6387",
    "name": "komik indo daftar",
    "method": "GET",
    "path": "/komik/daftar",
    "description": "ambil daftar komik indo",
    "folder": "Anime",
    "subfolder": "komikindo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik/daftar?page=1",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "page",
        "type": "string",
        "required": false,
        "placeholder": "1",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "custom_1784240149_8544",
    "name": "komik indo details",
    "method": "GET",
    "path": "/komik",
    "description": "Dapatkan info detail genre, skor, episode dan sinopsis komik indo.",
    "folder": "Anime",
    "subfolder": "komik indo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik?slug=the-great-ruler",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "slug",
        "type": "string",
        "required": false,
        "placeholder": "the-great-ruler",
        "defaultValue": "the-great-ruler"
      }
    ]
  },
  {
    "id": "custom_1784240212_3024",
    "name": "komik indo page",
    "method": "GET",
    "path": "/komik",
    "description": "ambil page dari komik indo",
    "folder": "Anime",
    "subfolder": "komikindo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/komik?page=2",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "page",
        "type": "string",
        "required": false,
        "placeholder": "2",
        "defaultValue": "2"
      }
    ]
  },
  {
    "id": "custom_1784280649_2399",
    "name": "Reaction Channel",
    "method": "GET",
    "path": "/api/rch",
    "description": "gunakan reaction untuk react emoji pada massage channel WhatsApp kalian",
    "folder": "Tools",
    "subfolder": "reaction",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/rch?url=&reaction=&key=",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key api.nexadev.my.id/home",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://whatsapp.com/channel/0029Vb7TkCcD38CStrAMMb3N/4550",
        "defaultValue": ""
      },
      {
        "name": "reaction",
        "type": "string",
        "required": false,
        "placeholder": "🔥",
        "defaultValue": ""
      }
    ]
  },
  {
    "id": "custom_1784291589_6194",
    "name": "Fake ff duo",
    "method": "GET",
    "path": "/fakeffduo",
    "description": "buat Fake ff duo mu sekarang 🔥",
    "folder": "Canvas",
    "subfolder": "Fakeffduo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/fakeffduo/?nickname1=nexa&nickname2=nexaa",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "nickname1",
        "type": "string",
        "required": false,
        "placeholder": "NexaDev",
        "defaultValue": "nexa"
      },
      {
        "name": "nickname2",
        "type": "string",
        "required": false,
        "placeholder": "Xy Pemula",
        "defaultValue": "nexaa"
      }
    ]
  },
  {
    "id": "custom_1784539626_3839",
    "name": "chat Gpt3",
    "method": "GET",
    "path": "/ai/chatgptpro",
    "description": "Ai Endpoint Chat Gpt3",
    "folder": "AI",
    "subfolder": "",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/chatgptpro/?q=apa%20itu%20axios",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "apa itu axios",
        "defaultValue": "apa itu axios"
      }
    ]
  },
  {
    "id": "custom_1784540073_8363",
    "name": "chat gpt4",
    "method": "GET",
    "path": "/ai/gpt4",
    "description": "Endpoint API untuk interaksi tanya-jawab dan pemrosesan teks menggunakan model AI GPT-4.",
    "folder": "AI",
    "subfolder": "gpt4",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/gpt4/?q=apa%20itu%20php",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "apa itu php",
        "defaultValue": "apa itu php"
      }
    ]
  },
  {
    "id": "custom_1784541516_2391",
    "name": "felo ai",
    "method": "GET",
    "path": "/ai/felo",
    "description": "Endpoint pencarian cerdas berbasis Felo AI untuk memberikan jawaban terstruktur beserta referensi informasi dari internet.",
    "folder": "AI",
    "subfolder": "felo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/felo/?q=apa%20itu%20javascript",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "apa itu javascript",
        "defaultValue": "apa itu javascript"
      }
    ]
  },
  {
    "id": "custom_1784542772_1778",
    "name": "Meta Llama 7.1",
    "method": "GET",
    "path": "/ai/llama",
    "description": "Endpoint kecerdasan buatan berbasis Llama untuk menjawab pertanyaan, pemrosesan teks, dan tugas percakapan umum.",
    "folder": "AI",
    "subfolder": "Llama",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/llama/?q=apa%20itu%20php",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "apa itu php",
        "defaultValue": "apa itu php"
      }
    ]
  },
  {
    "id": "custom_1784547223_8158",
    "name": "quote bucin",
    "method": "GET",
    "path": "/api/random/quotebucin",
    "description": "Endpoint untuk mendapatkan kata-kata romantis/bucin acak dalam format JSON.",
    "folder": "Random",
    "subfolder": "quotebucin",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/random/quotebucin/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": []
  },
  {
    "id": "custom_1784547842_6557",
    "name": "deepsek ai",
    "method": "GET",
    "path": "/ai/deepsek",
    "description": "AI berbasis DeepSeek dengan reasoning mendalam. Selalu menampilkan proses berpikir (think) dan jawaban akhir.",
    "folder": "AI",
    "subfolder": "deepsek",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/deepsek/?text=apa+nodejs",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": false,
        "placeholder": "apa itu node.js",
        "defaultValue": "apa nodejs"
      }
    ]
  },
  {
    "id": "custom_1784548512_7396",
    "name": "yt search",
    "method": "GET",
    "path": "/tools/ytsearch",
    "description": "YouTube Search",
    "folder": "Search",
    "subfolder": "ytsearch",
    "outputType": "",
    "example": "https://api.nexadev.my.id/tools/ytsearch/?q=karna+kamu",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "karna kamu",
        "defaultValue": "karna kamu"
      }
    ]
  },
  {
    "id": "custom_1784549869_3234",
    "name": "spotify play",
    "method": "GET",
    "path": "/api/spotifyplay",
    "description": "Endpoint pencarian dan pemutar lagu Spotify untuk mengunduh audio serta mengambil metadata musik secara instan.",
    "folder": "Downloader",
    "subfolder": "spotifyplay",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/spotifyplay/?q=karna+kamu",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "karna kamu",
        "defaultValue": "karna kamu"
      }
    ]
  },
  {
    "id": "custom_1784550694_2828",
    "name": "yt play",
    "method": "GET",
    "path": "/api/ytplay",
    "description": "Endpoint pencarian dan pemutar media YouTube untuk mengunduh audio serta mengambil metadata secara instan.",
    "folder": "Downloader",
    "subfolder": "ytplay",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ytplay/?q=alone",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "cocomelon",
        "defaultValue": "alone"
      }
    ]
  },
  {
    "id": "custom_1784551346_6446",
    "name": "apple music",
    "method": "GET",
    "path": "/api/applemusic",
    "description": "Endpoint pengunduh lagu Apple Music untuk mengunduh audio MP3 dan mengambil metadata lagu secara instan.",
    "folder": "Downloader",
    "subfolder": "apple music",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/applemusic/?url=https://music.apple.com/us/song/unholy-confessions/898356745",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://music.apple.com/us/song/unholy-confessions/898356745",
        "defaultValue": "https://music.apple.com/us/song/unholy-confessions/898356745"
      }
    ]
  },
  {
    "id": "custom_1784576901_1889",
    "name": "Instagram download  (All post types)",
    "method": "GET",
    "path": "/api/ig",
    "description": "Endpoint pengunduh konten Instagram untuk mengunduh foto, video, Reels, atau Carousel secara instan.",
    "folder": "Downloader",
    "subfolder": "Instagram",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ig/?url=https://www.instagram.com/reel/Da_eH4pva9C/?igsh=MWpzNXdhbjE1cjZmOA==",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://www.instagram.com/reel/Da_eH4pva9C/?igsh=MWpzNXdhbjE1cjZmOA==",
        "defaultValue": "https://www.instagram.com/reel/Da_eH4pva9C/?igsh=MWpzNXdhbjE1cjZmOA=="
      }
    ]
  },
  {
    "id": "custom_1784577180_6296",
    "name": "Facebook downloader",
    "method": "GET",
    "path": "/api/fb",
    "description": "Endpoint pengunduh video Facebook untuk mengunduh video publik dalam kualitas SD/HD secara instan.",
    "folder": "Downloader",
    "subfolder": "Facebook",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/fb/?url=https://www.facebook.com/share/r/176Gd2Y3F5/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://api.nexadev.my.id/api/fb/?url=https://www.facebook.com/share/r/176Gd2Y3F5/",
        "defaultValue": "https://www.facebook.com/share/r/176Gd2Y3F5/"
      }
    ]
  },
  {
    "id": "custom_1784577622_9870",
    "name": "capcut downloader",
    "method": "GET",
    "path": "/api/capcut",
    "description": "Endpoint pengunduh video dan template CapCut tanpa watermark secara instan.",
    "folder": "Downloader",
    "subfolder": "capcut",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/capcut/?url=https://www.capcut.com/tv2/ZSXXSAX2q/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://www.capcut.com/tv2/ZSXXSAX2q/",
        "defaultValue": "https://www.capcut.com/tv2/ZSXXSAX2q/"
      }
    ]
  },
  {
    "id": "custom_1784578651_4610",
    "name": "snaptik",
    "method": "GET",
    "path": "/api/snaptik/",
    "description": "Endpoint pengunduh video TikTok tanpa watermark untuk mengunduh media dan audio secara instan.",
    "folder": "Downloader",
    "subfolder": "snaptik",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/snaptik/?url=https://vt.tiktok.com/ZSXXAnbkc/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url link vidio tiktok",
        "defaultValue": "https://vt.tiktok.com/ZSXXAnbkc/"
      }
    ]
  },
  {
    "id": "custom_1784579293_2423",
    "name": "AL-Quran",
    "method": "GET",
    "path": "/api/quran/",
    "description": "Endpoint pencarian ayat Al-Qur'an untuk mengambil teks Arab, latin, dan terjemahan berdasarkan nomor surah dan ayat.",
    "folder": "Islami",
    "subfolder": "quran",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/quran/?surah=1&ayat=1",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "surah",
        "type": "string",
        "required": false,
        "placeholder": "2",
        "defaultValue": "1"
      },
      {
        "name": "ayat",
        "type": "string",
        "required": false,
        "placeholder": "1",
        "defaultValue": "1"
      }
    ]
  },
  {
    "id": "custom_1784580105_8861",
    "name": "AM Premium - Send",
    "method": "GET",
    "path": "/am/send/",
    "description": "Kirim permintaan verifikasi/aktivasi akun Amazon Prime ke alamat email tujuan",
    "folder": "Tools",
    "subfolder": "amsend",
    "outputType": "",
    "example": "https://api.nexadev.my.id/am/send/?email=&key=YOUR_KEY",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": [
      {
        "name": "email",
        "type": "string",
        "required": false,
        "placeholder": "isi dengan email kamu",
        "defaultValue": ""
      }
    ]
  },
  {
    "id": "custom_1784580225_1833",
    "name": "AM Premium - Verif",
    "method": "GET",
    "path": "/am/verif/",
    "description": "Verifikasi akun menggunakan link/kode konfirmasi yang diterima melalui email.",
    "folder": "Tools",
    "subfolder": "amverif",
    "outputType": "",
    "example": "https://api.nexadev.my.id/am/verif/?email=user@email.com&link=https://alight-creative.firebaseapp.com/__/auth/links?link=https://alightcreative.com/auth_action/?apiKey%3DAIzaSyDrZ9jr_Y16lt&key=YOUR_KEY",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": [
      {
        "name": "email",
        "type": "string",
        "required": false,
        "placeholder": "user@email.com",
        "defaultValue": "user@email.com"
      },
      {
        "name": "link",
        "type": "string",
        "required": false,
        "placeholder": "https://alight-creative.firebaseapp.com/__/auth/links?link=https://alightcreative.com/auth_action/?apiKey=AIzaSyDrZ9jr_Y16lt",
        "defaultValue": "https://alight-creative.firebaseapp.com/__/auth/links?link=https://alightcreative.com/auth_action/?apiKey=AIzaSyDrZ9jr_Y16lt"
      }
    ]
  },
  {
    "id": "custom_1784687415_2512",
    "name": "AL-Quran Full audio",
    "method": "GET",
    "path": "/api/quranaudio/",
    "description": "Quran Audio API Wrapper adalah skrip/endpoint berbasis PHP yang mengambil data ayat Al-Qur'an beserta audio bacaannya secara otomatis, kemudian menyajikannya kembali dalam format JSON yang rapi",
    "folder": "Islami",
    "subfolder": "quranaudio",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/quranaudio/?surah=1&surat=1&mode=full",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "surah",
        "type": "string",
        "required": false,
        "placeholder": "1",
        "defaultValue": "1"
      },
      {
        "name": "surat",
        "type": "string",
        "required": false,
        "placeholder": "1",
        "defaultValue": "1"
      },
      {
        "name": "mode",
        "type": "string",
        "required": false,
        "placeholder": "full",
        "defaultValue": "full"
      }
    ]
  },
  {
    "id": "custom_1784766765_1656",
    "name": "Instagram view",
    "method": "GET",
    "path": "/api/instagramview/",
    "description": "api Untuk suntik Instagram Reals vidio",
    "folder": "SMM",
    "subfolder": "Instagramview",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/instagramview/?url=&quantity=100",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url reals vidio",
        "defaultValue": ""
      },
      {
        "name": "quantity",
        "type": "string",
        "required": false,
        "placeholder": "jumlah",
        "defaultValue": "100"
      }
    ]
  },
  {
    "id": "custom_1784776312_3257",
    "name": "WhatsApp Channel member",
    "method": "GET",
    "path": "/api/channelmem/",
    "description": "Api Endpoint untuk menambah Member saluran",
    "folder": "SMM",
    "subfolder": "WhatsApp",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/channelmem/?url=&quantity=",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan link channel kamu",
        "defaultValue": ""
      },
      {
        "name": "quantity",
        "type": "string",
        "required": false,
        "placeholder": "jumlah",
        "defaultValue": ""
      }
    ]
  },
  {
    "id": "custom_1784788119_6741",
    "name": "toqr",
    "method": "GET",
    "path": "/tools/toqr",
    "description": "buat url jadi QR",
    "folder": "Tools",
    "subfolder": "toqr",
    "outputType": "image",
    "example": "https://api.nexadev.my.id/tools/toqr/?url=https://clooud.my.id/uploder/uploads/ISsVGW.jpg",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url foto dll bebas",
        "defaultValue": "https://clooud.my.id/uploder/uploads/ISsVGW.jpg"
      }
    ]
  },
  {
    "id": "custom_1785072413_9881",
    "name": "Spotify",
    "method": "GET",
    "path": "/api/spotify",
    "description": "Mengambil metadata lengkap lagu Spotify beserta direct link unduhan MP3 dalam format JSON.",
    "folder": "Downloader",
    "subfolder": "spotify",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/spotify/?url=https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=jEdF4DG3R2ShotykgqJE4A&utm_source=copy-link",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=jEdF4DG3R2ShotykgqJE4A&utm_source=copy-link",
        "defaultValue": "https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=jEdF4DG3R2ShotykgqJE4A"
      }
    ]
  },
  {
    "id": "custom_1785073255_3082",
    "name": "Instagram Stories",
    "method": "GET",
    "path": "/api/igstories/",
    "description": "API untuk mengambil seluruh media Instagram Story aktif (foto/video) dari username tertentu dalam bentuk array media JSON.",
    "folder": "Downloader",
    "subfolder": "igstories",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/igstories/?username=",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username Ig nya",
        "defaultValue": "instagram"
      }
    ]
  },
  {
    "id": "custom_1785127663_2096",
    "name": "mediafire",
    "method": "GET",
    "path": "/api/mediafire",
    "description": "API untuk melakukan bypass dan meng-extrak direct download link dari URL Mediafire beserta informasi file nama file, ukuran, tipe MIME",
    "folder": "Downloader",
    "subfolder": "alok",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/mediafire/?url=https://www.mediafire.com/file/v7rlj8ngxj1621f/Nexa_Bot_v1.0.0.zip/file",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url nya",
        "defaultValue": "https://www.mediafire.com/file/v7rlj8ngxj1621f/Nexa_Bot_v1.0.0.zip/file"
      }
    ]
  },
  {
    "id": "custom_1785129748_6180",
    "name": "upscale",
    "method": "GET",
    "path": "/api/upscale",
    "description": "API untuk memperjelas, menjernihkan, dan meningkatkan resolusi gambar (HD Image Upscaling) secara otomatis dari URL gambar.",
    "folder": "Tools",
    "subfolder": "upscale",
    "outputType": "image",
    "example": "https://api.nexadev.my.id/api/upscale/?url=https://clooud.my.id/uploder/uploads/QdhzJe.jpg",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "kasih gambar nya pakai url uploder.nexadev.my.id",
        "defaultValue": "https://clooud.my.id/uploder/uploads/QdhzJe.jpg"
      }
    ]
  },
  {
    "id": "custom_1785133957_8366",
    "name": "upscale v1",
    "method": "GET",
    "path": "/api/upscale1",
    "description": "API generasi terbaru untuk meng-upscale dan memperjelas resolusi gambar secara instan dengan kustomisasi tingkat perbesaran (resolusi), langsung mengembalikan raw binary image.",
    "folder": "Tools",
    "subfolder": "upscalev1",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/upscale1/?url=https://clooud.my.id/uploder/uploads/QdhzJe.jpg&resolusi=4",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://clooud.my.id/uploder/uploads/QdhzJe.jpg",
        "defaultValue": "https://clooud.my.id/uploder/uploads/QdhzJe.jpg"
      },
      {
        "name": "resolusi",
        "type": "string",
        "required": false,
        "placeholder": "2/4",
        "defaultValue": "4"
      }
    ]
  },
  {
    "id": "custom_1785134286_4890",
    "name": "pinterest",
    "method": "GET",
    "path": "/api/pin",
    "description": "API untuk mengunduh media dari link Pinterest (berupa gambar kualitas tinggi atau video MP3/MP4) beserta detail metadata postingan.",
    "folder": "Downloader",
    "subfolder": "pinv2",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/pin/?url=https://pin.it/5TJ3CCrNF",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url kamu",
        "defaultValue": "https://pin.it/5TJ3CCrNF"
      }
    ]
  },
  {
    "id": "custom_1785291454_6894",
    "name": "wink",
    "method": "GET",
    "path": "/api/wink",
    "description": "API berbasis AI untuk menganimasi foto wajah statis dengan (wink) dan memperjelas detail wajah secara otomatis dari URL gambar.",
    "folder": "Tools",
    "subfolder": "wink",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/wink/?url=https://clooud.my.id/uploder/uploads/XIxbPP.jpg",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url gambar",
        "defaultValue": "https://clooud.my.id/uploder/uploads/XIxbPP.jpg"
      }
    ]
  },
  {
    "id": "custom_1785292336_2504",
    "name": "ytmp4",
    "method": "GET",
    "path": "/api/ytmp4",
    "description": "API untuk mengunduh video atau audio dari YouTube dengan kustomisasi tipe media (video/audio) dan pilihan kualitas resolusi (360p, 720p, 1080p) beserta metadata lengkap video.",
    "folder": "Downloader",
    "subfolder": "ytmp4",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ytmp4/?url=https://youtu.be/gQmLrZw5Jlg?si=LZWsf2kY90HG9nEo&type=video&quality=720p",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan link yt",
        "defaultValue": "https://youtu.be/gQmLrZw5Jlg?si=LZWsf2kY90HG9nEo"
      },
      {
        "name": "type",
        "type": "string",
        "required": false,
        "placeholder": "video/audio",
        "defaultValue": "video"
      },
      {
        "name": "quality",
        "type": "string",
        "required": false,
        "placeholder": "720p",
        "defaultValue": "720p"
      }
    ]
  },
  {
    "id": "custom_1785292774_7205",
    "name": "Spotify playlist",
    "method": "GET",
    "path": "/api/spotifypl",
    "description": "API untuk mengambil detail metadata lagu Spotify (judul, artis, thumbnail, durasi, preview audio) beserta direct link unduhan MP3 secara otomatis.",
    "folder": "Downloader",
    "subfolder": "Spotifyplaylist",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/spotifypl/?url=https://open.spotify.com/playlist/6Tp1XghEcLfAsZfwHZA6dK?si=FtE2Y1DsSKiy5csMSmrYXw&utm_source=copy-link&pi=TXUyK1-lRRKQC",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url playlist",
        "defaultValue": "https://open.spotify.com/playlist/6Tp1XghEcLfAsZfwHZA6dK?si=FtE2Y1DsSKiy5csMSmrYXw"
      }
    ]
  },
  {
    "id": "custom_1785293294_3057",
    "name": "YouTube playlist",
    "method": "GET",
    "path": "/api/ytplaylist",
    "description": "API untuk mengamankan daftar seluruh video dari playlist YouTube secara sekaligus, lengkap dengan informasi channel, total durasi, daftar item, serta link unduhan.",
    "folder": "Downloader",
    "subfolder": "YouTube playlist",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ytplaylist/?url=https://youtube.com/playlist?list=PLnQvfeVegcJbjCnML6FdusK-rl-oDRMXJ&si=5Y98HQ_qMhovarVr",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url playlist",
        "defaultValue": "https://youtube.com/playlist?list=PLnQvfeVegcJbjCnML6FdusK-rl-oDRMXJ"
      }
    ]
  },
  {
    "id": "custom_1785293718_6414",
    "name": "yt video",
    "method": "GET",
    "path": "/api/ytvideo",
    "description": "API untuk melakukan pencarian video berdasarkan kata kunci (query) beserta informasi detail video dan direct link unduhan secara otomatis",
    "folder": "Downloader",
    "subfolder": "ytvideo",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ytvideo/?q=cacamelon",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "masukan judul video",
        "defaultValue": "cacamelon"
      }
    ]
  },
  {
    "id": "custom_1785294130_4213",
    "name": "c.ai",
    "method": "GET",
    "path": "/ai/cai",
    "description": "API untuk melakukan pencarian karakter AI di platform Character.AI berdasarkan kata kunci (query), mengembalikan daftar bot/karakter lengkap beserta Character ID, avatar, dan deskripsi profilnya.",
    "folder": "AI",
    "subfolder": "cai",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/cai/?q=sukuna",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "sukuna",
        "defaultValue": "sukuna"
      }
    ]
  },
  {
    "id": "custom_1785329516_6185",
    "name": "stalker ff",
    "method": "GET",
    "path": "/api/ff",
    "description": "API untuk memverifikasi dan mengambil Nickname/In-Game Name (IGN) akun Free Fire berdasarkan User ID secara otomatis.",
    "folder": "Tools",
    "subfolder": "stalkerff",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ff/?id=7606762852",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "id",
        "type": "string",
        "required": false,
        "placeholder": "masukan id ff",
        "defaultValue": "7606762852"
      }
    ]
  },
  {
    "id": "custom_1785330076_3438",
    "name": "stalker ml",
    "method": "GET",
    "path": "/api/ml",
    "description": "API untuk memverifikasi serta mengekstrak Nickname/In-Game Name (IGN) akun Mobile Legends: Bang Bang berdasarkan User ID dan Server/Zone ID secara otomatis.",
    "folder": "Tools",
    "subfolder": "stalkerml",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ml/?id=134972929&zone=2687",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "id",
        "type": "string",
        "required": false,
        "placeholder": "masukan id",
        "defaultValue": "134972929"
      },
      {
        "name": "zone",
        "type": "string",
        "required": false,
        "placeholder": "masukan zone",
        "defaultValue": "2687"
      }
    ]
  },
  {
    "id": "custom_1785330594_5348",
    "name": "stalker pubg",
    "method": "GET",
    "path": "/api/pubg",
    "description": "API untuk memverifikasi serta mengambil Nickname/In-Game Name (IGN) akun PUBG Mobile berdasarkan Character ID/User ID secara otomatis.",
    "folder": "Tools",
    "subfolder": "pubg",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/pubg/?id=5119961143",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "id",
        "type": "string",
        "required": false,
        "placeholder": "masukan id PUBG mu wok",
        "defaultValue": "5119961143"
      }
    ]
  },
  {
    "id": "custom_1785330922_6030",
    "name": "Roblox Stalker",
    "method": "GET",
    "path": "/api/roblox",
    "description": "API untuk memverifikasi dan mengambil informasi lengkap profil pengguna Roblox (User ID, status, tanggal bergabung, avatar, bio, dll) berdasarkan username secara otomatis.",
    "folder": "Tools",
    "subfolder": "roblox",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/roblox/?username=Linkmon99",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username mu wok",
        "defaultValue": "Linkmon99"
      }
    ]
  },
  {
    "id": "custom_1785331388_5108",
    "name": "IMG to promt",
    "method": "GET",
    "path": "/ai/imgtopromt",
    "description": "API untuk menganalisis gambar dari URL dan mengonversinya secara otomatis menjadi kalimat deskripsi/prompt teks AI bergaya Midjourney/Stable Diffusion.",
    "folder": "AI",
    "subfolder": "imgtopromt",
    "outputType": "",
    "example": "https://api.nexadev.my.id/ai/imgtopromt/?url=https://clooud.my.id/uploder/uploads/tpRbqq.jpg",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url foto",
        "defaultValue": "https://clooud.my.id/uploder/uploads/tpRbqq.jpg"
      }
    ]
  },
  {
    "id": "custom_1785331641_2320",
    "name": "remini",
    "method": "GET",
    "path": "/api/remini",
    "description": "API untuk meningkatkan kualitas visual gambar (upscale/HD) dan memperjelas detail foto buram secara otomatis menggunakan teknologi AI Remini",
    "folder": "Tools",
    "subfolder": "remini",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/remini?url=https://clooud.my.id/uploder/uploads/tpRbqq.jpg",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url foto",
        "defaultValue": "https://clooud.my.id/uploder/uploads/tpRbqq.jpg"
      }
    ]
  },
  {
    "id": "custom_1785332203_1108",
    "name": "ss tablet",
    "method": "GET",
    "path": "/api/ss",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "folder": "Tools",
    "subfolder": "sstablet",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=tablet",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url website nya",
        "defaultValue": "https://api.nexadev.my.id"
      },
      {
        "name": "device",
        "type": "string",
        "required": false,
        "placeholder": "tablet",
        "defaultValue": "tablet"
      }
    ]
  },
  {
    "id": "custom_1785332339_6470",
    "name": "ss phone",
    "method": "GET",
    "path": "/api/ss",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "folder": "Tools",
    "subfolder": "ssphone",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=phone",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url website",
        "defaultValue": "https://api.nexadev.my.id"
      },
      {
        "name": "device",
        "type": "string",
        "required": false,
        "placeholder": "phone",
        "defaultValue": "phone"
      }
    ]
  },
  {
    "id": "custom_1785332443_8094",
    "name": "ss desktop",
    "method": "GET",
    "path": "/api/ss",
    "description": "API untuk menangkap tampilan (screenshot) dari halaman situs web secara otomatis dalam bentuk gambar dengan opsi tampilan desktop maupun mobile.",
    "folder": "Tools",
    "subfolder": "ssdesktop",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ss/?url=https://api.nexadev.my.id&device=desktop",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "url website",
        "defaultValue": "https://api.nexadev.my.id"
      },
      {
        "name": "device",
        "type": "string",
        "required": false,
        "placeholder": "desktop",
        "defaultValue": "desktop"
      }
    ]
  },
  {
    "id": "custom_1785425531_6123",
    "name": "lyric get",
    "method": "GET",
    "path": "/api/lyric",
    "description": "API untuk  mengekstrak teks lirik lagu secara utuh berdasarkan link direct URL penyedia lirik (seperti Genius).",
    "folder": "Search",
    "subfolder": "lyricget",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/lyric/?q=https://genius.com/Drake-hate-sleeping-alone-lyrics",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "masukan url lyric",
        "defaultValue": "https://genius.com/Drake-hate-sleeping-alone-lyrics"
      }
    ]
  },
  {
    "id": "custom_1785425590_5832",
    "name": "lyric",
    "method": "GET",
    "path": "/api/lyric",
    "description": "API untuk melakukan pencarian daftar lirik lagu berdasarkan judul, nama penyanyi, atau potongan lirik. Mengembalikan daftar list hasil pencarian yang berisi judul lagu dan URL lirik terkait.",
    "folder": "Search",
    "subfolder": "lyric",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/lyric/?q=alone",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "search lyric",
        "defaultValue": "alone"
      }
    ]
  },
  {
    "id": "custom_1786268773_4934",
    "name": "tiktok stalker",
    "method": "GET",
    "path": "/api/tiktokstalker",
    "description": "API untuk mengekstrak dan memverifikasi detail profil akun TikTok (User ID, foto profil, statistik followers, following, total suka, status verifikasi, hingga bio) berdasarkan username secara otomatis.",
    "folder": "Tools",
    "subfolder": "tiktokstalker",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/tiktokstalker/?username=nexadevv",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username tiktok",
        "defaultValue": "nexadevv"
      }
    ]
  },
  {
    "id": "custom_1786270010_9211",
    "name": "stalker Instagram",
    "method": "GET",
    "path": "/api/instagramstalker",
    "description": "API untuk memverifikasi dan mengekstrak informasi detail profil akun Instagram (User ID, foto profil HD, nama lengkap, jumlah postingan, followers, following, bio, status verifikasi, hingga status privat) secara otomatis berdasarkan username.",
    "folder": "Tools",
    "subfolder": "Instagramstalker",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/instagramstalker/?username=Kyzeee48",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username Instagram",
        "defaultValue": "Kyzeee48"
      }
    ]
  },
  {
    "id": "custom_1786272545_9597",
    "name": "stalker Twitter",
    "method": "GET",
    "path": "/api/stalkertwiter",
    "description": "API untuk memverifikasi dan mengekstrak informasi profil pengguna Twitter/X (User ID, foto profil, header banner, nama lengkap, jumlah tweet, followers, following, lokasi, bio, hingga tanggal bergabung) berdasarkan username secara otomatis.",
    "folder": "Tools",
    "subfolder": "stalkertwiter",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/stalkertwiter/?username=",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username Twitter",
        "defaultValue": "nasa"
      }
    ]
  },
  {
    "id": "custom_1786276860_3663",
    "name": "github stalker",
    "method": "GET",
    "path": "/api/githubstalker",
    "description": "API untuk memverifikasi dan mengekstrak informasi detail profil pengguna GitHub (User ID, avatar HD, nama lengkap, bio, jumlah repositori publik, gists, followers, following, lokasi, email, tautan blog, hingga tanggal akun dibuat) secara otomatis berdasarkan username.",
    "folder": "Tools",
    "subfolder": "ghstalker",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/githubstalker/?username=skayhayato-cmyk",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "username",
        "type": "string",
        "required": false,
        "placeholder": "masukan username github",
        "defaultValue": "skayhayato-cmyk"
      }
    ]
  },
  {
    "id": "custom_1786539989_4261",
    "name": "Lahelu search",
    "method": "GET",
    "path": "/api/lahelu",
    "description": "Untuk mencari meme yg ada di lahelu",
    "folder": "Search",
    "subfolder": "lahelu",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/lahelu/?query=sad",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "query",
        "type": "string",
        "required": false,
        "placeholder": "meme",
        "defaultValue": "sad"
      }
    ]
  },
  {
    "id": "custom_1786581109_1167",
    "name": "sound effect search",
    "method": "GET",
    "path": "/api/soundeffect",
    "description": "Endpoint ini berfungsi untuk melakukan pencarian efek suara (sound effect) meme berdasarkan kata kunci (query).",
    "folder": "Search",
    "subfolder": "soundeffect",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/soundeffect/?q=sad",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "sad",
        "defaultValue": "sad"
      }
    ]
  },
  {
    "id": "custom_1786581235_4978",
    "name": "sound effect detail",
    "method": "GET",
    "path": "/api/soundeffect/detail",
    "description": "detail dari spesifik efek suara MyInstants. Dengan memberikan URL halaman MyInstants yang valid, sistem akan melakukan ekstraksi meta data untuk mengembalikan informasi lengkap, termasuk judul asli dan direct link file MP3 (audio) yang siap untuk diputar atau diunduh oleh client.",
    "folder": "Search",
    "subfolder": "soundeffect1",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/soundeffect/detail/?url=https://www.myinstants.com/en/instant/sad-violin-the-meme-one/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://www.myinstants.com/en/instant/sad-violin-the-meme-one/",
        "defaultValue": "https://www.myinstants.com/en/instant/sad-violin-the-meme-one/"
      }
    ]
  },
  {
    "id": "custom_1786697820_4799",
    "name": "detik search",
    "method": "GET",
    "path": "/api/detik",
    "description": "Endpoint ini berfungsi untuk melakukan pencarian artikel berita di seluruh ekosistem Detikcom berdasarkan kata kunci (query).",
    "folder": "Search",
    "subfolder": "detiksearch",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/detik/?query=gempa",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "query",
        "type": "string",
        "required": false,
        "placeholder": "gempa",
        "defaultValue": "gempa"
      }
    ]
  },
  {
    "id": "custom_1786698336_4077",
    "name": "detik News",
    "method": "GET",
    "path": "/api/detiknews",
    "description": "Endpoint ini digunakan untuk melakukan scraping daftar berita terbaru dan headline utama langsung dari halaman beranda DetikNews",
    "folder": "Info",
    "subfolder": "detiknews",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/detiknews/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": []
  },
  {
    "id": "custom_1786736845_8221",
    "name": "Kompas news",
    "method": "GET",
    "path": "/api/kompasnews",
    "description": "untuk mendapatkan News berita di kompas.com",
    "folder": "Berita",
    "subfolder": "kompas news",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/kompasnews/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": []
  },
  {
    "id": "custom_1787366506_6675",
    "name": "Spotify download v2",
    "method": "GET",
    "path": "/api/spotify",
    "description": "Api ini untuk mendownload Atau untuk mengambil meta data mp3",
    "folder": "Downloader",
    "subfolder": "Spotifydl",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/spotifyv2?url=https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=XtbNv3PmQ4Gtbz8Ts1tIAQ&utm_source=copy-link&sci=spotify%3Acard-config%3A4RqxR7Vh1ZgcevwExir9GJ",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url spotify",
        "defaultValue": "https://open.spotify.com/track/5vQSU3pxA9atqN6zMrcTU7?si=XtbNv3PmQ4Gtbz8Ts1tIAQ"
      }
    ]
  },
  {
    "id": "custom_1787368331_3795",
    "name": "snapsave ig",
    "method": "GET",
    "path": "/api/sanapsave",
    "description": "api ini untuk mengambil meta data dari snapsave",
    "folder": "Downloader",
    "subfolder": "snapsave",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/sanapsave?url=https://www.instagram.com/reel/Dbzp_KGTxOI/?igsi=OXdiMmlpMjIyeDc5",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "masukan url instagram",
        "defaultValue": "https://www.instagram.com/reel/Dbzp_KGTxOI/?igsi=OXdiMmlpMjIyeDc5"
      }
    ]
  },
  {
    "id": "custom_1787373081_9696",
    "name": "pinterest search",
    "method": "GET",
    "path": "/api/pin",
    "description": "untuk mencari metadata Pinterest",
    "folder": "Search",
    "subfolder": "pinss",
    "outputType": "",
    "example": "https://api.nexaadev.my.id/api/pin?q=anime",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "anime",
        "defaultValue": "anime"
      }
    ]
  },
  {
    "id": "custom_1788025066_5178",
    "name": "bratvid2",
    "method": "GET",
    "path": "/api/bratvid2",
    "description": "generate bratvide versi 2",
    "folder": "Canvas",
    "subfolder": "bratvid2",
    "outputType": "mp4",
    "example": "https://api.nexadev.my.id/api/bratvid2/?text=nexa+nich🤑",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": false,
        "placeholder": "nexa nich🤑",
        "defaultValue": "nexa nich🤑"
      }
    ]
  },
  {
    "id": "custom_1790344087_2966",
    "name": "stickerly detail",
    "method": "GET",
    "path": "/api/stickerget",
    "description": "Untuk mengambil PNG,webp pada stickerly dengan lengkap",
    "folder": "Search",
    "subfolder": "stickerly",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/stickerget/?url=https://sticker.ly/s/75AT76",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://sticker.ly/s/75AT76",
        "defaultValue": "https://sticker.ly/s/75AT76"
      }
    ]
  },
  {
    "id": "custom_1791240517_6695",
    "name": "ampreset",
    "method": "GET",
    "path": "/api/ampreset",
    "description": "ampreset untuk mendapatkan url preset am dari comment,bio dll tiktok",
    "folder": "Tools",
    "subfolder": "ampreset",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/ampreset/?url=https://vt.tiktok.com/ZSbQn3Sys/",
    "needKey": false,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "url",
        "type": "string",
        "required": false,
        "placeholder": "https://vt.tiktok.com/ZSbQn3Sys/",
        "defaultValue": "https://vt.tiktok.com/ZSbQn3Sys/"
      }
    ]
  },
  {
    "id": "custom_1793444499_5053",
    "name": "Netflix token",
    "method": "GET",
    "path": "/api/netflix",
    "description": "Untuk generate Netflix token",
    "folder": "Tools",
    "subfolder": "Netflix token",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/netflix?targetCountry=IN",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": [
      {
        "name": "targetCountry",
        "type": "string",
        "required": false,
        "placeholder": "IN",
        "defaultValue": "IN"
      }
    ]
  },
  {
    "id": "custom_1793444567_2672",
    "name": "Netflix region",
    "method": "GET",
    "path": "/api/region",
    "description": "untuk generate region yg tersedia",
    "folder": "Tools",
    "subfolder": "Netflix region",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/region",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari api.nexadev.my.id/home",
    "params": []
  },
  {
    "id": "custom_1797464959_1190",
    "name": "deepseek-v4-flash",
    "method": "GET",
    "path": "/api/deepseek-v4-flash",
    "description": "AI serbaguna dan cepat untuk kebutuhan sehari-hari, tanya jawab, bikin teks, terjemahan, hingga bantu ngoding & debug error.",
    "folder": "AI",
    "subfolder": "deepseek-v4-flash",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/deepseek-v4-flash/?text=apa itu php",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "text",
        "type": "string",
        "required": false,
        "placeholder": "apa itu php",
        "defaultValue": "apa itu php"
      }
    ]
  },
  {
    "id": "custom_1797610348_6535",
    "name": "cari preset capcut",
    "method": "GET",
    "path": "/api/capcutpreset",
    "description": "cari preset capcut",
    "folder": "Tools",
    "subfolder": "capcutpreset",
    "outputType": "",
    "example": "https://api.nexadev.my.id/api/capcutpreset/?q=amnesia",
    "needKey": true,
    "keyParam": "key",
    "keyDesc": "API Key Nexa dari dasbor registrasi.",
    "params": [
      {
        "name": "q",
        "type": "string",
        "required": false,
        "placeholder": "amnesia",
        "defaultValue": "amnesia"
      }
    ]
  }
];
