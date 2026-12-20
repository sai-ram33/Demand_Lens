import React, { useEffect, useState } from 'react';
import { api } from '../services/api';
import {
  CategoryMeta,
  DemandAnalysisResponse,
  ForecastTimePoint,
  UploadDataResponse,
} from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import { TrendingUp, Award, Sliders, Info, CheckCircle, RefreshCw } from 'lucide-react';

interface DemandAnalysisTabProps {
  category: string;
  categories: CategoryMeta[];
  initialDemand: DemandAnalysisResponse;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const DemandAnalysisTab: React.FC<DemandAnalysisTabProps> = ({
  category,
  categories,
  initialDemand,
  onUploadSuccess,
}) => {
  const [demandData, setDemandData] = useState<DemandAnalysisResponse>(initialDemand);
  const [selectedModels, setSelectedModels] = useState<Record<string, boolean>>({
    historical: true,
    movingAverage: false,
    linearRegression: false,
    xgboost: true,
    lstm: true,
  });

  const [priceModifierPct, setPriceModifierPct] = useState<number>(0);
  const [discountModifierPct, setDiscountModifierPct] = useState<number>(0);
  const [isSimulating, setIsSimulating] = useState<boolean>(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    setDemandData(initialDemand);
    setPriceModifierPct(0);
    setDiscountModifierPct(0);
    setHoveredIndex(null);
  }, [category, initialDemand]);

  useEffect(() => {
    if (!initialDemand.hasData) return;
    if (priceModifierPct === 0 && discountModifierPct === 0) {
      setDemandData(initialDemand);
      return;
    }

    let cancelled = false;
    setIsSimulating(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.getDemandAnalysis(category, priceModifierPct, discountModifierPct);
        if (!cancelled) {
          setDemandData(res);
        }
      } catch (err) {
        console.error('Demand simulation error:', err);
      } finally {
        if (!cancelled) {
          setIsSimulating(false);
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [category, priceModifierPct, discountModifierPct, initialDemand]);

  if (!demandData.hasData) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Product Demand Forecasting</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            No sales records uploaded for <strong>{demandData.categoryLabel}</strong> yet. Upload your
            original sales CSV/Excel file below to train real demand forecasting models.
          </p>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="sales"
          defaultCategory={category}
          heading="Upload Sales History for Demand Forecasting"
          onUploadSuccess={onUploadSuccess}
        />
      </div>
    );
  }

  const toggleModel = (key: string) => {
    setSelectedModels((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const adjustedData = demandData.salesHistory;
  const metrics = demandData.metrics;

  const svgWidth = 800;
  const svgHeight = 310;
  const padding = { top: 20, right: 30, bottom: 40, left: 55 };
  const chartWidth = svgWidth - padding.left - padding.right;
  const chartHeight = svgHeight - padding.top - padding.bottom;

  const allSeriesVals = adjustedData
    .flatMap((d) => [d.historical, d.movingAverage, d.linearRegression, d.xgboost, d.lstm])
    .filter((v): v is number => typeof v === 'number');
  const minVal = allSeriesVals.length
    ? Math.max(0, Math.floor((Math.min(...allSeriesVals) * 0.9) / 10) * 10)
    : 0;
  const maxVal = allSeriesVals.length
    ? Math.max(minVal + 10, Math.ceil((Math.max(...allSeriesVals) * 1.08) / 10) * 10)
    : 100;
  const yStep = Math.max(1, Math.round((maxVal - minVal) / 4));
  const gridLines = [1, 2, 3].map((step) => minVal + step * yStep);

  const denom = Math.max(1, adjustedData.length - 1);
  const getX = (idx: number) => padding.left + (idx / denom) * chartWidth;
  const getY = (val: number) =>
    padding.top + chartHeight - ((val - minVal) / Math.max(1, maxVal - minVal)) * chartHeight;

  const generatePath = (key: keyof ForecastTimePoint) => {
    const validPoints: { x: number; y: number }[] = [];
    adjustedData.forEach((d, i) => {
      const val = d[key];
      if (typeof val === 'number') {
        validPoints.push({ x: getX(i), y: getY(val) });
      }
    });

    if (validPoints.length === 0) return '';
    return validPoints.reduce(
      (acc, pt, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`,
      ''
    );
  };

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600" />
            <h2 className="text-lg font-bold text-slate-900">Product Demand Forecasting</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Trained live on {demandData.historicalMonthCount} uploaded historical month(s) for{' '}
            {demandData.categoryLabel}
          </p>
        </div>

        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl text-xs text-emerald-700 font-medium shrink-0">
          <Award className="w-4 h-4 text-emerald-600" />
          <span>
            Best Fit: <strong>{demandData.bestModelAccuracyPct}%</strong> ({demandData.bestModelName})
          </span>
        </div>
      </div>

      {demandData.note && (
        <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs flex items-center gap-2">
          <Info className="w-4 h-4 shrink-0" />
          <span>{demandData.note}</span>
        </div>
      )}

      {/* Main Interactive Forecast Chart Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-slate-600">Show Lines:</span>
            <div className="flex flex-wrap gap-1.5">
              <button
                onClick={() => toggleModel('historical')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  selectedModels.historical
                    ? 'bg-slate-900 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                ● Actual Sales
              </button>
              <button
                onClick={() => toggleModel('lstm')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  selectedModels.lstm
                    ? 'bg-emerald-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                ● Holt Trend
              </button>
              <button
                onClick={() => toggleModel('xgboost')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  selectedModels.xgboost
                    ? 'bg-blue-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                ● Gradient Boosting
              </button>
              <button
                onClick={() => toggleModel('linearRegression')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  selectedModels.linearRegression
                    ? 'bg-purple-600 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                ● Linear Trend
              </button>
              <button
                onClick={() => toggleModel('movingAverage')}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  selectedModels.movingAverage
                    ? 'bg-amber-500 text-white font-semibold'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                ● Moving Average
              </button>
            </div>
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-2">
            {isSimulating && <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />}
            <span>
              Projected Change:{' '}
              <strong className="text-emerald-700">
                {demandData.predictedGrowthPct !== null
                  ? `${demandData.predictedGrowthPct >= 0 ? '+' : ''}${demandData.predictedGrowthPct.toFixed(1)}%`
                  : '—'}
              </strong>
            </span>
          </div>
        </div>

        <div className="relative overflow-x-auto bg-slate-50/70 p-3 rounded-xl border border-slate-200">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto min-w-[650px] select-none">
            {gridLines.map((gridVal) => {
              const y = getY(gridVal);
              return (
                <g key={gridVal}>
                  <line
                    x1={padding.left}
                    y1={y}
                    x2={svgWidth - padding.right}
                    y2={y}
                    stroke="rgba(148, 163, 184, 0.35)"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padding.left - 8}
                    y={y + 4}
                    fill="#64748b"
                    fontSize="10"
                    textAnchor="end"
                    fontFamily="monospace"
                  >
                    {gridVal}
                  </text>
                </g>
              );
            })}

            {(() => {
              const boundaryIndex = adjustedData.findIndex((d) => d.historical === undefined);
              if (boundaryIndex > 0) {
                const boundaryX = getX(boundaryIndex);
                return (
                  <g>
                    <line
                      x1={boundaryX}
                      y1={padding.top}
                      x2={boundaryX}
                      y2={svgHeight - padding.bottom}
                      stroke="#0284c7"
                      strokeWidth="1.5"
                      strokeDasharray="6 4"
                    />
                    <text x={boundaryX + 8} y={padding.top + 16} fill="#0284c7" fontSize="10" fontWeight="bold">
                      Predicted Future Demand →
                    </text>
                  </g>
                );
              }
              return null;
            })()}

            {selectedModels.movingAverage && (
              <path d={generatePath('movingAverage')} fill="none" stroke="#d97706" strokeWidth="2" strokeDasharray="3 3" />
            )}

            {selectedModels.linearRegression && (
              <path d={generatePath('linearRegression')} fill="none" stroke="#9333ea" strokeWidth="2" />
            )}

            {selectedModels.xgboost && (
              <path d={generatePath('xgboost')} fill="none" stroke="#2563eb" strokeWidth="2.5" />
            )}

            {selectedModels.lstm && (
              <>
                <path d={generatePath('lstm')} fill="none" stroke="#059669" strokeWidth="3" />
                {adjustedData.map((d, i) => {
                  if (d.historical === undefined && typeof d.lstm === 'number') {
                    return (
                      <circle
                        key={`lstm-${i}`}
                        cx={getX(i)}
                        cy={getY(d.lstm)}
                        r="3.5"
                        fill="#059669"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIndex(i)}
                      />
                    );
                  }
                  return null;
                })}
              </>
            )}

            {selectedModels.historical && (
              <>
                <path d={generatePath('historical')} fill="none" stroke="#0f172a" strokeWidth="2.5" />
                {adjustedData.map((d, i) => {
                  if (typeof d.historical === 'number') {
                    return (
                      <circle
                        key={`hist-${i}`}
                        cx={getX(i)}
                        cy={getY(d.historical)}
                        r="3.5"
                        fill="#0f172a"
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredIndex(i)}
                      />
                    );
                  }
                  return null;
                })}
              </>
            )}

            {adjustedData.map((d, i) => {
              const step = Math.max(1, Math.floor(adjustedData.length / 8));
              if (i % step === 0 || i === adjustedData.length - 1) {
                return (
                  <text
                    key={`${d.month}-${i}`}
                    x={getX(i)}
                    y={svgHeight - padding.bottom + 18}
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
        </div>

        {hoveredIndex !== null && adjustedData[hoveredIndex] && (
          <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between text-xs gap-3">
            <span className="font-semibold text-slate-900">
              Month: {adjustedData[hoveredIndex].month}
            </span>
            {adjustedData[hoveredIndex].historical !== undefined && (
              <span className="text-slate-700">
                Actual Sales: <strong>{adjustedData[hoveredIndex].historical} units</strong>
              </span>
            )}
            {adjustedData[hoveredIndex].lstm !== undefined && (
              <span className="text-emerald-700">
                Holt Trend: <strong>{adjustedData[hoveredIndex].lstm} units</strong>
              </span>
            )}
            {adjustedData[hoveredIndex].xgboost !== undefined && (
              <span className="text-blue-700">
                GradBoost: <strong>{adjustedData[hoveredIndex].xgboost} units</strong>
              </span>
            )}
            <button onClick={() => setHoveredIndex(null)} className="text-[11px] text-slate-500 hover:text-slate-900 cursor-pointer">
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Price & Promotion Impact Simulator */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Price &amp; Promotion Impact Simulator
            </h3>
          </div>
          {(priceModifierPct !== 0 || discountModifierPct !== 0) && (
            <button
              type="button"
              onClick={() => {
                setPriceModifierPct(0);
                setDiscountModifierPct(0);
              }}
              className="text-xs font-medium text-blue-600 hover:underline cursor-pointer"
            >
              Reset Sliders
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">Price Change</span>
              <span className="font-mono text-blue-600 font-bold">
                {priceModifierPct > 0 ? `+${priceModifierPct}%` : `${priceModifierPct}%`}
              </span>
            </div>
            <input
              type="range"
              min="-20"
              max="20"
              step="5"
              value={priceModifierPct}
              onChange={(e) => setPriceModifierPct(Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-slate-700 font-medium">Seasonal Promotion / Discount</span>
              <span className="font-mono text-emerald-600 font-bold">+{discountModifierPct}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              step="5"
              value={discountModifierPct}
              onChange={(e) => setDiscountModifierPct(Number(e.target.value))}
              className="w-full accent-emerald-600 cursor-pointer"
            />
          </div>
        </div>

        <div className="text-[11px] text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-600 shrink-0" />
          <span>
            Estimated demand multiplier:{' '}
            <strong className="text-slate-900">{demandData.elasticityMultiplier.toFixed(2)}x</strong>{' '}
            (recalculated live via FastAPI).
          </span>
        </div>
      </div>

      {/* Model Comparison Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-amber-500" />
            Forecasting Model Accuracy Comparison (Real Metrics)
          </h3>
          <p className="text-xs text-slate-500">
            Error and R² scores measured strictly on your uploaded {demandData.categoryLabel} records
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <th className="pb-3 font-semibold">Model Name</th>
                <th className="pb-3 font-semibold">Category</th>
                <th className="pb-3 font-semibold text-right">Avg Error (MAE)</th>
                <th className="pb-3 font-semibold text-right">Error % (MAPE)</th>
                <th className="pb-3 font-semibold text-right">Accuracy (R²)</th>
                <th className="pb-3 font-semibold text-center">Selection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {metrics.map((m) => (
                <tr
                  key={m.modelName}
                  className={`hover:bg-slate-50 transition-colors ${
                    m.isBest ? 'bg-emerald-50/70 text-slate-900' : 'text-slate-700'
                  }`}
                >
                  <td className="py-3 font-medium flex items-center gap-2">
                    {m.isBest && <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                    <span>{m.modelName}</span>
                  </td>
                  <td className="py-3 text-slate-500">{m.type}</td>
                  <td className="py-3 text-right font-mono">{m.mae.toFixed(1)}</td>
                  <td className="py-3 text-right font-mono text-blue-700 font-semibold">
                    {m.mape.toFixed(2)}%
                  </td>
                  <td className="py-3 text-right font-mono text-emerald-700 font-bold">
                    {(m.r2 * 100).toFixed(1)}%
                  </td>
                  <td className="py-3 text-center">
                    {m.isBest ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-emerald-100 text-emerald-800 border border-emerald-300 font-semibold">
                        Best Fit
                      </span>
                    ) : (
                      <span className="text-slate-400 text-[10px]">Benchmark</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
