import { useCallback, useRef, useState } from 'react';
import { BenchmarkTab } from './components/BenchmarkTab';
import { LabWorkspace } from './components/LabWorkspace';
import { TheoryTab } from './components/TheoryTab';
import { ActiveTab, TopBar } from './components/TopBar';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('lab');
  const [canDownload, setCanDownload] = useState<boolean>(false);
  const downloadHandlerRef = useRef<(() => void) | null>(null);

  const handleRegisterDownload = useCallback((fn: (() => void) | null) => {
    downloadHandlerRef.current = fn;
    setCanDownload(Boolean(fn));
  }, []);

  const handleDownloadAmf = () => {
    downloadHandlerRef.current?.();
  };

  return (
    <div id="top" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <TopBar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onDownloadAmf={handleDownloadAmf}
        canDownload={activeTab === 'lab' && canDownload}
      />

      <main className="flex-1">
        {activeTab === 'lab' && <LabWorkspace onRegisterDownload={handleRegisterDownload} />}
        {activeTab === 'results' && <BenchmarkTab />}
        {activeTab === 'theory' && <TheoryTab />}
      </main>

      <footer className="border-t border-slate-200 bg-white py-4 px-4 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Adaptasi web real-time dari repositori{' '}
            <a
              href="https://github.com/zenoxyn/adaptive-median-filter"
              target="_blank"
              rel="noreferrer"
              className="font-medium text-slate-700 underline underline-offset-2 hover:text-cyan-700"
            >
              zenoxyn/adaptive-median-filter
            </a>
          </span>
          <span>Standard Median Filter vs Adaptive Median Filter</span>
        </div>
      </footer>
    </div>
  );
}
