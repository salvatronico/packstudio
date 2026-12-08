import { useEffect } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightInspector } from './components/RightInspector';
import { HomeOverlay } from './components/HomeOverlay';
import { OnboardingTour } from './components/OnboardingTour';
import { AuthModal } from './components/AuthModal';
import { PresentationTopBar } from './components/PresentationTopBar';
import { PresentationPanel } from './components/PresentationPanel';
import { PresentationFrameOverlay } from './components/PresentationFrameOverlay';
import { StudioScene } from './scene/StudioScene';
import { usePackagingStore } from './store/usePackagingStore';
import { useAuthStore } from './store/useAuthStore';

export function App() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const uiTheme = usePackagingStore((s) => s.uiTheme);
  const initAuth = useAuthStore((s) => s.initAuth);
  const oauthErrorBanner = useAuthStore((s) => s.oauthErrorBanner);
  const dismissOAuthErrorBanner = useAuthStore(
    (s) => s.dismissOAuthErrorBanner
  );
  const isStudio = appScreen === 'studio';
  const isPresentation = appScreen === 'presentation';

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = uiTheme;
    root.classList.toggle('dark', uiTheme === 'dark');
  }, [uiTheme]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#f8f9fa] text-[var(--ui-text)]">
      {/* Single Persistent WebGL 3D Canvas (zero flashes between Home & Studio) */}
      <StudioScene />

      {/* Minimalist Gallery Home Overlay */}
      <HomeOverlay />

      {/* Sliding Figma Studio Chrome: TopBar (from top) */}
      <div
        className={`fixed top-0 left-0 right-0 z-40 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isStudio
            ? 'translate-y-0 pointer-events-auto'
            : '-translate-y-full pointer-events-none'
        }`}
      >
        <TopBar />
      </div>

      {/* Sliding Figma Studio Chrome: LeftPanel (from left) */}
      <div
        className={`fixed top-12 bottom-0 left-0 z-30 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isStudio
            ? 'translate-x-0 pointer-events-auto'
            : '-translate-x-full pointer-events-none'
        }`}
      >
        <LeftPanel />
      </div>

      {/* Sliding Figma Studio Chrome: RightInspector (from right) */}
      <div
        className={`fixed top-12 bottom-0 right-0 z-30 transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isStudio
            ? 'translate-x-0 pointer-events-auto'
            : 'translate-x-full pointer-events-none'
        }`}
      >
        <RightInspector />
      </div>

      {/* Presentation Mode: Minimalist Top Bar (slides from top) */}
      <div
        className={`fixed top-0 left-0 right-0 z-40 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isPresentation
            ? 'translate-y-0 pointer-events-auto'
            : '-translate-y-full pointer-events-none'
        }`}
      >
        <PresentationTopBar />
      </div>

      {/* Presentation Mode: Photographic Aspect-Ratio Framing Matte Overlay */}
      <PresentationFrameOverlay />

      {/* Presentation Mode: Collapsible 2-Tab Right Panel (slides from right) */}
      <div
        className={`fixed top-12 bottom-0 right-0 z-30 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isPresentation
            ? 'translate-x-0 pointer-events-auto'
            : 'translate-x-full pointer-events-none'
        }`}
      >
        <PresentationPanel />
      </div>

      {/* Interactive First-Time Studio Onboarding Tour */}
      <OnboardingTour />

      {/* Minimalist Google OAuth Login Modal */}
      <AuthModal />

      {/* Visible OAuth Error Toast/Alert Banner (never silently swallows OAuth errors) */}
      {oauthErrorBanner && (
        <div
          role="alert"
          className="fixed top-4 left-1/2 z-[95] flex w-[min(92vw,440px)] -translate-x-1/2 items-start gap-2.5 rounded-xl border border-red-500/40 bg-[#221c1e]/96 px-3.5 py-3 text-left text-[#fde8e8] shadow-[0_16px_40px_rgba(0,0,0,0.45)] backdrop-blur-md"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <div className="min-w-0 flex-1">
            <p className="text-[12px] font-semibold text-white">
              {oauthErrorBanner.title}
            </p>
            <p className="mt-0.5 break-words text-[11px] leading-snug text-red-200/90">
              {oauthErrorBanner.message}
            </p>
          </div>
          <button
            type="button"
            onClick={dismissOAuthErrorBanner}
            aria-label="Cerrar alerta"
            className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-red-200/70 transition-colors hover:bg-red-500/20 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default App;
