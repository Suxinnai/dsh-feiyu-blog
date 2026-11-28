export type AnimeStatus = 'watching' | 'completed' | 'planned';

export interface AnimeEntry {
  id: string;
  title: string;
  status: AnimeStatus;
  rating: number;
  cover: string;
  description: string;
  year: number;
  genre: string[];
  studio: string;
  link: string;
  progress: number;
  totalEpisodes: number;
}

export const animeList: AnimeEntry[] = [
  {
    id: 'frieren',
    title: '葬送のフリーレン',
    status: 'watching',
    rating: 9.8,
    cover: 'https://l.urusai.cc/e2VHi.png',
    description:
      '打败魔王后的勇者一行人，精灵魔法使芙莉莲在漫长的寿命中，重新踏上旅途，去了解人类并寻找过去的足迹。',
    year: 2023,
    genre: ['奇幻', '治愈'],
    studio: 'Madhouse',
    link: 'https://www.bilibili.com/bangumi/play/ep779775',
    progress: 16,
    totalEpisodes: 28,
  },
  {
    id: 'clannad',
    title: 'CLANNAD',
    status: 'completed',
    rating: 9.9,
    cover: 'https://i.urusai.cc/bvQmH.webp',
    description:
      '冈崎朋也因家庭因素成为不良少年，一直与春原阳平为伍，在光坂高校过着潦倒的生活，但希望终有一天能够离开所在的小镇。',
    year: 2007,
    genre: ['校园', '治愈'],
    studio: 'Kyoto Animation',
    link: 'https://www.bilibili.com/bangumi/media/md1177',
    progress: 23,
    totalEpisodes: 23,
  },
  {
    id: 'clannad-after-story',
    title: 'CLANNAD ～AFTER STORY～',
    status: 'completed',
    rating: 9.9,
    cover: 'https://i.urusai.cc/ysBYJ.webp',
    description:
      '光坂高校毕业之后，朋也与渚开启了相伴一生的家庭篇章。在失去与重逢的时光里，温柔讲述羁绊与成长的真正意义。',
    year: 2008,
    genre: ['校园', '治愈'],
    studio: 'Kyoto Animation',
    link: 'https://www.bilibili.com/bangumi/media/md1178',
    progress: 23,
    totalEpisodes: 23,
  },
  {
    id: 'air',
    title: 'AIR (エアー)',
    status: 'completed',
    rating: 9.8,
    cover: 'https://i.urusai.cc/5lq4v.webp',
    description:
      '在一个风和日丽的夏天，旅人来到一个海边小镇，寻找传说中的“会飞的女孩”，并揭开跨越千年的夏日记忆。',
    year: 2005,
    genre: ['日常', '治愈'],
    studio: 'Kyoto Animation',
    link: 'https://www.bilibili.com/bangumi/media/md1816',
    progress: 12,
    totalEpisodes: 12,
  },
  {
    id: 'kanon-2006',
    title: 'Kanon (2006)',
    status: 'completed',
    rating: 9.7,
    cover: 'https://i.urusai.cc/9k68v.webp',
    description:
      '主人公相泽祐一在七年前的冬天离开了小镇，搬到了城市。七年后，他重新回到雪国小镇，与童年时的朋友们再度相遇。',
    year: 2006,
    genre: ['校园', '治愈'],
    studio: 'Kyoto Animation',
    link: 'https://www.bilibili.com/bangumi/media/md1375',
    progress: 24,
    totalEpisodes: 24,
  },
  {
    id: 'rewrite',
    title: 'Rewrite',
    status: 'completed',
    rating: 9.5,
    cover: 'https://i.urusai.cc/LmviP.webp',
    description:
      '故事发生在一个名为风祭的绿化都市，主人公天王寺瑚太朗在遇见神秘少女后，逐渐卷入关乎世界命运的隐秘漩涡。',
    year: 2016,
    genre: ['校园', '奇幻'],
    studio: '8bit / Key',
    link: 'https://www.bilibili.com/bangumi/media/md5020',
    progress: 13,
    totalEpisodes: 13,
  },
  {
    id: 'rewrite-2nd',
    title: 'Rewrite 2nd Season',
    status: 'completed',
    rating: 9.5,
    cover: 'https://i.urusai.cc/Jk1BX.webp',
    description:
      '风祭市隐藏的真相全面展开，瑚太朗在月篇与地篇中寻找能够“重写”悲剧命运的唯一可能性。',
    year: 2017,
    genre: ['校园', '奇幻'],
    studio: '8bit / Key',
    link: 'https://www.bilibili.com/bangumi/media/md5806',
    progress: 11,
    totalEpisodes: 11,
  },
  {
    id: 'charlotte',
    title: 'Charlotte',
    status: 'completed',
    rating: 9.5,
    cover: 'https://i.urusai.cc/0277S.webp',
    description:
      '故事发生在一个拥有不完全特殊能力的少年少女们的世界，主人公乙坂有宇拥有“附身并夺取他人能力”的秘密。',
    year: 2015,
    genre: ['校园', '奇幻'],
    studio: 'P.A.Works',
    link: 'https://www.bilibili.com/bangumi/media/md2323',
    progress: 13,
    totalEpisodes: 13,
  },
  {
    id: 'angel-beats',
    title: 'Angel Beats!',
    status: 'completed',
    rating: 9.8,
    cover: 'https://i.urusai.cc/IhifX.webp',
    description:
      '在名为“死后世界”的校园中，失去记忆的少年音无结弦与死后世界战线的伙伴们一同对抗命运，弥补生前遗憾。',
    year: 2010,
    genre: ['校园', '奇幻'],
    studio: 'P.A.Works',
    link: 'https://www.bilibili.com/bangumi/media/md959',
    progress: 13,
    totalEpisodes: 13,
  },
  {
    id: 'relife',
    title: 'ReLIFE',
    status: 'completed',
    rating: 9.9,
    cover: 'https://i.urusai.cc/Q3sig.webp',
    description:
      '27 岁的失业青年海崎新太在人生低谷遇见了 ReLIFE 研究所，服下秘药重返 17 岁的高三校园，开启为期一年的重塑之旅。',
    year: 2016,
    genre: ['校园', '治愈'],
    studio: 'TMS Ent.',
    link: 'https://www.bilibili.com/bangumi/media/md28229193',
    progress: 13,
    totalEpisodes: 13,
  },
];
