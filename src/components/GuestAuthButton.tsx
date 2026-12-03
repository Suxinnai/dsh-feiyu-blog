import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  ImagePlus,
  LogOut,
  MessageSquare,
  Sparkles,
  UserRound,
  X,
} from 'lucide-react';
import AvatarView from './AvatarView';
import {
  AVATAR_PRESETS,
  GUEST_PROFILE_EVENT,
  OPEN_GUEST_MODAL_EVENT,
  clearGuestProfile,
  compressAvatarImage,
  getGuestProfile,
  getQqAvatarUrl,
  saveGuestProfile,
  type GuestAvatarType,
  type GuestProfile,
} from '../lib/guest-profile';

const ADVENTURER_TITLES = [
  '深海旅人',
  '白米饭投喂官',
  '漫画鉴赏家',
  '云旅行同好',
  '酒馆常客',
] as const;

function computeGuildCode(name: string): string {
  const s = name.trim() || 'FEIYU';
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `DFY-${String(Math.abs(h) % 9000 + 1000)}`;
}

export default function GuestAuthButton() {
  const [profile, setProfile] = useState<GuestProfile | null>(null);
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  // Modal form state
  const [nickname, setNickname] = useState('');
  const [advTitle, setAdvTitle] = useState<string>(ADVENTURER_TITLES[0]);
  const [avatarTab, setAvatarTab] = useState<GuestAvatarType>('preset');
  const [avatarId, setAvatarId] = useState('starlight');
  const [qqInput, setQqInput] = useState('');
  const [customDataUrl, setCustomDataUrl] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const syncFromStorage = () => {
    setProfile(getGuestProfile());
  };

  useEffect(() => {
    setMounted(true);
    syncFromStorage();

    const onProfileChange = () => syncFromStorage();
    const onOpenModal = () => openEditor();

    window.addEventListener(GUEST_PROFILE_EVENT, onProfileChange);
    window.addEventListener(OPEN_GUEST_MODAL_EVENT, onOpenModal);
    return () => {
      window.removeEventListener(GUEST_PROFILE_EVENT, onProfileChange);
      window.removeEventListener(OPEN_GUEST_MODAL_EVENT, onOpenModal);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const openEditor = () => {
    const cur = getGuestProfile();
    setNickname(cur?.nickname || '');
    setAdvTitle(cur?.title || ADVENTURER_TITLES[0]);
    setAvatarTab(cur?.avatarType || 'preset');
    setAvatarId(cur?.avatarId || 'starlight');
    setQqInput(cur?.qqNumber || '');
    setCustomDataUrl(cur?.avatarType === 'custom' ? cur.avatarUrl : undefined);
    setError(null);
    setOpen(true);
  };

  const previewAvatarUrl =
    avatarTab === 'qq'
      ? getQqAvatarUrl(qqInput) || undefined
      : avatarTab === 'custom'
      ? customDataUrl
      : undefined;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressAvatarImage(file);
      setCustomDataUrl(dataUrl);
      setAvatarTab('custom');
    } catch (err) {
      setError(err instanceof Error ? err.message : '图片处理失败');
    } finally {
      e.target.value = '';
    }
  };

  const handleSave = (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = nickname.trim().slice(0, 24);
    if (!trimmed) {
      setError('请填写你的冒险者昵称~');
      return;
    }

    let finalType: GuestAvatarType = avatarTab;
    let finalUrl: string | undefined;
    let finalQq: string | undefined;

    if (avatarTab === 'qq') {
      const qqUrl = getQqAvatarUrl(qqInput);
      if (!qqUrl) {
        setError('请输入 5-12 位有效 QQ 号，或改选矢量徽章/上传图片');
        return;
      }
      finalUrl = qqUrl;
      finalQq = qqInput.replace(/\D/g, '');
    } else if (avatarTab === 'custom') {
      if (!customDataUrl) {
        setError('请先上传一张头像图片，或改选矢量徽章');
        return;
      }
      finalUrl = customDataUrl;
    } else {
      finalType = 'preset';
    }

    const next: GuestProfile = {
      nickname: trimmed,
      title: advTitle,
      avatarType: finalType,
      avatarId,
      avatarUrl: finalUrl,
      qqNumber: finalQq,
      loggedInAt: Date.now(),
    };
    saveGuestProfile(next);
    setProfile(next);
    setOpen(false);
    window.showSakugaToast?.(`欢迎来到大肥鱼的异世界，${trimmed}！`);
  };

  const handleLogout = () => {
    clearGuestProfile();
    setProfile(null);
    setOpen(false);
    window.showSakugaToast?.('已退出游客身份');
  };

  return (
    <>
      <button
        type="button"
        onClick={openEditor}
        title={profile ? `当前冒险者：${profile.nickname}（点击修改）` : '游客登录，设置昵称和头像'}
        className={`inline-flex items-center gap-1.5 sm:gap-2 h-9 px-2.5 sm:px-3 rounded-xl transition-all cursor-pointer whitespace-nowrap flex-shrink-0 max-w-[140px] sm:max-w-[156px] ${
          !mounted
            ? 'bg-[var(--sk-card-muted)]/85 border border-[var(--sk-border-subtle)] text-transparent w-[72px] sm:w-[96px]'
            : profile
            ? 'bg-[var(--sk-card)] border-[1.5px] border-[var(--sk-border-hover)] hover:border-[var(--sk-ink)] text-[var(--sk-ink)] shadow-[2px_2px_0_var(--sk-soft)]'
            : 'bg-[var(--sk-ink)] text-[var(--sk-card)] border-[1.5px] border-[var(--sk-ink)] shadow-[2px_3px_0_var(--sk-soft)] hover:-translate-y-0.5'
        }`}
      >
        {!mounted ? (
          <span className="text-xs font-bold select-none">登录</span>
        ) : profile ? (
          <>
            <AvatarView
              avatarId={profile.avatarId}
              avatarUrl={profile.avatarUrl}
              name={profile.nickname}
              size="xs"
            />
            <span className="text-xs font-bold truncate max-w-[68px] sm:max-w-[92px]">
              {profile.nickname}
            </span>
          </>
        ) : (
          <>
            <UserRound className="w-3.5 h-3.5 flex-shrink-0" />
            <span className="text-xs font-bold sm:hidden">登录</span>
            <span className="text-xs font-bold hidden sm:inline">游客登录</span>
          </>
        )}
      </button>

      {mounted &&
        open &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] bg-[#141033]/65 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full sm:max-w-md max-h-[90dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[var(--sk-card)] border-t-2 sm:border-2 border-[var(--sk-ink)] sm:shadow-[8px_9px_0_var(--sk-soft)] overflow-hidden animate-comic-pop"
              style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="px-5 sm:px-6 py-4 border-b border-[var(--sk-border-subtle)] flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[var(--sk-pri)]/12 text-[var(--sk-pri)] flex items-center justify-center flex-shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="font-display font-bold text-base text-[var(--sk-ink)] leading-tight">
                      冒险者身份卡
                    </h2>
                    <p className="text-[11px] text-[var(--sk-dim)] truncate">
                      免注册游客登录 · 留言与评论全站同步
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="w-8 h-8 rounded-xl bg-[var(--sk-card-muted)] hover:bg-[var(--sk-border-subtle)] text-[var(--sk-dim)] flex items-center justify-center cursor-pointer flex-shrink-0"
                  aria-label="关闭窗口"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-5 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto">
                {/* Collectible Anime Guild Pass Preview */}
                <div className="relative rounded-2xl overflow-hidden p-4 sm:p-5 bg-gradient-to-br from-[#1d2552] via-[#2b346e] to-[#231b4a] text-white border border-white/15 shadow-[0_12px_26px_-10px_rgba(29,26,74,0.55)]">
                  {/* Subtle orbital rings & shimmer */}
                  <div
                    className="absolute -right-8 -top-10 w-36 h-36 rounded-full border border-white/12 pointer-events-none"
                    aria-hidden="true"
                  />
                  <div
                    className="absolute right-4 -bottom-14 w-32 h-32 rounded-full bg-[#ff6eb4]/20 blur-2xl pointer-events-none"
                    aria-hidden="true"
                  />

                  <div className="relative z-10 flex items-center justify-between text-[10px] font-mono tracking-[0.14em] text-white/65 mb-3">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
                      DAFEIYU GUILD PASS
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/85 font-bold">
                      #{computeGuildCode(nickname)}
                    </span>
                  </div>

                  <div className="relative z-10 flex items-center gap-3.5">
                    <div className="p-0.5 rounded-2xl bg-gradient-to-tr from-[#6ee7b7] via-[#8f8df7] to-[#ff6eb4] shadow-md flex-shrink-0">
                      <div className="rounded-[14px] overflow-hidden bg-[#1b1742]">
                        <AvatarView
                          avatarId={avatarId}
                          avatarUrl={previewAvatarUrl}
                          name={nickname || '冒险者'}
                          size="lg"
                        />
                      </div>
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-display font-extrabold text-lg text-white truncate">
                          {nickname.trim() || '未命名冒险者'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ff6eb4]/25 text-[#ffd4ea] border border-[#ff6eb4]/40 flex-shrink-0">
                          {advTitle}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/70 font-mono">
                        {avatarTab === 'qq'
                          ? '头像源 · QQ 实时同步'
                          : avatarTab === 'custom'
                          ? '头像源 · 本地自定义头像'
                          : '头像源 · 异世界矢量徽章'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Nickname + Title Chips */}
                <div className="space-y-2.5">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-[var(--sk-ink)]">
                      冒险者昵称
                    </label>
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value)}
                      maxLength={24}
                      placeholder="输入你喜欢的昵称..."
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--sk-card-muted)]/60 border-[1.5px] border-[var(--sk-border-subtle)] text-base sm:text-sm font-medium text-[var(--sk-ink)] placeholder:text-[var(--sk-dim)] focus:outline-none focus:bg-[var(--sk-card)] focus:border-[var(--sk-pri)] transition-colors"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-bold text-[var(--sk-dim)] mr-1">称号：</span>
                    {ADVENTURER_TITLES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setAdvTitle(t)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                          advTitle === t
                            ? 'bg-[var(--sk-pri)]/14 text-[var(--sk-pri)] border-[var(--sk-pri)]/45'
                            : 'bg-[var(--sk-card-muted)]/55 text-[var(--sk-dim)] border-transparent hover:text-[var(--sk-ink)]'
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Avatar Source Switcher */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-bold text-[var(--sk-ink)]">
                      选择头像
                    </label>
                    <div className="grid grid-cols-3 sm:inline-flex p-0.5 rounded-xl bg-[var(--sk-card-muted)] border border-[var(--sk-border-subtle)] text-[11px] font-semibold">
                      {(
                        [
                          { id: 'preset', label: '矢量徽章' },
                          { id: 'qq', label: 'QQ 头像' },
                          { id: 'custom', label: '上传图片' },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => {
                            setAvatarTab(tab.id);
                            setError(null);
                          }}
                          className={`px-2.5 py-1.5 sm:py-1 rounded-lg transition-all cursor-pointer ${
                            avatarTab === tab.id
                              ? 'bg-[var(--sk-card)] text-[var(--sk-pri)] shadow-xs font-bold'
                              : 'text-[var(--sk-dim)] hover:text-[var(--sk-ink)]'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {avatarTab === 'preset' && (
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                      {AVATAR_PRESETS.map((preset) => {
                        const selected = avatarId === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setAvatarId(preset.id)}
                            className={`flex flex-col items-center gap-1 p-2 sm:p-1.5 rounded-xl transition-all cursor-pointer ${
                              selected
                                ? 'bg-[var(--sk-card-muted)] ring-2 ring-[var(--sk-pri)]'
                                : 'hover:bg-[var(--sk-card-muted)]/60 opacity-85 hover:opacity-100'
                            }`}
                          >
                            <AvatarView avatarId={preset.id} size="sm" />
                            <span className="text-[10.5px] sm:text-[10px] font-semibold text-[var(--sk-dim)]">
                              {preset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {avatarTab === 'qq' && (
                    <div className="space-y-2">
                      <div className="relative">
                        <MessageSquare className="w-4 h-4 text-[var(--sk-dim)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          inputMode="numeric"
                          value={qqInput}
                          onChange={(e) => setQqInput(e.target.value.replace(/\D/g, '').slice(0, 12))}
                          placeholder="输入 QQ 号自动拉取头像（不公开号码）"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[var(--sk-card-muted)]/60 border-[1.5px] border-[var(--sk-border-subtle)] text-base sm:text-sm font-mono text-[var(--sk-ink)] placeholder:font-sans placeholder:text-xs placeholder:text-[var(--sk-dim)] focus:outline-none focus:bg-[var(--sk-card)] focus:border-[var(--sk-pri)]"
                        />
                      </div>
                      <p className="text-[11px] text-[var(--sk-dim)]">
                        群友直接填 QQ 号就能同步头像，上方预览实时生效。
                      </p>
                    </div>
                  )}

                  {avatarTab === 'custom' && (
                    <div className="flex items-center gap-3">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleFileChange}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border-2 border-dashed border-[var(--sk-border-hover)] hover:border-[var(--sk-pri)] bg-[var(--sk-card-muted)]/50 text-xs font-bold text-[var(--sk-ink)] transition-colors cursor-pointer"
                      >
                        <ImagePlus className="w-4 h-4 text-[var(--sk-pri)]" />
                        {customDataUrl ? '重新选择本地头像' : '选择本地图片（自动裁切压缩）'}
                      </button>
                    </div>
                  )}
                </div>

                {error && (
                  <p className="text-xs font-semibold text-[var(--sk-acc)]">{error}</p>
                )}

                <div className="flex items-center justify-between gap-3 pt-1">
                  {profile ? (
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[var(--sk-dim)] hover:text-[var(--sk-acc)] hover:bg-[var(--sk-acc)]/10 transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      退出游客
                    </button>
                  ) : (
                    <span className="text-[11px] text-[var(--sk-dim)]">
                      仅保存在当前浏览器
                    </span>
                  )}

                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[var(--sk-ink)] text-[var(--sk-card)] border-2 border-[var(--sk-ink)] shadow-[3px_4px_0_var(--sk-soft)] hover:-translate-y-0.5 text-xs font-bold transition-all cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    保存并登录
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
