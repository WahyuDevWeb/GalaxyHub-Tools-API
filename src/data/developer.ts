export const ASSETS = {
  comicAuthPoster: '/src/assets/images/comic_auth_poster_1797704591145.jpg',
  developerAvatar: 'https://files.catbox.moe/kx3cl3.jpg',
  developerAvatarFallback: '/src/assets/images/comic_wahyu_avatar_1797704589671.jpg',
  defaultVideoBg: '/bg.mp4',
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
  pinterestRef: 'https://pin.it/2mp37TvdH',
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
