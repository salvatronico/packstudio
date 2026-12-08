import { TopBar } from './components/TopBar';
import { LeftPanel } from './components/LeftPanel';
import { RightInspector } from './components/RightInspector';
import { StudioScene } from './scene/StudioScene';

export function App() {
  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#1e1e1e] text-[#ececec]">
      {/* Top 48px Toolbar */}
      <TopBar />

      {/* Main Studio Workspace: Left 240px | Center 3D Canvas | Right 260px */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <LeftPanel />
        <main className="relative flex min-w-0 flex-1 overflow-hidden">
          <StudioScene />
        </main>
        <RightInspector />
      </div>
    </div>
  );
}

export default App;
