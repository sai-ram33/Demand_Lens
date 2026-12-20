import React, { useRef, useState } from 'react';
import { api } from '../services/api';
import { CategoryMeta, UploadDataResponse } from '../types';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  RefreshCw,
  FileText,
} from 'lucide-react';

interface DataUploadPanelProps {
  categories: CategoryMeta[];
  defaultDatasetType?: 'auto' | 'sales' | 'reviews' | 'products';
  defaultCategory?: string;
  heading?: string;
  description?: string;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const DataUploadPanel: React.FC<DataUploadPanelProps> = ({
  categories,
  defaultDatasetType = 'auto',
  defaultCategory = 'auto',
  heading = 'Upload Your Original Dataset',
  description = 'Upload a CSV, Excel (.xlsx / .xls), or JSON file — or paste CSV rows below. DemandLens only displays analytics calculated directly from the data you provide.',
  onUploadSuccess,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [datasetType, setDatasetType] = useState<'auto' | 'sales' | 'reviews' | 'products'>(
    defaultDatasetType
  );
  const [targetCategory, setTargetCategory] = useState<string>(defaultCategory);
  const [inputMode, setInputMode] = useState<'file' | 'paste'>('file');
  const [csvText, setCsvText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (inputMode === 'file') {
      if (!selectedFile) {
        setErrorMsg('Please choose a .csv, .xlsx, .xls, or .json file first.');
        return;
      }
      setIsUploading(true);
      try {
        const res = await api.uploadFile(selectedFile, datasetType, targetCategory);
        setSuccessMsg(res.message);
        setSelectedFile(null);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
        await onUploadSuccess(res);
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Upload failed.');
      } finally {
        setIsUploading(false);
      }
    } else {
      if (!csvText.trim()) {
        setErrorMsg('Please paste CSV rows (including the header row) before submitting.');
        return;
      }
      setIsUploading(true);
      try {
        const res = await api.pasteCsv({
          datasetType,
          category: targetCategory,
          csvText: csvText.trim(),
          fileName: 'pasted_data.csv',
        });
        setSuccessMsg(res.message);
        setCsvText('');
        await onUploadSuccess(res);
      } catch (err: unknown) {
        setErrorMsg(err instanceof Error ? err.message : 'Failed to parse pasted CSV.');
      } finally {
        setIsUploading(false);
      }
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 shadow-sm space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-600 flex items-center justify-center shrink-0">
            <Upload className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">{heading}</h3>
            <p className="text-xs text-slate-500 mt-0.5 max-w-2xl leading-relaxed">{description}</p>
          </div>
        </div>

        <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-medium shrink-0 self-start">
          <button
            type="button"
            onClick={() => {
              setInputMode('file');
              setErrorMsg(null);
            }}
            className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
              inputMode === 'file'
                ? 'bg-white text-slate-900 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Upload File
          </button>
          <button
            type="button"
            onClick={() => {
              setInputMode('paste');
              setErrorMsg(null);
            }}
            className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
              inputMode === 'paste'
                ? 'bg-white text-slate-900 font-semibold shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Paste CSV
          </button>
        </div>
      </div>

      <form onSubmit={handleFileUpload} className="space-y-4">
        {/* Options Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div>
            <label htmlFor="upload-dataset-type" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Data Type
            </label>
            <select
              id="upload-dataset-type"
              value={datasetType}
              onChange={(e) => setDatasetType(e.target.value as 'auto' | 'sales' | 'reviews' | 'products')}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="auto">Auto-Detect (Sales, Reviews &amp; Products)</option>
              <option value="sales">Sales &amp; Demand Only</option>
              <option value="reviews">Customer Reviews Only</option>
              <option value="products">Product Catalog Only</option>
            </select>
          </div>

          <div>
            <label htmlFor="upload-target-category" className="block text-[11px] font-semibold text-slate-700 mb-1">
              Product Category
            </label>
            <select
              id="upload-target-category"
              value={targetCategory}
              onChange={(e) => setTargetCategory(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="auto">Auto-Detect from Category Column</option>
              {categories.map((cat) => (
                <option key={cat.key} value={cat.key}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* File Input Field OR Paste CSV Textarea */}
        {inputMode === 'file' ? (
          <div className="rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/40 p-4 space-y-2.5">
            <label htmlFor="data-file-input" className="block text-xs font-semibold text-slate-800">
              Select Data File (.csv, .xlsx, .xls, or .json)
            </label>
            <input
              ref={fileInputRef}
              id="data-file-input"
              type="file"
              accept=".csv,.tsv,.xlsx,.xls,.json,text/csv,application/json"
              onChange={(e) => {
                setSelectedFile(e.target.files?.[0] || null);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              className="block w-full text-xs text-slate-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer bg-white border border-slate-200 rounded-xl p-1.5 cursor-pointer"
            />
            {selectedFile && (
              <p className="text-[11px] text-emerald-700 font-medium flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5" />
                Ready to upload: <strong>{selectedFile.name}</strong> ({(selectedFile.size / 1024).toFixed(1)} KB)
              </p>
            )}
          </div>
        ) : (
          <div className="space-y-1.5">
            <label htmlFor="paste-csv-input" className="block text-xs font-semibold text-slate-800">
              Paste CSV Rows (first line must be column headers)
            </label>
            <textarea
              id="paste-csv-input"
              rows={5}
              value={csvText}
              onChange={(e) => {
                setCsvText(e.target.value);
                setErrorMsg(null);
                setSuccessMsg(null);
              }}
              placeholder={
                'category,productName,brand,month,unitsSold,price,rating,review\nLaptops,Model A,BrandX,2026-01,250,799,2,"Battery lasts only 4 hours"'
              }
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-mono text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>
        )}

        {/* Submit & Templates */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <button
            type="submit"
            disabled={isUploading}
            className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isUploading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading &amp; Analyzing...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Upload &amp; Analyze Data</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-slate-600">
              <FileText className="w-3 h-3" /> Blank Templates:
            </span>
            <a
              href="/api/data/sample-csv/combined"
              download="demandlens_combined_template.csv"
              className="text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Combined
            </a>
            <a
              href="/api/data/sample-csv/sales"
              download="sales_template.csv"
              className="text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Sales
            </a>
            <a
              href="/api/data/sample-csv/reviews"
              download="reviews_template.csv"
              className="text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Reviews
            </a>
            <a
              href="/api/data/sample-csv/products"
              download="products_template.csv"
              className="text-blue-600 hover:underline inline-flex items-center gap-1"
            >
              <Download className="w-3 h-3" /> Products
            </a>
          </div>
        </div>
      </form>

      {successMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
