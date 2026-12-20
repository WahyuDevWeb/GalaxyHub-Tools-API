import comicAuthPoster from '../assets/images/manga_cover_poster_1797707471076.jpg';
import mangaComicCoverCoder from '../assets/images/manga_comic_cover_coder_1797765531639.jpg';
import mangaCreatorDesk from '../assets/images/manga_creator_desk_1797762498314.jpg';
import developerAvatarFallback from '../assets/images/comic_wahyu_avatar_1797704589671.jpg';

export const ASSETS = {
  comicAuthPoster,
  mangaComicCoverCoder,
  mangaCreatorDesk,
  developerAvatar: 'https://files.catbox.moe/95o9fj.jpg',
  developerAvatarFallback,
};

export const DEVELOPER = {
  name: 'Wahyu Ramadhan',
  role: 'Full-Stack Web & API Developer',
  location: 'Indonesia',
  bio: 'Merancang website berkarakter, REST API cepat, dan tools digital praktis dengan estetika berani yang nyaman dipakai setiap hari.',
  email: 'wahyuramadhandev@gmail.com',
  telegram: 'https://t.me/WahyuDevWeb',
  telegramHandle: '@WahyuDevWeb',
  tiktok: 'https://www.tiktok.com/@wahyudevweb',
  tiktokHandle: '@wahyudevweb',
  youtube: 'https://youtube.com/@wahyudevweb',
  youtubeHandle: '@wahyudevweb',
  github: 'https://github.com/WahyuDevWeb',
  githubHandle: '@WahyuDevWeb',
  whatsappChannel: 'https://whatsapp.com/channel/0029VbAJ93DBA1f2iYxqQ42c',
};

export const SOCIAL_LINKS = [
  {
    id: 'email',
    label: 'Email',
    value: DEVELOPER.email,
    href: `mailto:${DEVELOPER.email}`,
  },
  {
    id: 'telegram',
    label: 'Telegram',
    value: DEVELOPER.telegramHandle,
    href: DEVELOPER.telegram,
  },
  {
    id: 'tiktok',
    label: 'TikTok',
    value: DEVELOPER.tiktokHandle,
    href: DEVELOPER.tiktok,
  },
  {
    id: 'youtube',
    label: 'YouTube',
    value: DEVELOPER.youtubeHandle,
    href: DEVELOPER.youtube,
  },
  {
    id: 'github',
    label: 'GitHub',
    value: DEVELOPER.githubHandle,
    href: DEVELOPER.github,
  },
] as const;
