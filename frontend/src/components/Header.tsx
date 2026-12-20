import React from 'react';
import { Menu, FileText, LogOut, Upload } from 'lucide-react';

interface HeaderProps {
  categoryLabel: string;
  activeTab: string;
  onOpenReportModal: () => void;
  onOpenUpload: () => void;
  onOpenMobileMenu: () => void;
  onSignOut: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  categoryLabel,
  activeTab,
  onOpenReportModal,
  onOpenUpload,
  onOpenMobileMenu,
  onSignOut,
}) => {
  const getTabLabel = (tab: string) => {
    switch (tab) {
      case 'overview':
        return 'Dashboard Overview';
      case 'demand':
        return 'Product Demand Forecast';
      case 'insights':
        return 'Customer Sentiment & Needs';
      case 'gaps':
        return 'Product Improvements';
      case 'opportunities':
        return 'Business Recommendations';
      case 'agentic':
        return 'AI Insights Assistant';
      case 'data':
        return 'Data Collection';
      default:
        return 'Dashboard';
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-white/90 backdrop-blur-md border-b border-slate-200 px-4 sm:px-6 py-3 flex items-center justify-between gap-2">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          className="p-1.5 rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 lg:hidden"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h2 className="text-base font-bold text-slate-900 tracking-tight truncate">
            {getTabLabel(activeTab)}
          </h2>
          <p className="text-xs text-slate-500 hidden sm:block truncate">
            Category: <span className="text-blue-600 font-semibold">{categoryLabel}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenUpload}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Upload Data</span>
        </button>
        <button
          onClick={onOpenReportModal}
          className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 transition-colors shadow-sm cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Report</span>
        </button>
        <button
          type="button"
          onClick={onSignOut}
          className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 border border-slate-200 hover:border-rose-200 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
};
