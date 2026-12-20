import React, { useState } from 'react';
import { api } from '../services/api';
import { CategoryMeta, DashboardOverviewResponse, UploadDataResponse } from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import {
  TrendingUp,
  MessageSquare,
  AlertCircle,
  Lightbulb,
  ArrowRight,
  Sparkles,
  ChevronRight,
  Send,
  RefreshCw,
  Package,
  Wrench,
  Megaphone,
  Upload,
} from 'lucide-react';

interface OverviewTabProps {
  overview: DashboardOverviewResponse;
  categories: CategoryMeta[];
  onSelectTab: (tab: string) => void;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  overview,
  categories,
  onSelectTab,
  onUploadSuccess,
}) => {
  const {
    hasData,
    hasSalesData,
    hasReviewData,
    category,
    categoryLabel,
    predictedDemandGrowthPct,
    firstPredictedUnits,
    sentiment,
    topOpportunity,
    emergingNeeds,
    productGaps,
    reviews,
    salesHistory,
  } = overview;

  const [quickQuery, setQuickQuery] = useState(
    `What should we improve and stock for ${categoryLabel}?`
  );
  const [isQuerying, setIsQuerying] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [showUploadInline, setShowUploadInline] = useState(false);

  React.useEffect(() => {
    setQuickQuery(`What should we improve and stock for ${categoryLabel}?`);
    setAiAnswer(null);
  }, [category, categoryLabel]);

  if (!hasData) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white border border-slate-200 rounded-xl px-5 py-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <span className="text-sm font-bold text-slate-900">
              Ready for Your Real Data ({categoryLabel})
            </span>
            <p className="text-xs text-slate-500 mt-0.5">
              All sample/mock numbers have been removed. Upload your original dataset below and
              DemandLens will calculate real forecasts, sentiment, gaps, and recommendations.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-lg shrink-0">
            Awaiting Data Upload
          </span>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="auto"
          defaultCategory="auto"
          onUploadSuccess={onUploadSuccess}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 text-xs">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Sales Columns
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <code>month / date</code>, <code>unitsSold / quantity</code>, optional{' '}
              <code>price</code>, <code>discount</code>, <code>category</code>.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-blue-600" />
              Review Columns
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <code>review / comment / text</code>, optional <code>rating</code>,{' '}
              <code>aspect</code>, <code>sentiment</code>, <code>productName</code>.
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="font-semibold text-slate-900 flex items-center gap-1.5">
              <Package className="w-4 h-4 text-purple-600" />
              Product Columns
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <code>name / productName</code>, <code>brand</code>, <code>price</code>, plus any
              custom specification columns.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const handleAsk = async (queryText?: string) => {
    const q = queryText || quickQuery;
    if (!q.trim()) return;
    setIsQuerying(true);
    setAiAnswer(null);

    try {
      const data = await api.queryRag({
        query: q,
        category: categoryLabel,
        categoryKey: category,
        opportunityContext: topOpportunity,
      });
      setAiAnswer(data.answer || 'Unable to generate response.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setAiAnswer(`Error: ${msg}`);
    } finally {
      setIsQuerying(false);
    }
  };

  // Dynamic Mini Chart strictly from uploaded salesHistory
  const chartPoints = salesHistory.slice(-10);
  const allVals = chartPoints
    .flatMap((d) => [d.historical, d.lstm])
    .filter((v): v is number => typeof v === 'number');
  const rawMin = allVals.length ? Math.min(...allVals) : 0;
  const rawMax = allVals.length ? Math.max(...allVals) : 100;
  const minVal = Math.max(0, Math.floor((rawMin * 0.88) / 10) * 10);
  const maxVal = Math.max(minVal + 10, Math.ceil((rawMax * 1.1) / 10) * 10);
  const rangeSpan = Math.max(1, maxVal - minVal);
  const midGrid = Math.round((minVal + maxVal) / 2);
  const lowerGrid = Math.round(minVal + (midGrid - minVal) / 2);

  const svgWidth = 500;
  const svgHeight = 150;
  const pad = { top: 15, right: 15, bottom: 25, left: 42 };
  const w = svgWidth - pad.left - pad.right;
  const h = svgHeight - pad.top - pad.bottom;

  const denom = Math.max(1, chartPoints.length - 1);
  const getX = (idx: number) => pad.left + (idx / denom) * w;
  const getY = (val: number) => pad.top + h - ((val - minVal) / rangeSpan) * h;

  const historicalPts = chartPoints
    .map((d, i) => ({ d, i }))
    .filter(({ d }) => typeof d.historical === 'number')
    .map(
      ({ d, i }, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(d.historical!).toFixed(1)}`
    )
    .join(' ');

  const forecastStartIdx = chartPoints.findIndex((d) => d.historical === undefined);
  const boundaryIdx = forecastStartIdx > 0 ? forecastStartIdx : Math.min(4, denom);
  const forecastPts = chartPoints
    .map((d, i) => {
      const val = d.historical ?? d.lstm;
      if (typeof val !== 'number') return '';
      return `${i === 0 ? 'M' : 'L'} ${getX(i).toFixed(1)} ${getY(val).toFixed(1)}`;
    })
    .filter(Boolean)
    .join(' ');

  const primaryNeed = emergingNeeds[0];
  const primaryGap = productGaps[0];
  const growthLabel =
    predictedDemandGrowthPct !== null
      ? `${predictedDemandGrowthPct >= 0 ? '+' : ''}${predictedDemandGrowthPct.toFixed(1)}%`
      : '—';

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Banner */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <span className="text-xs font-semibold text-slate-900">{categoryLabel} Overview</span>
          <p className="text-xs text-slate-500">
            Computed dynamically from your uploaded dataset ({overview.totalWorkspaceRecords} total record(s) loaded).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUploadInline((v) => !v)}
          className="text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 px-2.5 py-1 rounded-lg shrink-0 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3 h-3" />
          {showUploadInline ? 'Hide Upload Input' : 'Upload More Data'}
        </button>
      </div>

      {showUploadInline && (
        <DataUploadPanel
          categories={categories}
          defaultDatasetType="auto"
          defaultCategory="auto"
          heading="Add More Original Data"
          onUploadSuccess={async (res) => {
            await onUploadSuccess(res);
            setShowUploadInline(false);
          }}
        />
      )}

      {/* 1. 4 Core KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div
          onClick={() => onSelectTab('demand')}
          className="cursor-pointer bg-white border border-slate-200 hover:border-blue-300 p-4 rounded-xl shadow-sm transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Predicted Demand</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">{growthLabel}</span>
            {hasSalesData && predictedDemandGrowthPct !== null && (
              <span
                className={`text-xs font-semibold px-1.5 py-0.5 rounded border ${
                  predictedDemandGrowthPct >= 0
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : 'text-amber-700 bg-amber-50 border-amber-200'
                }`}
              >
                {predictedDemandGrowthPct >= 0 ? 'Growing' : 'Softening'}
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {hasSalesData && firstPredictedUnits !== null
              ? `Est. ${firstPredictedUnits.toLocaleString()} units/mo`
              : 'Upload sales data'}
          </p>
        </div>

        <div
          onClick={() => onSelectTab('insights')}
          className="cursor-pointer bg-white border border-slate-200 hover:border-blue-300 p-4 rounded-xl shadow-sm transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Customer Sentiment</span>
            <MessageSquare className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {hasReviewData ? `${sentiment.negativePct}%` : '—'}
            </span>
            {hasReviewData && (
              <span className="text-xs text-rose-700 font-semibold bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded">
                Complaints
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {hasReviewData
              ? `${sentiment.positiveCount} positive • ${sentiment.analyzedCorpusCount} analyzed`
              : 'Upload review data'}
          </p>
        </div>

        <div
          onClick={() => onSelectTab('gaps')}
          className="cursor-pointer bg-white border border-slate-200 hover:border-blue-300 p-4 rounded-xl shadow-sm transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Top Customer Need</span>
            <AlertCircle className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {primaryGap ? `${primaryGap.complaintFrequencyPct}%` : '—'}
            </span>
            {primaryGap && (
              <span className="text-xs text-amber-700 font-semibold bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                Priority Fix
              </span>
            )}
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {primaryGap?.aspect || primaryNeed?.name || 'Upload reviews'}
          </p>
        </div>

        <div
          onClick={() => onSelectTab('opportunities')}
          className="cursor-pointer bg-white border border-slate-200 hover:border-blue-300 p-4 rounded-xl shadow-sm transition-all"
        >
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Opportunity Score</span>
            <Lightbulb className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-600">
              {topOpportunity ? topOpportunity.overallScore : '—'}
            </span>
            {topOpportunity && <span className="text-xs text-slate-500">/ 100</span>}
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {topOpportunity ? topOpportunity.title.split(':')[0] : 'Upload data'}
          </p>
        </div>
      </div>

      {/* 2. Main 2-Column Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 space-y-5">
          {/* Demand Chart Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Product Demand Forecast</h3>
                <p className="text-xs text-slate-500">
                  Past sales vs predicted future demand ({categoryLabel})
                </p>
              </div>
              <button
                onClick={() => onSelectTab('demand')}
                className="text-xs font-medium text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>View Details</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {hasSalesData && chartPoints.length > 0 ? (
              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto select-none">
                  {[lowerGrid, midGrid].map((gridVal) => (
                    <g key={gridVal}>
                      <line
                        x1={pad.left}
                        y1={getY(gridVal)}
                        x2={svgWidth - pad.right}
                        y2={getY(gridVal)}
                        stroke="rgba(148, 163, 184, 0.35)"
                        strokeDasharray="4 4"
                      />
                      <text
                        x={pad.left - 6}
                        y={getY(gridVal) + 3}
                        fill="#64748b"
                        fontSize="9"
                        textAnchor="end"
                        fontFamily="monospace"
                      >
                        {gridVal}
                      </text>
                    </g>
                  ))}

                  {forecastPts && (
                    <path
                      d={forecastPts}
                      fill="none"
                      stroke="#059669"
                      strokeWidth="2.5"
                      strokeDasharray="4 4"
                    />
                  )}
                  {historicalPts && (
                    <path d={historicalPts} fill="none" stroke="#0284c7" strokeWidth="2.5" />
                  )}

                  {forecastStartIdx > 0 && (
                    <>
                      <line
                        x1={getX(boundaryIdx)}
                        y1={pad.top}
                        x2={getX(boundaryIdx)}
                        y2={svgHeight - pad.bottom}
                        stroke="#d97706"
                        strokeWidth="1.5"
                        strokeDasharray="2 2"
                      />
                      <text
                        x={getX(boundaryIdx) + 5}
                        y={pad.top + 10}
                        fill="#d97706"
                        fontSize="8"
                        fontWeight="bold"
                      >
                        Forecast
                      </text>
                    </>
                  )}

                  {chartPoints.map((d, i) => {
                    if (i === 0 || i === boundaryIdx || i === chartPoints.length - 1) {
                      return (
                        <text
                          key={`${d.month}-${i}`}
                          x={getX(i)}
                          y={svgHeight - pad.bottom + 14}
                          fill="#64748b"
                          fontSize="9"
                          textAnchor="middle"
                          fontFamily="monospace"
                        >
                          {d.month.replace(' (Pred)', '')}
                        </text>
                      );
                    }
                    return null;
                  })}
                </svg>

                <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-[11px] text-slate-600">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1.5 text-sky-700 font-medium">
                      <span className="w-2.5 h-0.5 bg-sky-600" /> Past Sales
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-700 font-medium">
                      <span className="w-2.5 h-0.5 bg-emerald-600" /> Predicted Sales
                    </span>
                  </div>
                  <span className="text-emerald-700 font-semibold">{growthLabel} expected change</span>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-dashed border-slate-200 rounded-lg p-6 text-center text-xs text-slate-500">
                No sales records uploaded for {categoryLabel} yet. Upload a Sales CSV to see the demand forecast chart.
              </div>
            )}
          </div>

          {/* Combined Business Recommendations Card */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Combined Business Recommendations
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Actionable decisions derived strictly from your uploaded data
                </p>
              </div>
              <button
                onClick={() => onSelectTab('opportunities')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Action Plan</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                  <Package className="w-3.5 h-3.5" />
                  <span>Inventory Planning</span>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {hasSalesData && predictedDemandGrowthPct !== null
                    ? `Plan stock for ${growthLabel} change (${topOpportunity?.estimatedAddressableUnits || ''}).`
                    : 'Upload sales data to compute inventory recommendations.'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-amber-50/60 border border-amber-200 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-amber-800">
                  <Wrench className="w-3.5 h-3.5" />
                  <span>Product Improvement</span>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {primaryGap
                    ? `Prioritize: ${primaryGap.customerRequirement}`
                    : 'Upload review data to identify top complaints.'}
                </p>
              </div>

              <div className="p-3 rounded-lg bg-blue-50/60 border border-blue-200 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-blue-800">
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Marketing Strategy</span>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed">
                  {primaryNeed
                    ? `Address theme "${primaryNeed.name}" in campaigns.`
                    : 'Upload review data to surface customer themes.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-5">
          {/* Customer Needs */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">What Customers Want</h3>
              <button
                onClick={() => onSelectTab('insights')}
                className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
              >
                View reviews
              </button>
            </div>

            {reviews.length > 0 ? (
              <div className="space-y-2">
                {reviews.slice(0, 3).map((rev) => (
                  <div
                    key={rev.id}
                    onClick={() => onSelectTab('insights')}
                    className="cursor-pointer p-2.5 rounded-lg bg-slate-50 border border-slate-200 hover:border-blue-300 transition-colors text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 truncate pr-2">{rev.aspect}</span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded capitalize ${
                          rev.sentiment === 'negative'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : rev.sentiment === 'positive'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {rev.sentiment}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-700 font-medium truncate">
                      Need: {rev.customerRequirement}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-3">
                No customer reviews uploaded for {categoryLabel} yet.
              </p>
            )}
          </div>

          {/* Areas Needing Improvement */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Areas Needing Improvement</h3>
              <button
                onClick={() => onSelectTab('gaps')}
                className="text-xs font-medium text-amber-600 hover:underline cursor-pointer"
              >
                Compare specs
              </button>
            </div>

            {productGaps.length > 0 ? (
              <div className="space-y-2">
                {productGaps.slice(0, 2).map((gap) => (
                  <div
                    key={gap.id}
                    className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900 truncate pr-2">
                        {gap.customerRequirement}
                      </span>
                      <span className="text-[10px] font-bold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded shrink-0">
                        {gap.complaintFrequencyPct}% issues
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {gap.existingProductsComparison[0]
                        ? `Current product: ${gap.existingProductsComparison[0].currentSpec}`
                        : `Aspect: ${gap.aspect}`}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-500 py-3">
                Upload reviews and/or catalog specs to compare gaps.
              </p>
            )}
          </div>

          {/* Quick AI Ask */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              Ask Business Insights AI
            </h3>

            <div className="flex gap-1.5">
              <input
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleAsk()}
                placeholder="Ask about your uploaded data..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
              />
              <button
                onClick={() => handleAsk()}
                disabled={isQuerying}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1 transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isQuerying ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Send className="w-3.5 h-3.5" />
                )}
                <span>Ask</span>
              </button>
            </div>

            {aiAnswer && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 leading-relaxed max-h-44 overflow-y-auto whitespace-pre-line">
                {aiAnswer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
