import React from 'react';
import {
  CategoryMeta,
  EmergingNeedCluster,
  OpportunityScoreItem,
  ProductGap,
  UploadDataResponse,
} from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import {
  Lightbulb,
  FileText,
  Sparkles,
  Package,
  Wrench,
  Megaphone,
  CheckCircle2,
  BarChart3,
} from 'lucide-react';

interface OpportunityScoreTabProps {
  category: string;
  categoryLabel: string;
  categories: CategoryMeta[];
  opportunities: OpportunityScoreItem[];
  productGaps: ProductGap[];
  emergingNeeds: EmergingNeedCluster[];
  predictedGrowthPct: number | null;
  onOpenReportModal: () => void;
  onSelectTab: (tab: string) => void;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const OpportunityScoreTab: React.FC<OpportunityScoreTabProps> = ({
  category,
  categoryLabel,
  categories,
  opportunities,
  productGaps,
  emergingNeeds,
  predictedGrowthPct,
  onOpenReportModal,
  onSelectTab,
  onUploadSuccess,
}) => {
  if (opportunities.length === 0) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900">
              Business Recommendations &amp; Product Opportunities
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            No uploaded data for <strong>{categoryLabel}</strong> yet. Upload your dataset to score
            real product opportunities and generate inventory, product, and marketing actions.
          </p>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="auto"
          defaultCategory={category}
          heading="Upload Dataset for Opportunity Scoring"
          onUploadSuccess={onUploadSuccess}
        />
      </div>
    );
  }

  const primaryGap = productGaps[0];
  const primaryNeed = emergingNeeds[0];
  const growthStr =
    predictedGrowthPct !== null
      ? `${predictedGrowthPct >= 0 ? '+' : ''}${predictedGrowthPct.toFixed(1)}%`
      : 'N/A (no sales data)';

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900">
              Business Recommendations &amp; Product Opportunities
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Derived strictly from your uploaded sales, review, and catalog records for {categoryLabel}
          </p>
        </div>

        <button
          onClick={onOpenReportModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all shrink-0 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          Generate Report
        </button>
      </div>

      <div className="space-y-6">
        {opportunities.map((opp) => {
          const signalEntries = [
            { label: 'Demand Growth (20%)', value: opp.signals.demandGrowth, color: 'bg-emerald-500' },
            { label: 'Need Frequency (20%)', value: opp.signals.needFrequency, color: 'bg-blue-500' },
            { label: 'Need Growth Rate (25%)', value: opp.signals.needGrowthRate, color: 'bg-purple-500' },
            { label: 'Unmet Need Level (20%)', value: opp.signals.unmetNeedLevel, color: 'bg-amber-500' },
            { label: 'Evidence Strength (15%)', value: opp.signals.evidenceStrength, color: 'bg-indigo-500' },
          ];

          return (
            <div
              key={opp.id}
              className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-blue-700 border border-blue-200">
                    {opp.marketPotential}
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 mt-1.5">{opp.title}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{opp.targetProductConcept}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <div className="text-right">
                    <span className="text-[10px] text-slate-500 uppercase block">
                      Opportunity Score
                    </span>
                    <span className="text-3xl font-black text-amber-600">{opp.overallScore}</span>
                    <span className="text-xs text-slate-400"> / 100</span>
                  </div>
                  <button
                    onClick={() => onSelectTab('agentic')}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    Ask AI
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                    <Package className="w-4 h-4 text-emerald-600" />
                    <span>Inventory Planning</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    Projected change: <strong>{growthStr}</strong>. {opp.estimatedAddressableUnits}.
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
                    <Wrench className="w-4 h-4 text-amber-600" />
                    <span>Product Improvement</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {primaryGap
                      ? `Address top complaint: ${primaryGap.customerRequirement}`
                      : 'Upload customer review records to prioritize product fixes.'}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-blue-800">
                    <Megaphone className="w-4 h-4 text-blue-600" />
                    <span>Marketing Strategy</span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {primaryNeed
                      ? `Focus messaging around "${primaryNeed.name}".`
                      : 'Upload customer reviews to highlight winning themes.'}
                  </p>
                </div>
              </div>

              <div className="bg-slate-50/80 p-4 rounded-xl border border-slate-200 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <BarChart3 className="w-3.5 h-3.5 text-blue-600" />
                  <span>Dynamic Opportunity Signal Breakdown</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {signalEntries.map((sig) => (
                    <div key={sig.label} className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-1.5">
                      <div className="flex items-center justify-between text-[10px] text-slate-500 font-medium">
                        <span className="truncate">{sig.label}</span>
                        <span className="font-mono font-bold text-slate-800">
                          {Math.round(sig.value * 100)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`${sig.color} h-full rounded-full`}
                          style={{ width: `${Math.min(100, Math.round(sig.value * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {Object.keys(opp.recommendedSpecs).length > 0 && (
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2.5">
                  <span className="text-xs font-semibold text-slate-700 block">
                    Summary Metrics From Uploaded Data:
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {Object.entries(opp.recommendedSpecs).map(([specKey, specVal]) => (
                      <div key={specKey} className="text-xs p-2.5 rounded-lg bg-white border border-slate-200">
                        <span className="text-slate-500 block text-[10px] uppercase">{specKey}</span>
                        <span className="text-slate-900 font-medium">{specVal}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {opp.keyDrivers.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  <span className="text-xs font-semibold text-slate-700 block">Why This Matters:</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {opp.keyDrivers.map((driver, i) => (
                      <div key={i} className="text-xs text-slate-600 flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                        <span>{driver}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
