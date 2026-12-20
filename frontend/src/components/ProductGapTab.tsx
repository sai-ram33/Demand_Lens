import React from 'react';
import { CategoryMeta, ProductGap, UploadDataResponse } from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import { AlertTriangle, CheckCircle2, XCircle, Lightbulb } from 'lucide-react';

interface ProductGapTabProps {
  category: string;
  categoryLabel: string;
  categories: CategoryMeta[];
  productGaps: ProductGap[];
  onSelectTab: (tab: string) => void;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const ProductGapTab: React.FC<ProductGapTabProps> = ({
  category,
  categoryLabel,
  categories,
  productGaps,
  onSelectTab,
  onUploadSuccess,
}) => {
  if (productGaps.length === 0) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold text-slate-900">
              Product Improvements &amp; Unmet Needs
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            No review or catalog data uploaded for <strong>{categoryLabel}</strong> yet. Upload your
            reviews and/or product specs below to identify real product gaps.
          </p>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="auto"
          defaultCategory={category}
          heading="Upload Reviews & Catalog Specs to Detect Gaps"
          onUploadSuccess={onUploadSuccess}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <AlertTriangle className="w-5 h-5 text-amber-500" />
          <h2 className="text-lg font-bold text-slate-900">
            Product Improvements &amp; Unmet Needs
          </h2>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Computed strictly from uploaded customer reviews and catalog products in {categoryLabel}
        </p>
      </div>

      <div className="space-y-5">
        {productGaps.map((gap) => (
          <div
            key={gap.id}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                      gap.deficitSeverity === 'Critical'
                        ? 'bg-rose-50 text-rose-700 border border-rose-200'
                        : gap.deficitSeverity === 'High'
                        ? 'bg-amber-50 text-amber-700 border border-amber-200'
                        : 'bg-blue-50 text-blue-700 border border-blue-200'
                    }`}
                  >
                    {gap.deficitSeverity} Priority
                  </span>
                  <span className="text-xs text-slate-500">Feature Area: {gap.aspect}</span>
                  <span className="text-xs font-semibold text-slate-700">
                    • Gap Score: {gap.gapScore}/100
                  </span>
                </div>
                <h3 className="text-base font-bold text-slate-900">{gap.customerRequirement}</h3>
              </div>

              <button
                onClick={() => onSelectTab('opportunities')}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 shadow-sm transition-all shrink-0 self-start sm:self-auto cursor-pointer"
              >
                <Lightbulb className="w-3.5 h-3.5" />
                View Recommendations
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200 space-y-1">
                <div className="flex items-center justify-between text-[11px] text-purple-700 font-semibold">
                  <span>Customer Expectation</span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-purple-600" />
                </div>
                <div className="text-xs font-bold text-slate-900">{gap.customerRequirement}</div>
                <div className="text-[11px] text-slate-600 pt-1">
                  Demand:{' '}
                  <span className="text-purple-700 font-semibold">{gap.customerDemandLevel}</span>
                </div>
              </div>

              {gap.existingProductsComparison.length > 0 ? (
                gap.existingProductsComparison.map((prod, idx) => (
                  <div
                    key={`${prod.productName}-${idx}`}
                    className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span className="truncate font-medium">{prod.productName}</span>
                      <XCircle className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    </div>
                    <div className="text-xs font-semibold text-slate-900">{prod.currentSpec}</div>
                    <div className="text-[10px] text-rose-600 pt-1 font-medium">Review benchmark</div>
                  </div>
                ))
              ) : (
                <div className="md:col-span-3 p-3.5 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 flex items-center">
                  No product catalog CSV uploaded for {categoryLabel} yet — upload a Products CSV to compare specs side by side.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-slate-600">
                <span>
                  Catalog Availability:{' '}
                  <strong className="text-rose-600">{gap.existingAvailability}</strong>
                </span>
                <span>•</span>
                <span>
                  Negative in <strong className="text-amber-700">{gap.complaintFrequencyPct}%</strong> of reviews
                </span>
              </div>

              <div className="bg-amber-50/70 px-3.5 py-2 rounded-xl border border-amber-200 text-slate-800 text-xs flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Recommended Fix:</strong> {gap.potentialOpportunity}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
