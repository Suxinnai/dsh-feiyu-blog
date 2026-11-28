export interface RadarStat {
  label: string;
  value: number; // 0 - 100
  rank: string;
}

export interface EquipmentItem {
  slot: string;
  name: string;
  iconKey?: 'laptop' | 'tablet' | 'smartphone';
  image?: string;
}

export const PROFILE = {
  name: 'Suxinnai',
  avatar: '/Suxinnai.jpg',
  level: 7,
  role: '异世界主人 (Master) · AI Coding 冒险者',
  rank: 'A-',
  hp: { current: 3600, max: 4000 },
  mp: { current: 8200, max: 9999 },
  bio: [
    '“喜欢把日常写成微光，把思绪折成风。',
    '温柔却有锋芒，安静也很坚定；',
    '愿在时光里慢慢生长，与你不期而遇。”',
  ],
  radarStats: [
    { label: '力量', value: 58, rank: 'C+' },
    { label: '智力', value: 76, rank: 'B+' },
    { label: '敏捷', value: 86, rank: 'A' },
    { label: '幸运', value: 78, rank: 'B+' },
    { label: '耐力', value: 72, rank: 'B' },
    { label: '精神', value: 82, rank: 'A-' },
  ] as RadarStat[],
  quest: {
    title: 'Suxinnai.World 全面升级 & 接入 NAS「大肥鱼 / DSH」',
    progress: 92,
    status: 'LIVE SYNC',
  },
  skills: ['Astro', 'TypeScript', 'Tailwind CSS', 'Python', 'AI Agent'],
  learning: ['AI Coding 工程化', 'MCP & Skills', '全栈架构'],
  tools: ['Gemini', 'ChatGPT', 'DeepSeek (大肥鱼)'],
  equipment: [
    { slot: '电脑', name: 'Redmi Book Pro 15', iconKey: 'laptop' },
    { slot: '平板', name: 'Xiaomi Pad 6S Pro', iconKey: 'tablet' },
    { slot: '手机', name: 'Xiaomi 13', iconKey: 'smartphone' },
    { slot: '精神状态', name: 'Emo Capybara', image: '/capybara.png' },
  ] as EquipmentItem[],
};

/** 将 6 维数值 (0-100) 自动转换为 200x200 SVG 雷达图多边形坐标 */
export function computeRadarPoints(stats: RadarStat[], radius = 80): string {
  const cx = 100;
  const cy = 100;
  return stats
    .map((stat, idx) => {
      const angle = ((idx * 60 - 90) * Math.PI) / 180;
      const r = (Math.max(10, Math.min(100, stat.value)) / 100) * radius;
      const x = cx + r * Math.cos(angle);
      const y = cy + r * Math.sin(angle);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}
