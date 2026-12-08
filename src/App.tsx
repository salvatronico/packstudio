import { useEffect } from 'react';
import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightInspector } from './components/RightInspector';
import { HomeOverlay } from './components/HomeOverlay';
import { OnboardingTour } from './components/OnboardingTour';
import { AuthModal } from './components/AuthModal';
import { StudioScene } from './scene/StudioScene';
import { usePackagingStore } from './store/usePackagingStore';
import { useAuthStore } from './store/useAuthStore';

export function App() {
  const appScreen = usePackagingStore((s) => s.appScreen);
  const initAuth = useAuthStore((s) => s.initAuth);
  const isStudio = appScreen === 'studio';

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#f8f9fa] text-[#ececec]">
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

      {/* Interactive First-Time Studio Onboarding Tour */}
      <OnboardingTour />

      {/* Minimalist Google OAuth Login Modal */}
      <AuthModal />
    </div>
  );
}

export default App;
