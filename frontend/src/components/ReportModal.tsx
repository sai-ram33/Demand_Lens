import React, { useState } from 'react';
import { api } from '../services/api';
import {
  EmergingNeedCluster,
  ForecastModelMetric,
  GeneratedReport,
  OpportunityScoreItem,
  ProductGap,
} from '../types';
import {
  FileText,
  Download,
  Printer,
  X,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Lightbulb,
  TrendingUp,
  RefreshCw,
} from 'lucide-react';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  hasData: boolean;
  categoryKey: string;
  category: string;
  opportunity: OpportunityScoreItem | null;
  metrics: ForecastModelMetric[];
  emergingNeeds: EmergingNeedCluster[];
  productGaps: ProductGap[];
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  hasData,
  categoryKey,
  category,
  opportunity,
  metrics,
  emergingNeeds,
  productGaps,
}) => {
  const [report, setReport] = useState<GeneratedReport | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchReport = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const data = await api.generateReport({
        category,
        categoryKey,
        opportunity,
        modelMetrics: metrics,
        emergingNeeds,
        productGaps,
      });

      setReport({
        ...data,
        unmetGaps: Array.isArray(data.unmetGaps) ? data.unmetGaps : [],
        groundedEvidence: Array.isArray(data.groundedEvidence) ? data.groundedEvidence : [],
        strategicActionPlan: Array.isArray(data.strategicActionPlan)
          ? data.strategicActionPlan
          : [],
      });
    } catch (err: unknown) {
      setReport(null);
      setErrorMessage(err instanceof Error ? err.message : 'Failed to load report.');
    } finally {
      setIsGenerating(false);
    }
  };

  React.useEffect(() => {
    setReport(null);
    setErrorMessage(null);
  }, [category, opportunity?.overallScore, hasData]);

  React.useEffect(() => {
    if (isOpen && !report && !isGenerating && !errorMessage) {
      fetchReport();
    }
  }, [isOpen, report, isGenerating, errorMessage]);

  if (!isOpen) return null;

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const content = `# ${report.title}
*Generated: ${new Date().toLocaleDateString()} | Category: ${category}*

## Executive Summary
${report.executiveSummary}

## 1. Demand Forecast Findings
${report.demandForecastFindings}

## 2. Customer Sentiment & Need Discovery
${report.customerNeedBreakdown}

## 3. Priority Product Improvements
${(report.unmetGaps || []).map((g) => `- ${g}`).join('\n')}

## 4. Product Opportunity Summary
${report.opportunityEvaluation}

## 5. Supporting Customer Reviews
${(report.groundedEvidence || []).map((e) => `> "${e.quote}"\n> — ${e.source}\n`).join('\n')}

## 6. Business Action Plan
${(report.strategicActionPlan || []).map((s, i) => `${i + 1}. ${s}`).join('\n')}
`;

    const blob = new Blob([content], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Business_Insights_Report_${category.replace(/[^a-z0-9]+/gi, '_')}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white border border-slate-200 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <FileText className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Demand &amp; Customer Insights Report
              </h3>
              <p className="text-[11px] text-slate-500">
                Generated strictly from your uploaded dataset
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleDownloadMarkdown}
              disabled={!report || !hasData}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Download .MD</span>
            </button>
            <button
              onClick={() => window.print()}
              disabled={!report || !hasData}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 transition-all text-xs flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Print / PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-6 text-xs text-slate-700 leading-relaxed bg-white">
          {isGenerating ? (
            <div className="py-20 text-center space-y-3">
              <RefreshCw className="w-8 h-8 text-emerald-600 animate-spin mx-auto" />
              <div className="text-sm font-bold text-slate-900">Preparing Report...</div>
            </div>
          ) : errorMessage ? (
            <div className="py-16 text-center space-y-3">
              <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" />
              <p className="text-xs text-slate-500">{errorMessage}</p>
            </div>
          ) : report ? (
            <div className="space-y-6">
              <div className="border-b border-slate-200 pb-4 space-y-1.5">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  {report.title}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span>Category: <strong className="text-slate-900">{category}</strong></span>
                  <span>•</span>
                  <span>Generated: <strong className="text-slate-900">{new Date().toLocaleDateString()}</strong></span>
                </div>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Executive Summary
                </h4>
                <p className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-slate-800">
                  {report.executiveSummary}
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-sky-600" /> 1. Product Demand Forecast
                </h4>
                <p className="bg-slate-50 p-4 rounded-xl border border-slate-200">{report.demandForecastFindings}</p>
              </div>

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Lightbulb className="w-4 h-4 text-amber-500" /> 2. Customer Sentiment &amp; Need Discovery
                </h4>
                <p className="bg-slate-50 p-4 rounded-xl border border-slate-200">{report.customerNeedBreakdown}</p>
              </div>

              {report.unmetGaps.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-amber-600" /> 3. Priority Product Improvements
                  </h4>
                  <div className="space-y-1.5">
                    {report.unmetGaps.map((gap, idx) => (
                      <div key={idx} className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex gap-2">
                        <span className="text-amber-700 font-bold">{idx + 1}.</span>
                        <span>{gap}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-purple-600" /> 4. Opportunity Summary
                </h4>
                <p className="bg-slate-50 p-4 rounded-xl border border-slate-200">{report.opportunityEvaluation}</p>
              </div>

              {report.groundedEvidence.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" /> 5. Supporting Quotes from Your Data
                  </h4>
                  <div className="space-y-2">
                    {report.groundedEvidence.map((ev, idx) => (
                      <div key={idx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                        <p className="italic text-slate-800">&quot;{ev.quote}&quot;</p>
                        <div className="text-[11px] text-slate-500 flex items-center justify-between pt-1 border-t border-slate-200">
                          <span>Source: <strong className="text-blue-700">{ev.source}</strong></span>
                          {ev.verified && (
                            <span className="text-emerald-700 inline-flex items-center gap-1 font-semibold">
                              <CheckCircle2 className="w-3 h-3" /> Verified
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-blue-600" /> 6. Action Plan
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {report.strategicActionPlan.map((action, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex gap-2">
                      <span className="w-5 h-5 rounded-full bg-blue-100 text-blue-700 font-bold flex items-center justify-center shrink-0 text-[10px]">
                        {idx + 1}
                      </span>
                      <span>{action}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
          <button
            onClick={fetchReport}
            disabled={isGenerating}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isGenerating ? 'animate-spin' : ''}`} />
            Regenerate
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-800 cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
