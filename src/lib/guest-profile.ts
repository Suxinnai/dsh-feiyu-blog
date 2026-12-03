export type GuestAvatarType = 'preset' | 'qq' | 'custom';

export interface GuestProfile {
  nickname: string;
  title?: string;
  avatarType: GuestAvatarType;
  avatarId: string;
  avatarUrl?: string;
  qqNumber?: string;
  loggedInAt: number;
}

export const GUEST_STORAGE_KEY = 'suxin_guest_profile_v1';
export const GUEST_PROFILE_EVENT = 'suxin:guest-profile-change';
export const OPEN_GUEST_MODAL_EVENT = 'suxin:open-guest-modal';

export interface AvatarPreset {
  id: string;
  label: string;
  bg: string;
  color: string;
  ring: string;
}

export const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: 'starlight',
    label: '星咏',
    bg: 'bg-[#ebe8ff] dark:bg-[#272159]',
    color: 'text-[#5a4fd8] dark:text-[#b8b3ff]',
    ring: 'ring-[#6c63ec]',
  },
  {
    id: 'wing',
    label: '光羽',
    bg: 'bg-[#ffe8f3] dark:bg-[#3e1d35]',
    color: 'text-[#e03e88] dark:text-[#ff8dc1]',
    ring: 'ring-[#ff5fa8]',
  },
  {
    id: 'wave',
    label: '鲸汐',
    bg: 'bg-[#e3f2ff] dark:bg-[#18304d]',
    color: 'text-[#2578d4] dark:text-[#7cc4ff]',
    ring: 'ring-[#3898ff]',
  },
  {
    id: 'breeze',
    label: '微风',
    bg: 'bg-[#e2f8f1] dark:bg-[#173934]',
    color: 'text-[#14947a] dark:text-[#5ce0c4]',
    ring: 'ring-[#2dd4bf]',
  },
  {
    id: 'neko',
    label: '猫耳',
    bg: 'bg-[#f4e8ff] dark:bg-[#311f4d]',
    color: 'text-[#8946d6] dark:text-[#cca3ff]',
    ring: 'ring-[#a855f7]',
  },
  {
    id: 'crescent',
    label: '新月',
    bg: 'bg-[#fff4db] dark:bg-[#3d3017]',
    color: 'text-[#c97e12] dark:text-[#ffd166]',
    ring: 'ring-[#f59e0b]',
  },
];

const LEGACY_AVATAR_MAP: Record<string, string> = {
  sakura: 'wing',
  sky: 'wave',
  star: 'starlight',
  cat: 'neko',
  clover: 'breeze',
  moon: 'crescent',
};

export function normalizePresetId(id?: string): string {
  if (!id) return 'starlight';
  const mapped = LEGACY_AVATAR_MAP[id] || id;
  return AVATAR_PRESETS.some((p) => p.id === mapped) ? mapped : 'starlight';
}

export function getQqAvatarUrl(rawQq: string): string | null {
  const digits = rawQq.replace(/\D/g, '');
  if (digits.length < 5 || digits.length > 12) return null;
  return `https://q1.qlogo.cn/g?b=qq&nk=${digits}&s=100`;
}

export function getGuestProfile(): GuestProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<GuestProfile>;
      if (parsed.nickname && parsed.nickname.trim()) {
        return {
          nickname: parsed.nickname.trim().slice(0, 24),
          avatarType:
            parsed.avatarType === 'qq' || parsed.avatarType === 'custom'
              ? parsed.avatarType
              : 'preset',
          avatarId: normalizePresetId(parsed.avatarId),
          avatarUrl: parsed.avatarUrl,
          qqNumber: parsed.qqNumber,
          loggedInAt: Number(parsed.loggedInAt) || Date.now(),
        };
      }
    }
    // 温和迁移旧版昵称记录
    const legacy = localStorage.getItem('anime_comment_profile');
    if (legacy) {
      const parsed = JSON.parse(legacy) as { author?: string; avatarId?: string };
      if (parsed.author?.trim()) {
        return {
          nickname: parsed.author.trim().slice(0, 24),
          avatarType: 'preset',
          avatarId: normalizePresetId(parsed.avatarId),
          loggedInAt: Date.now(),
        };
      }
    }
  } catch {
    return null;
  }
  return null;
}

export function saveGuestProfile(profile: GuestProfile): void {
  if (typeof window === 'undefined') return;
  try {
    const clean: GuestProfile = {
      nickname: profile.nickname.trim().slice(0, 24),
      avatarType: profile.avatarType,
      avatarId: normalizePresetId(profile.avatarId),
      avatarUrl: profile.avatarUrl,
      qqNumber: profile.qqNumber,
      loggedInAt: profile.loggedInAt || Date.now(),
    };
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(clean));
    window.dispatchEvent(new CustomEvent(GUEST_PROFILE_EVENT, { detail: clean }));
  } catch {
    // ignore storage quota errors
  }
}

export function clearGuestProfile(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(GUEST_STORAGE_KEY);
    localStorage.removeItem('anime_comment_profile');
    window.dispatchEvent(new CustomEvent(GUEST_PROFILE_EVENT, { detail: null }));
  } catch {
    // ignore
  }
}

export function openGuestLoginModal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_GUEST_MODAL_EVENT));
}

/** 将用户选择的本地头像居中裁切压缩为 128×128 轻量 WebP DataURL */
export function compressAvatarImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('请选择图片文件（PNG / JPG / WebP）'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('读取图片失败'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('图片解析失败'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('画布初始化失败'));
          return;
        }
        const minEdge = Math.min(img.width, img.height);
        const sx = (img.width - minEdge) / 2;
        const sy = (img.height - minEdge) / 2;
        ctx.drawImage(img, sx, sy, minEdge, minEdge, 0, 0, size, size);

        let dataUrl = canvas.toDataURL('image/webp', 0.82);
        if (!dataUrl.startsWith('data:image/webp') || dataUrl.length > 22_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        }
        if (dataUrl.length > 24_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.62);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
