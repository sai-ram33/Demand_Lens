import React, { useState } from 'react';
import { CategoryMeta, CustomerInsightsResponse, UploadDataResponse } from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import {
  MessageSquareText,
  Search,
  Filter,
  CheckCircle2,
  Tag,
  Star,
  TrendingUp,
} from 'lucide-react';

interface CustomerInsightsTabProps {
  insights: CustomerInsightsResponse;
  categories: CategoryMeta[];
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const CustomerInsightsTab: React.FC<CustomerInsightsTabProps> = ({
  insights,
  categories,
  onUploadSuccess,
}) => {
  const {
    hasData,
    category,
    categoryLabel,
    sentiment,
    aspectDistribution,
    topNegativeAspect,
    emergingNeeds,
    reviews,
  } = insights;

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSentiment, setSelectedSentiment] = useState<string>('all');
  const [selectedNeedType, setSelectedNeedType] = useState<string>('all');

  if (!hasData) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">
              Customer Sentiment &amp; Need Discovery
            </h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            No customer reviews uploaded for <strong>{categoryLabel}</strong> yet. Upload your
            original reviews CSV/Excel file below to classify sentiment and surface real customer needs.
          </p>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="reviews"
          defaultCategory={category}
          heading="Upload Customer Reviews Dataset"
          onUploadSuccess={onUploadSuccess}
        />
      </div>
    );
  }

  const primaryNeed = emergingNeeds[0];
  const yearEntries = primaryNeed ? Object.entries(primaryNeed.yearCounts || {}) : [];

  const filteredReviews = reviews.filter((r) => {
    const q = searchTerm.toLowerCase();
    const matchesSearch =
      r.review.toLowerCase().includes(q) ||
      r.customerRequirement.toLowerCase().includes(q) ||
      r.productName.toLowerCase().includes(q) ||
      r.aspect.toLowerCase().includes(q);
    const matchesSentiment = selectedSentiment === 'all' || r.sentiment === selectedSentiment;
    const matchesNeedType = selectedNeedType === 'all' || r.needType === selectedNeedType;
    return matchesSearch && matchesSentiment && matchesNeedType;
  });

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-bold text-slate-900">
            Customer Sentiment &amp; Need Discovery
          </h2>
        </div>
        <p className="text-xs text-slate-500 mt-1">
          Computed live across {sentiment.totalCount} uploaded review(s) in {categoryLabel}
        </p>
      </div>

      {/* Overall Sentiment + Emerging Theme */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Feature Sentiment Breakdown</h3>
              <p className="text-xs text-slate-500">
                {topNegativeAspect
                  ? `"${topNegativeAspect.aspect}" shows the highest negative share (${topNegativeAspect.negative}%).`
                  : 'Sentiment across extracted aspects.'}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium">
              <span className="flex items-center gap-1 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Positive ({sentiment.positivePct}%)
              </span>
              <span className="flex items-center gap-1 text-slate-600">
                <span className="w-2 h-2 rounded-full bg-slate-400" /> Neutral ({sentiment.neutralPct}%)
              </span>
              <span className="flex items-center gap-1 text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-500" /> Negative ({sentiment.negativePct}%)
              </span>
            </div>
          </div>

          <div className="space-y-3 pt-1">
            {aspectDistribution.map((item) => (
              <div key={item.aspect} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-semibold text-slate-900">
                    {item.aspect} ({item.totalReviews})
                  </span>
                  <span className="text-xs font-medium text-slate-600">
                    <span className="text-emerald-700 font-semibold">{item.positive}% Pos</span> •{' '}
                    <span className="text-rose-700 font-semibold">{item.negative}% Neg</span>
                  </span>
                </div>
                <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden flex border border-slate-200">
                  <div className="bg-emerald-500 h-full" style={{ width: `${item.positive}%` }} />
                  <div className="bg-slate-400 h-full" style={{ width: `${item.neutral}%` }} />
                  <div className="bg-rose-500 h-full" style={{ width: `${item.negative}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        {primaryNeed && (
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-purple-700 bg-purple-50 border border-purple-200 px-2.5 py-0.5 rounded-full flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Top Extracted Theme
                </span>
                <span className="text-xs font-bold text-emerald-700">
                  {primaryNeed.reviewCount} review(s)
                </span>
              </div>
              <h3 className="text-sm font-bold text-slate-900">{primaryNeed.name}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{primaryNeed.semanticSummary}</p>

              {primaryNeed.representativeKeywords.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {primaryNeed.representativeKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="text-[10px] font-medium px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      #{kw}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {yearEntries.length > 0 && (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 text-center">
                {yearEntries.slice(-3).map(([yr, pct]) => (
                  <div key={yr} className="p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-[10px] text-slate-500">{yr}</div>
                    <div className="text-sm font-bold text-slate-800">{pct}%</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Complaints Table */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Tag className="w-4 h-4 text-purple-600" />
            Extracted Complaints &amp; Customer Requirements
          </h3>
          <p className="text-xs text-slate-500">
            Parsed directly from your uploaded review records
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <th className="pb-3 font-semibold">Product</th>
                <th className="pb-3 font-semibold">Feature</th>
                <th className="pb-3 font-semibold">Issue / Note</th>
                <th className="pb-3 font-semibold">Customer Requirement</th>
                <th className="pb-3 font-semibold text-center">Sentiment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80">
              {reviews.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3 font-medium text-slate-900 whitespace-nowrap pr-3">
                    {item.productName}
                  </td>
                  <td className="py-3 text-blue-700 font-medium whitespace-nowrap pr-3">
                    {item.aspect}
                  </td>
                  <td className="py-3 text-slate-600 max-w-xs pr-3">{item.currentIssue}</td>
                  <td className="py-3 text-emerald-800 font-medium max-w-xs pr-3">
                    <span className="bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg inline-block">
                      {item.customerRequirement}
                    </span>
                  </td>
                  <td className="py-3 text-center whitespace-nowrap">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize border ${
                        item.sentiment === 'negative'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : item.sentiment === 'positive'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-700 border-slate-300'
                      }`}
                    >
                      {item.sentiment}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Reviews Explorer */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Search className="w-4 h-4 text-blue-600" />
              Customer Reviews Explorer
            </h3>
            <p className="text-xs text-slate-500">
              Filter uploaded reviews by sentiment or need type
            </p>
          </div>

          <div className="relative min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder="Search reviews or features..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200">
          <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
            <Filter className="w-3.5 h-3.5" /> Sentiment:
          </span>
          {['all', 'negative', 'neutral', 'positive'].map((sent) => (
            <button
              key={sent}
              onClick={() => setSelectedSentiment(sent)}
              className={`px-2.5 py-1 rounded-lg text-xs capitalize transition-all cursor-pointer ${
                selectedSentiment === sent
                  ? 'bg-blue-600 text-white font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {sent}
            </button>
          ))}

          <span className="text-xs text-slate-500 flex items-center gap-1 font-medium ml-2">
            Need Type:
          </span>
          {['all', 'Performance', 'Usability', 'Ergonomics', 'Reliability', 'Value'].map((nt) => (
            <button
              key={nt}
              onClick={() => setSelectedNeedType(nt)}
              className={`px-2.5 py-1 rounded-lg text-xs transition-all cursor-pointer ${
                selectedNeedType === nt
                  ? 'bg-purple-600 text-white font-semibold'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900 border border-slate-200'
              }`}
            >
              {nt}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
          {filteredReviews.length === 0 ? (
            <div className="col-span-2 py-8 text-center text-slate-500 text-xs">
              No customer reviews match your search and filter criteria.
            </div>
          ) : (
            filteredReviews.map((r) => (
              <div
                key={r.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{r.productName}</span>
                    <div className="flex items-center gap-1">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          className={`w-3 h-3 ${
                            i < r.rating ? 'text-amber-500 fill-amber-500' : 'text-slate-300'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                  <p className="text-xs text-slate-700 italic leading-relaxed">&quot;{r.review}&quot;</p>
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">
                      Feature: <strong className="text-blue-700">{r.aspect}</strong>
                    </span>
                    {r.verifiedPurchase && (
                      <span className="text-emerald-700 inline-flex items-center gap-1 font-medium">
                        <CheckCircle2 className="w-3 h-3" /> Verified Buyer
                      </span>
                    )}
                  </div>
                  <div className="bg-white p-2 rounded-lg border border-slate-200">
                    <span className="text-[10px] text-slate-500 font-semibold block">
                      Customer Requirement:
                    </span>
                    <span className="text-emerald-700 font-medium">{r.customerRequirement}</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
