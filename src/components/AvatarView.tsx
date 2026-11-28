import React, { useState } from 'react';
import {
  Cat,
  Feather,
  Moon,
  Sparkles,
  Waves,
  Wind,
} from 'lucide-react';
import { AVATAR_PRESETS, normalizePresetId } from '../lib/guest-profile';

interface AvatarViewProps {
  avatarId?: string;
  avatarUrl?: string;
  name?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  xs: { box: 'w-6 h-6 rounded-lg', icon: 'w-3.5 h-3.5' },
  sm: { box: 'w-8 h-8 rounded-xl', icon: 'w-4 h-4' },
  md: { box: 'w-10 h-10 rounded-xl', icon: 'w-5 h-5' },
  lg: { box: 'w-14 h-14 rounded-2xl', icon: 'w-7 h-7' },
};

function PresetIcon({ id, className }: { id: string; className: string }) {
  switch (id) {
    case 'wing':
      return <Feather className={className} />;
    case 'wave':
      return <Waves className={className} />;
    case 'breeze':
      return <Wind className={className} />;
    case 'neko':
      return <Cat className={className} />;
    case 'crescent':
      return <Moon className={className} />;
    case 'starlight':
    default:
      return <Sparkles className={className} />;
  }
}

export default function AvatarView({
  avatarId,
  avatarUrl,
  name = '冒险者',
  size = 'md',
  className = '',
}: AvatarViewProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const s = SIZE_MAP[size];

  if (avatarId === 'dafeiyu') {
    return (
      <div
        className={`${s.box} overflow-hidden ring-2 ring-[var(--sk-pri)]/55 bg-[#eef2ff] dark:bg-[#23204a] flex-shrink-0 ${className}`}
        title={name}
      >
        <img src="/dafeiyu-avatar.png" alt={name} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (avatarId === 'mascot') {
    return (
      <div
        className={`${s.box} overflow-hidden ring-2 ring-[var(--sk-acc)]/55 bg-[var(--sk-card-muted)] flex-shrink-0 ${className}`}
        title={name}
      >
        <img src="/Suxinnai.jpg" alt={name} className="w-full h-full object-cover" />
      </div>
    );
  }

  if (avatarUrl && !imgFailed) {
    return (
      <div
        className={`${s.box} overflow-hidden border border-[var(--sk-border-hover)] bg-[var(--sk-card-muted)] flex-shrink-0 ${className}`}
        title={name}
      >
        <img
          src={avatarUrl}
          alt={name}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  const normalized = normalizePresetId(avatarId);
  const preset = AVATAR_PRESETS.find((p) => p.id === normalized) || AVATAR_PRESETS[0];

  return (
    <div
      className={`${s.box} ${preset.bg} ${preset.color} border border-[var(--sk-border-subtle)] flex items-center justify-center flex-shrink-0 select-none ${className}`}
      title={name}
    >
      <PresetIcon id={preset.id} className={s.icon} />
    </div>
  );
}
