import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { isSupabaseConfigured } from '../lib/supabase';

function GoogleOfficialIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthModal() {
  const authModalOpen = useAuthStore((s) => s.authModalOpen);
  const authError = useAuthStore((s) => s.authError);
  const closeAuthModal = useAuthStore((s) => s.closeAuthModal);
  const signInWithGoogle = useAuthStore((s) => s.signInWithGoogle);

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!authModalOpen) {
      setSubmitting(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAuthModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  const handleGoogleClick = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } finally {
      // If redirect doesn't navigate away immediately (e.g. error), re-enable button
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="packstudio-auth-title"
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/55 px-4 backdrop-blur-[3px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeAuthModal();
      }}
    >
      <div className="relative w-full max-w-[360px] rounded-2xl border border-[#3a3a42] bg-[#222226] p-6 text-[#ececec] shadow-[0_24px_60px_rgba(0,0,0,0.55)]">
        <button
          type="button"
          onClick={closeAuthModal}
          aria-label="Cerrar ventana"
          className="absolute right-3.5 top-3.5 flex h-7 w-7 items-center justify-center rounded-md text-[#8a8a94] transition-colors hover:bg-[#323238] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        {/* PackStudio Emblem */}
        <div className="mb-4 flex flex-col items-center text-center">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-[#0d99ff]/30 bg-[#0d99ff]/12 text-[#0d99ff]">
            <svg
              viewBox="0 0 28 28"
              className="h-5 w-5"
              fill="none"
              aria-hidden="true"
            >
              <polygon
                points="14,3.5 23.5,8.7 14,13.9 4.5,8.7"
                fill="currentColor"
                fillOpacity="0.14"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <polygon
                points="4.5,8.7 14,13.9 14,24.5 4.5,19.3"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
              <polygon
                points="23.5,8.7 14,13.9 14,24.5 23.5,19.3"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinejoin="round"
              />
            </svg>
          </div>

          <h2
            id="packstudio-auth-title"
            className="text-[16px] font-semibold tracking-[-0.015em] text-white"
          >
            Guarda tus presets en la nube
          </h2>
          <p className="mt-1.5 max-w-[280px] text-[12px] leading-relaxed text-[#a1a1aa]">
            Accede a tus troqueles y configuraciones desde cualquier dispositivo.
          </p>
        </div>

        {authError && (
          <div className="mb-3 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-center text-[11px] text-red-300">
            {authError}
          </div>
        )}

        {/* Primary Google OAuth Button */}
        <button
          type="button"
          onClick={handleGoogleClick}
          disabled={submitting || !isSupabaseConfigured}
          className="flex h-10 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg bg-white px-4 text-[12.5px] font-medium text-[#18181b] shadow-sm transition-colors hover:bg-[#f4f4f5] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-55"
        >
          <GoogleOfficialIcon />
          <span>
            {submitting ? 'Conectando con Google...' : 'Continuar con Google'}
          </span>
        </button>

        {/* Secondary Guest Option */}
        <button
          type="button"
          onClick={closeAuthModal}
          className="mt-2.5 flex h-9 w-full cursor-pointer items-center justify-center rounded-lg text-[12px] font-medium text-[#9a9aa4] transition-colors hover:bg-[#2c2c32] hover:text-[#e4e4e7]"
        >
          Seguir sin cuenta
        </button>
      </div>
    </div>
  );
}
