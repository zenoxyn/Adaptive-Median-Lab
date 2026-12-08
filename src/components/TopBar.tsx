import { Download } from 'lucide-react';

export type ActiveTab = 'lab' | 'results' | 'theory';

interface TopBarProps {
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onDownloadAmf: () => void;
  canDownload: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'lab', label: 'Lab Real-Time' },
  { id: 'results', label: 'Hasil Eksperimen' },
  { id: 'theory', label: 'Teori & Algoritma' },
];

export function TopBar({ activeTab, onTabChange, onDownloadAmf, canDownload }: TopBarProps) {
  return (
    <header className="z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm md:sticky md:top-0">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-4 py-2.5 sm:px-6 md:flex-nowrap md:py-3">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onTabChange('lab');
          }}
          className="font-display text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-600"
        >
          Adaptive Median Lab
        </a>

        <div className="flex items-center shrink-0 md:order-3">
          <button
            type="button"
            onClick={onDownloadAmf}
            disabled={!canDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 sm:px-4 sm:py-2 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-600"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unduh Hasil AMF</span>
          </button>
        </div>

        <nav
          aria-label="Navigasi utama"
          className="flex w-full items-center justify-between gap-4 border-t border-slate-100 pt-2 md:order-2 md:w-auto md:justify-center md:gap-6 md:border-t-0 md:pt-0"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-1 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cyan-600 ${
                  isActive
                    ? 'text-cyan-700'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[9px] md:-bottom-[13px] h-0.5 bg-cyan-600"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
