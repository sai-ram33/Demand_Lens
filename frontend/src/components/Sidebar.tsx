import React from 'react';
import { CategoryMeta, ProductCategory } from '../types';
import {
  LayoutDashboard,
  TrendingUp,
  MessageSquare,
  AlertCircle,
  Lightbulb,
  Bot,
  Database,
  Sparkles,
  FileText,
  LogOut,
  X,
} from 'lucide-react';

interface SidebarProps {
  categories: CategoryMeta[];
  activeTab: string;
  onSelectTab: (tab: string) => void;
  currentCategory: ProductCategory;
  onSelectCategory: (cat: ProductCategory) => void;
  onOpenReportModal: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  userEmail?: string | null;
  userName?: string | null;
  userPhotoURL?: string | null;
  onSignOut: () => void;
  backendConnected: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  categories,
  activeTab,
  onSelectTab,
  currentCategory,
  onSelectCategory,
  onOpenReportModal,
  isOpenMobile,
  onCloseMobile,
  userEmail,
  userName,
  userPhotoURL,
  onSignOut,
  backendConnected,
}) => {
  const menuItems = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'demand', label: 'Demand Forecast', icon: TrendingUp },
    { id: 'insights', label: 'Sentiment & Needs', icon: MessageSquare },
    { id: 'gaps', label: 'Product Improvements', icon: AlertCircle },
    { id: 'opportunities', label: 'Recommendations', icon: Lightbulb },
    { id: 'agentic', label: 'AI Assistant', icon: Bot },
    { id: 'data', label: 'Data Collection', icon: Database },
  ];

  return (
    <>
      {isOpenMobile && (
        <div
          onClick={onCloseMobile}
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden backdrop-blur-sm"
        />
      )}

      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-sm shadow-blue-500/30">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900 tracking-tight">DemandLens</h1>
              <p className="text-[10px] flex items-center gap-1.5 text-slate-500">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    backendConnected ? 'bg-emerald-500 demandlens-pulse-dot' : 'bg-rose-500'
                  }`}
                />
                {backendConnected ? 'FastAPI Connected' : 'Backend Offline'}
              </p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Picker */}
        <div className="p-4 border-b border-slate-200 bg-slate-50/60">
          <div className="flex items-center justify-between mb-2">
            <label
              htmlFor="category-select"
              className="text-[10px] uppercase font-bold tracking-wider text-slate-500"
            >
              Product Category
            </label>
            <span className="text-[10px] font-medium text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
              {categories.length} Categories
            </span>
          </div>
          <select
            id="category-select"
            value={currentCategory}
            onChange={(e) => onSelectCategory(e.target.value)}
            className="w-full px-2.5 py-2 rounded-xl text-xs font-semibold bg-white text-slate-900 border border-slate-200 hover:border-slate-300 focus:outline-none focus:border-blue-500 shadow-xs cursor-pointer"
          >
            {categories.map((item) => {
              const total = item.salesCount + item.reviewCount + item.productCount;
              return (
                <option key={item.key} value={item.key}>
                  {total > 0 ? `${item.label} (${total})` : item.label}
                </option>
              );
            })}
          </select>
        </div>

        {/* Navigation Menu */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-3 py-1">
            Menu
          </div>
          {menuItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-blue-600 text-white font-semibold shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-500'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bottom Report & User Account */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/50 space-y-3">
          <button
            onClick={onOpenReportModal}
            className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-2 transition-colors shadow-sm cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Generate Report</span>
          </button>

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200">
            <div className="flex items-center gap-2.5 min-w-0">
              {userPhotoURL ? (
                <img
                  src={userPhotoURL}
                  alt={userName || 'User avatar'}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-full border border-slate-200 object-cover shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-xs flex items-center justify-center shrink-0">
                  {(userName || userEmail || 'U').charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-900 truncate">
                  {userName || userEmail?.split('@')[0] || 'Account'}
                </p>
                {userEmail && <p className="text-[10px] text-slate-500 truncate">{userEmail}</p>}
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
