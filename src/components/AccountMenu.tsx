import { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
  Check,
  Cloud,
  CloudOff,
  Loader2,
  LogOut,
  RefreshCw,
  User as UserIcon,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { usePackagingStore } from '../store/usePackagingStore';

interface AccountMenuProps {
  variant: 'studio' | 'home';
}

function getInitials(name: string, email: string): string {
  const source = (name || email || 'U').trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function AccountMenu({ variant }: AccountMenuProps) {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const syncStatus = useAuthStore((s) => s.syncStatus);
  const syncError = useAuthStore((s) => s.syncError);
  const openAuthModal = useAuthStore((s) => s.openAuthModal);
  const retrySync = useAuthStore((s) => s.retrySync);
  const signOut = useAuthStore((s) => s.signOut);
  const customPresetsCount = usePackagingStore((s) => s.customPresets.length);

  const [menuOpen, setMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile?.avatarUrl]);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  // Guest state: sleek "Iniciar sesión" button
  if (!user) {
    if (variant === 'home') {
      return (
        <button
          type="button"
          onClick={openAuthModal}
          className="pointer-events-auto flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-black/8 bg-white/78 px-3.5 text-[12px] font-medium text-[#3f3f46] shadow-[0_2px_10px_rgba(0,0,0,0.04)] backdrop-blur-md transition-all hover:border-black/15 hover:bg-white hover:text-[#111111]"
        >
          <UserIcon className="h-3.5 w-3.5 text-[#71717a]" />
          <span>Iniciar sesión</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={openAuthModal}
        className="flex h-7 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md border border-[#383838] bg-[#2c2c2c] px-2.5 text-[11px] font-medium text-[#dcdcdc] transition-colors hover:bg-[#353535] hover:text-white"
      >
        <UserIcon className="h-3.5 w-3.5 shrink-0 text-[#a1a1a1]" />
        <span>Iniciar sesión</span>
      </button>
    );
  }

  const displayName = profile?.fullName || user.email?.split('@')[0] || 'Usuario';
  const displayEmail = profile?.email || user.email || '';
  const avatarUrl = !avatarFailed ? profile?.avatarUrl : null;
  const initials = getInitials(displayName, displayEmail);
  const planLabel = profile?.plan ? `Plan ${profile.plan}` : 'Plan Free';

  const syncDotClass =
    syncStatus === 'syncing'
      ? 'bg-[#0d99ff] animate-pulse'
      : syncStatus === 'error'
        ? 'bg-amber-400'
        : 'bg-emerald-400';

  const isHome = variant === 'home';

  return (
    <div ref={containerRef} className="pointer-events-auto relative">
      <button
        type="button"
        onClick={() => setMenuOpen((v) => !v)}
        aria-expanded={menuOpen}
        title={`${displayName} (${displayEmail})`}
        className={`relative flex cursor-pointer items-center justify-center rounded-full transition-all ${
          isHome
            ? 'h-8 w-8 border border-black/12 bg-white/90 shadow-[0_2px_10px_rgba(0,0,0,0.06)] hover:ring-2 hover:ring-black/10'
            : 'h-7 w-7 border border-[#45454c] bg-[#2f2f35] hover:ring-2 hover:ring-[#0d99ff]/50'
        }`}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setAvatarFailed(true)}
            className="h-full w-full rounded-full object-cover"
          />
        ) : (
          <span
            className={`text-[10.5px] font-semibold tracking-tight ${
              isHome ? 'text-[#18181b]' : 'text-[#ececec]'
            }`}
          >
            {initials}
          </span>
        )}
        <span
          className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 ${
            isHome ? 'border-[#f8f9fa]' : 'border-[#252525]'
          } ${syncDotClass}`}
        />
      </button>

      {menuOpen && (
        <div
          className={`absolute right-0 z-[60] mt-2 w-64 rounded-xl border p-3 shadow-2xl backdrop-blur-md ${
            isHome
              ? 'border-black/10 bg-white/96 text-[#18181b]'
              : 'border-[#3d3d44] bg-[#232327]/98 text-[#ececec]'
          }`}
        >
          {/* User Identity Header */}
          <div className="flex items-center gap-2.5 pb-2.5">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border ${
                isHome
                  ? 'border-black/10 bg-[#f4f4f5] text-[#18181b]'
                  : 'border-[#45454c] bg-[#2e2e34] text-white'
              }`}
            >
              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="text-[12px] font-semibold">{initials}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-[12px] font-semibold">
                  {displayName}
                </span>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-medium ${
                    isHome
                      ? 'bg-[#f4f4f5] text-[#52525b] border border-black/6'
                      : 'bg-[#1a1a1e] text-[#a1a1aa] border border-[#36363d]'
                  }`}
                >
                  {planLabel}
                </span>
              </div>
              <p
                className={`truncate text-[10.5px] ${
                  isHome ? 'text-[#71717a]' : 'text-[#8e8e98]'
                }`}
                title={displayEmail}
              >
                {displayEmail}
              </p>
            </div>
          </div>

          {/* Sync Status + Presets Count */}
          <div
            className={`space-y-1.5 border-y py-2.5 text-[11px] ${
              isHome ? 'border-black/8' : 'border-[#33333a]'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`flex items-center gap-1.5 ${
                  syncStatus === 'error'
                    ? 'text-amber-500'
                    : syncStatus === 'syncing'
                      ? 'text-[#0d99ff]'
                      : isHome
                        ? 'text-emerald-600'
                        : 'text-emerald-400'
                }`}
              >
                {syncStatus === 'syncing' ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Sincronizando...</span>
                  </>
                ) : syncStatus === 'error' ? (
                  <>
                    <CloudOff className="h-3.5 w-3.5" />
                    <span>Error de sincronización</span>
                  </>
                ) : (
                  <>
                    <Cloud className="h-3.5 w-3.5" />
                    <span>Sincronizado en la nube</span>
                  </>
                )}
              </span>
              {syncStatus !== 'syncing' && syncStatus !== 'error' && (
                <Check
                  className={`h-3.5 w-3.5 ${
                    isHome ? 'text-emerald-600' : 'text-emerald-400'
                  }`}
                />
              )}
              {syncStatus === 'error' && (
                <button
                  type="button"
                  onClick={() => void retrySync()}
                  className={`flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors ${
                    isHome
                      ? 'bg-amber-50 text-amber-700 hover:bg-amber-100'
                      : 'bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                  }`}
                >
                  <RefreshCw className="h-2.5 w-2.5" />
                  <span>Reintentar</span>
                </button>
              )}
            </div>

            {syncStatus === 'error' && syncError && (
              <p
                title={syncError}
                className={`line-clamp-2 rounded px-2 py-1 text-[10px] leading-snug ${
                  isHome
                    ? 'bg-amber-50 text-amber-800 border border-amber-200/80'
                    : 'bg-amber-500/10 text-amber-200/90 border border-amber-500/20'
                }`}
              >
                {syncError}
              </p>
            )}

            <div
              className={`flex items-center justify-between ${
                isHome ? 'text-[#52525b]' : 'text-[#a1a1aa]'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Bookmark className="h-3.5 w-3.5 text-[#0d99ff]" />
                <span>Presets guardados</span>
              </span>
              <span className="font-semibold tabular-nums">
                {customPresetsCount}
              </span>
            </div>
          </div>

          {/* Sign Out */}
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              void signOut();
            }}
            className={`mt-2 flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg text-[11.5px] font-medium transition-colors ${
              isHome
                ? 'text-[#52525b] hover:bg-red-50 hover:text-red-600'
                : 'text-[#b5b5be] hover:bg-red-500/12 hover:text-red-300'
            }`}
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  );
}
