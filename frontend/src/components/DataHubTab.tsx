import React, { useState } from 'react';
import { api } from '../services/api';
import {
  CategoryMeta,
  DataCollectionResponse,
  NeedType,
  SentimentType,
  UploadDataResponse,
} from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import {
  Database,
  CheckCircle2,
  AlertCircle,
  PlusCircle,
  Trash2,
  FileSpreadsheet,
} from 'lucide-react';

interface DataHubTabProps {
  dataCollection: DataCollectionResponse;
  categories: CategoryMeta[];
  currentCategory: string;
  onDataMutated: () => Promise<void>;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const DataHubTab: React.FC<DataHubTabProps> = ({
  dataCollection,
  categories,
  currentCategory,
  onDataMutated,
  onUploadSuccess,
}) => {
  const { products, reviews, salesRecords, salesHistory, uploadedFiles, categoryLabel } =
    dataCollection;

  const [subTab, setSubTab] = useState<'upload' | 'reviews' | 'products' | 'sales' | 'add'>(
    'upload'
  );
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);

  // Add Review form state
  const [revProductName, setRevProductName] = useState(products[0]?.name || '');
  const [revRating, setRevRating] = useState(2);
  const [revAspect, setRevAspect] = useState('');
  const [revSentiment, setRevSentiment] = useState<SentimentType>('negative');
  const [revRequirement, setRevRequirement] = useState('');
  const [revNeedType, setRevNeedType] = useState<NeedType>('Performance');
  const [revText, setRevText] = useState('');

  // Add Product form state
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodSpecKey, setProdSpecKey] = useState('');
  const [prodSpecVal, setProdSpecVal] = useState('');

  // Add Sales month form state
  const [salesMonth, setSalesMonth] = useState('');
  const [salesUnits, setSalesUnits] = useState('');

  const showBanner = (msg: string) => {
    setErrorMsg(null);
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 5000);
  };

  const handleAddReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revText.trim()) {
      setErrorMsg('Please enter the review text.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await api.addReview({
        category: currentCategory,
        productName: revProductName.trim() || products[0]?.name || categoryLabel,
        review: revText.trim(),
        rating: revRating,
        aspect: revAspect.trim() || undefined,
        sentiment: revSentiment,
        customerRequirement: revRequirement.trim() || undefined,
        needType: revNeedType,
        verifiedPurchase: true,
      });
      setRevText('');
      setRevRequirement('');
      setRevAspect('');
      await onDataMutated();
      showBanner('Added customer review. Sentiment, product gaps, and scores recalculated.');
      setSubTab('reviews');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add review.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(prodPrice);
    if (!prodName.trim() || !prodBrand.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) {
      setErrorMsg('Please enter valid product name, brand, and positive price.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await api.addProduct({
        category: currentCategory,
        name: prodName.trim(),
        brand: prodBrand.trim(),
        price: numericPrice,
        specs:
          prodSpecKey.trim() && prodSpecVal.trim() ? { [prodSpecKey.trim()]: prodSpecVal.trim() } : {},
      });
      setProdName('');
      setProdBrand('');
      setProdPrice('');
      setProdSpecKey('');
      setProdSpecVal('');
      await onDataMutated();
      showBanner(`Added "${prodName.trim()}" to ${categoryLabel}.`);
      setSubTab('products');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add product.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleAddSales = async (e: React.FormEvent) => {
    e.preventDefault();
    const units = Number(salesUnits);
    if (!salesMonth.trim() || Number.isNaN(units) || units <= 0) {
      setErrorMsg('Please provide a valid month (e.g. 2026-01 or Jan 2026) and positive unit count.');
      return;
    }
    setIsBusy(true);
    setErrorMsg(null);
    try {
      await api.addSalesPoint({
        category: currentCategory,
        month: salesMonth.trim(),
        units: Math.round(units),
      });
      setSalesMonth('');
      setSalesUnits('');
      await onDataMutated();
      showBanner(`Recorded ${units} units for ${salesMonth.trim()}. Demand forecast recalculated.`);
      setSubTab('sales');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to add sales record.');
    } finally {
      setIsBusy(false);
    }
  };

  const handleClearAll = async () => {
    setIsBusy(true);
    setErrorMsg(null);
    try {
      const res = await api.clearAllData();
      await onDataMutated();
      showBanner(res.message);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to clear data.');
    } finally {
      setIsBusy(false);
    }
  };

  const historicalRows = salesHistory.filter((pt) => typeof pt.historical === 'number');

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold text-slate-900">Data Collection &amp; Upload</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Upload your original CSV, Excel (.xlsx/.xls), or JSON files, or add records manually.
          </p>
        </div>

        {(uploadedFiles.length > 0 || reviews.length > 0 || products.length > 0 || salesRecords.length > 0) && (
          <button
            type="button"
            onClick={handleClearAll}
            disabled={isBusy}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 flex items-center gap-1.5 shrink-0 self-start sm:self-auto cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear All Data</span>
          </button>
        )}
      </div>

      {/* Sub Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
        <button
          onClick={() => setSubTab('upload')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            subTab === 'upload'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Upload Data (CSV / Excel / JSON)
        </button>
        <button
          onClick={() => setSubTab('reviews')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            subTab === 'reviews'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Customer Reviews ({reviews.length})
        </button>
        <button
          onClick={() => setSubTab('products')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            subTab === 'products'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Product Details ({products.length})
        </button>
        <button
          onClick={() => setSubTab('sales')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            subTab === 'sales'
              ? 'bg-blue-50 text-blue-700 border border-blue-200 font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          Sales History ({historicalRows.length})
        </button>
        <button
          onClick={() => setSubTab('add')}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1 cursor-pointer ${
            subTab === 'add'
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <PlusCircle className="w-3.5 h-3.5" />
          Add New Record
        </button>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {subTab === 'upload' && (
        <div className="space-y-5">
          <DataUploadPanel
            categories={categories}
            defaultDatasetType="auto"
            defaultCategory="auto"
            onUploadSuccess={onUploadSuccess}
          />

          {uploadedFiles.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Uploaded Files History</h3>
              <div className="space-y-2">
                {uploadedFiles.map((f) => (
                  <div
                    key={f.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 truncate">{f.fileName}</p>
                        <p className="text-[11px] text-slate-500">
                          {f.salesImported} sales • {f.reviewsImported} reviews • {f.productsImported}{' '}
                          products ({f.rowsProcessed} rows)
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {f.uploadedAt}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {subTab === 'reviews' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Uploaded Customer Reviews ({categoryLabel})</h3>
          {reviews.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No reviews uploaded for this category yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <th className="pb-3 font-semibold">Product</th>
                    <th className="pb-3 font-semibold">Rating</th>
                    <th className="pb-3 font-semibold">Feature</th>
                    <th className="pb-3 font-semibold">Extracted Requirement</th>
                    <th className="pb-3 font-semibold">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {reviews.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className="py-3 text-slate-900 font-medium pr-3">{r.productName}</td>
                      <td className="py-3 text-amber-600 font-medium pr-3">★ {r.rating}</td>
                      <td className="py-3 text-slate-700 pr-3">{r.aspect}</td>
                      <td className="py-3 text-emerald-700 max-w-sm truncate pr-3">
                        {r.customerRequirement}
                      </td>
                      <td className="py-3 text-slate-500">{r.date}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'products' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">Uploaded Product Catalog ({categoryLabel})</h3>
          {products.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No products uploaded for this category yet.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {products.map((p) => (
                <div key={p.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500">{p.brand}</span>
                    <span className="text-sm font-bold text-emerald-700">
                      {p.price > 0 ? `$${p.price}` : '—'}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{p.name}</h4>
                  <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200">
                    {Object.entries(p.specs).map(([key, val]) => (
                      <div key={key} className="flex justify-between gap-2">
                        <span className="text-slate-500 capitalize text-[11px]">{key}:</span>
                        <span className="text-slate-800 font-medium text-[11px] text-right">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'sales' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h3 className="text-sm font-bold text-slate-900">
            Uploaded Monthly Sales ({categoryLabel})
          </h3>
          {historicalRows.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No sales records uploaded for this category yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <th className="pb-3 font-semibold">Month</th>
                    <th className="pb-3 font-semibold text-right">Actual Units</th>
                    <th className="pb-3 font-semibold text-right">Moving Avg</th>
                    <th className="pb-3 font-semibold text-right">Linear Trend</th>
                    <th className="pb-3 font-semibold text-right">Holt Trend</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80">
                  {historicalRows.map((pt) => (
                    <tr key={pt.month} className="hover:bg-slate-50">
                      <td className="py-2.5 font-medium text-slate-900">{pt.month}</td>
                      <td className="py-2.5 text-right font-mono font-semibold text-slate-900">
                        {pt.historical?.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-600">
                        {pt.movingAverage?.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono text-slate-600">
                        {pt.linearRegression?.toLocaleString()}
                      </td>
                      <td className="py-2.5 text-right font-mono text-emerald-700">
                        {pt.lstm?.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {subTab === 'add' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <form
            onSubmit={handleAddReview}
            className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3"
          >
            <h3 className="text-sm font-bold text-slate-900">Add Customer Review</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  value={revProductName}
                  onChange={(e) => setRevProductName(e.target.value)}
                  placeholder="Enter product name"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Feature / Aspect (optional — auto-detected)
                </label>
                <input
                  type="text"
                  value={revAspect}
                  onChange={(e) => setRevAspect(e.target.value)}
                  placeholder="e.g. Battery Life"
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">Rating</label>
                <select
                  value={revRating}
                  onChange={(e) => setRevRating(Number(e.target.value))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Sentiment &amp; Need Type
                </label>
                <div className="flex gap-2">
                  <select
                    value={revSentiment}
                    onChange={(e) => setRevSentiment(e.target.value as SentimentType)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                  >
                    <option value="negative">Negative</option>
                    <option value="neutral">Neutral</option>
                    <option value="positive">Positive</option>
                  </select>
                  <select
                    value={revNeedType}
                    onChange={(e) => setRevNeedType(e.target.value as NeedType)}
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                  >
                    <option value="Performance">Performance</option>
                    <option value="Usability">Usability</option>
                    <option value="Ergonomics">Ergonomics</option>
                    <option value="Reliability">Reliability</option>
                    <option value="Value">Value</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                Customer Requirement (optional — auto-extracted)
              </label>
              <input
                type="text"
                value={revRequirement}
                onChange={(e) => setRevRequirement(e.target.value)}
                placeholder="What does the customer want?"
                className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <div className="text-xs">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Review Text</label>
              <textarea
                rows={3}
                value={revText}
                onChange={(e) => setRevText(e.target.value)}
                placeholder="Enter real customer review..."
                className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer disabled:opacity-50"
            >
              Add Review &amp; Analyze
            </button>
          </form>

          <div className="space-y-5">
            <form
              onSubmit={handleAddProduct}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900">Add Product</h3>
              <input
                type="text"
                placeholder="Product Name"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Brand"
                  value={prodBrand}
                  onChange={(e) => setProdBrand(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
                <input
                  type="number"
                  placeholder="Price"
                  value={prodPrice}
                  onChange={(e) => setProdPrice(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Spec key"
                  value={prodSpecKey}
                  onChange={(e) => setProdSpecKey(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
                <input
                  type="text"
                  placeholder="Spec value"
                  value={prodSpecVal}
                  onChange={(e) => setProdSpecVal(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer disabled:opacity-50"
              >
                Add Product
              </button>
            </form>

            <form
              onSubmit={handleAddSales}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3 text-xs"
            >
              <h3 className="text-sm font-bold text-slate-900">Record Monthly Sales</h3>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Month (e.g. 2026-01)"
                  value={salesMonth}
                  onChange={(e) => setSalesMonth(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
                <input
                  type="number"
                  placeholder="Units Sold"
                  value={salesUnits}
                  onChange={(e) => setSalesUnits(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-900"
                />
              </div>
              <button
                type="submit"
                disabled={isBusy}
                className="w-full py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white cursor-pointer disabled:opacity-50"
              >
                Add Sales Month
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
