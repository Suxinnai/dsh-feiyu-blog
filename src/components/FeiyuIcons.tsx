import React from 'react';

interface IconProps {
  className?: string;
}

/** 2-Tone Cel SVG: 热腾腾白米饭碗 */
export function RiceBowlSvg({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* Steam wisps */}
      <path
        d="M12 5.5c0-1.2 1-1.6 1-2.8M16 4.8c0-1.2 1-1.6 1-2.8M20 5.5c0-1.2 1-1.6 1-2.8"
        stroke="var(--sk-acc)"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.85"
      />
      {/* Fluffy white rice dome */}
      <path
        d="M7 16.5C7 11.6 11 8.5 16 8.5C21 8.5 25 11.6 25 16.5H7Z"
        fill="#FFFFFF"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Rice texture dots */}
      <path
        d="M12.5 12.2l1.2-.5M17.2 11.5l1.3.4M15.2 14.2l1.4-.3"
        stroke="var(--sk-soft)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Ceramic bowl */}
      <path
        d="M5.5 16.5h21c-.5 5.4-4.6 9.5-10.5 9.5S6 21.9 5.5 16.5Z"
        fill="var(--sk-pri)"
        fillOpacity="0.22"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Bowl sakura stripe */}
      <path
        d="M7.6 19.6h16.8"
        stroke="var(--sk-acc)"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.75"
      />
      {/* Bowl foot */}
      <path
        d="M12 26h8v2a1 1 0 0 1-1 1h-6a1 1 0 0 1-1-1v-2Z"
        fill="var(--sk-card)"
        stroke="var(--sk-ink)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 2-Tone Cel SVG: 深海四格漫画分镜板 */
export function SketchpadSvg({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <rect
        x="4.5"
        y="6"
        width="20"
        height="21"
        rx="3.5"
        fill="#FFFFFF"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
      />
      {/* 4-koma panels */}
      <rect x="7.5" y="9" width="6.5" height="6.5" rx="1.2" fill="var(--sk-pri)" fillOpacity="0.22" stroke="var(--sk-pri)" strokeWidth="1.2" />
      <rect x="15.5" y="9" width="6" height="6.5" rx="1.2" fill="var(--sk-acc)" fillOpacity="0.2" stroke="var(--sk-acc)" strokeWidth="1.2" />
      <rect x="7.5" y="17.5" width="14" height="6.5" rx="1.2" fill="var(--sk-soft)" fillOpacity="0.3" stroke="var(--sk-ink)" strokeWidth="1.2" />
      {/* Stylus pen */}
      <path
        d="M21 20.5L27.5 10.5L29.8 12L23.3 22L20.2 23.2L21 20.5Z"
        fill="var(--sk-acc)"
        fillOpacity="0.88"
        stroke="var(--sk-ink)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** 2-Tone Cel SVG: 云旅行便携相机 */
export function TravelCameraSvg({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* Top viewfinder bump */}
      <path
        d="M11.5 9L13 6.5h6L20.5 9"
        fill="var(--sk-soft)"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Camera body */}
      <rect
        x="4.5"
        y="9"
        width="23"
        height="16.5"
        rx="4"
        fill="#FFFFFF"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
      />
      {/* Pastel top band */}
      <path
        d="M5.5 13h21"
        stroke="var(--sk-pri)"
        strokeWidth="1.4"
        opacity="0.35"
      />
      {/* Lens outer */}
      <circle
        cx="16"
        cy="17.5"
        r="5.2"
        fill="var(--sk-pri)"
        fillOpacity="0.22"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
      />
      {/* Lens inner */}
      <circle cx="16" cy="17.5" r="2.3" fill="var(--sk-pri)" fillOpacity="0.6" />
      <circle cx="14.7" cy="16.2" r="1" fill="#FFFFFF" />
      {/* Shutter pink dot */}
      <circle cx="23" cy="12.5" r="1.4" fill="var(--sk-acc)" />
    </svg>
  );
}

/** 2-Tone Cel SVG: 大肥鱼专属鲸鱼尾巴 */
export function WhaleTailSvg({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      {/* Sparkle droplet */}
      <path
        d="M16 4.5l1.1 2.4 2.4 1.1-2.4 1.1L16 11.5l-1.1-2.4-2.4-1.1 2.4-1.1L16 4.5Z"
        fill="var(--sk-acc)"
      />
      {/* Whale fluke */}
      <path
        d="M16 25.5C16 19.5 13.5 16.5 9.5 15.5C6.2 14.7 4.2 12.2 5.2 10.5C6.5 8.5 11.8 10 16 14.6C20.2 10 25.5 8.5 26.8 10.5C27.8 12.2 25.8 14.7 22.5 15.5C18.5 16.5 16 19.5 16 25.5Z"
        fill="var(--sk-pri)"
        fillOpacity="0.28"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Gentle ocean ripple */}
      <path
        d="M6.5 26.5c2.2-1.4 4.5-1.4 6.5 0s4.3 1.4 6.5 0 4.3-1.4 6 0"
        stroke="var(--sk-pri)"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 2-Tone Cel SVG: 和风御神签筒 */
export function OmikujiTubeSvg({ className = 'w-8 h-8' }: IconProps) {
  return (
    <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
      {/* Fortune stick peeking out */}
      <rect
        x="16.2"
        y="3.5"
        width="3.6"
        height="11"
        rx="1.2"
        fill="#FFFFFF"
        stroke="var(--sk-ink)"
        strokeWidth="1.6"
      />
      <rect x="16.8" y="4.5" width="2.4" height="3.2" rx="0.6" fill="var(--sk-acc)" />
      {/* Hexagonal shrine cylinder */}
      <path
        d="M10.5 12.5L18 9.5L25.5 12.5V29L18 32L10.5 29V12.5Z"
        fill="#FFFFFF"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M18 9.5V32"
        stroke="var(--sk-soft)"
        strokeWidth="1.3"
        strokeDasharray="2 2"
      />
      {/* Decorative sakura paper band */}
      <rect
        x="12.5"
        y="16"
        width="11"
        height="9.5"
        rx="2"
        fill="var(--sk-acc)"
        fillOpacity="0.18"
        stroke="var(--sk-acc)"
        strokeWidth="1.4"
      />
      <path
        d="M18 18.2v5M16 20.7h4"
        stroke="var(--sk-ink)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Corner sparkles */}
      <circle cx="7" cy="11" r="1.4" fill="var(--sk-pri)" />
      <circle cx="29.5" cy="14" r="1.6" fill="var(--sk-acc)" />
    </svg>
  );
}

/** 2-Tone Cel SVG: 冒险者公会星纹徽章 */
export function GuildCrestSvg({ className = 'w-6 h-6' }: IconProps) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden="true">
      <path
        d="M16 3.5L26.5 7.5V15.5C26.5 21.8 22.1 26.7 16 28.5C9.9 26.7 5.5 21.8 5.5 15.5V7.5L16 3.5Z"
        fill="var(--sk-pri)"
        fillOpacity="0.16"
        stroke="var(--sk-ink)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M16 9.5L17.9 13.7L22.5 14.3L19.1 17.4L20 22L16 19.7L12 22L12.9 17.4L9.5 14.3L14.1 13.7L16 9.5Z"
        fill="var(--sk-acc)"
        fillOpacity="0.82"
        stroke="var(--sk-ink)"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
