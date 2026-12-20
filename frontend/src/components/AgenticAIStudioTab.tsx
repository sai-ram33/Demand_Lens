import React, { useState } from 'react';
import { api } from '../services/api';
import {
  AgentStep,
  CategoryMeta,
  OpportunityScoreItem,
  RAGChunk,
  UploadDataResponse,
} from '../types';
import { DataUploadPanel } from './DataUploadPanel';
import {
  Bot,
  Sparkles,
  Send,
  RefreshCw,
  ShieldCheck,
  FileText,
  Play,
  Database,
  CheckCircle2,
  Cpu,
} from 'lucide-react';

interface AgenticAIStudioTabProps {
  hasData: boolean;
  categories: CategoryMeta[];
  ragChunks: RAGChunk[];
  agentSteps: AgentStep[];
  currentCategory: string;
  categoryLabel: string;
  topOpportunity: OpportunityScoreItem | null;
  onOpenReportModal: () => void;
  onRefreshAgents: () => Promise<void>;
  onUploadSuccess: (res: UploadDataResponse) => Promise<void>;
}

export const AgenticAIStudioTab: React.FC<AgenticAIStudioTabProps> = ({
  hasData,
  categories,
  ragChunks,
  agentSteps,
  currentCategory,
  categoryLabel,
  topOpportunity,
  onOpenReportModal,
  onRefreshAgents,
  onUploadSuccess,
}) => {
  const [userQuery, setUserQuery] = useState<string>(
    `What are the key insights in ${categoryLabel}?`
  );
  const [isQuerying, setIsQuerying] = useState<boolean>(false);
  const [aiResponse, setAiResponse] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [runningAgentId, setRunningAgentId] = useState<string | null>(null);
  const [isRunningAll, setIsRunningAll] = useState<boolean>(false);

  React.useEffect(() => {
    setUserQuery(`What are the key insights in ${categoryLabel}?`);
    setAiResponse(null);
    setModelUsed(null);
  }, [currentCategory, categoryLabel]);

  if (!hasData) {
    return (
      <div className="space-y-5 max-w-4xl mx-auto">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">AI Insights Assistant</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            No data uploaded for <strong>{categoryLabel}</strong> yet. Upload your original dataset
            below so the AI Assistant and 6-agent pipeline answer strictly from your real records.
          </p>
        </div>

        <DataUploadPanel
          categories={categories}
          defaultDatasetType="auto"
          defaultCategory={currentCategory}
          heading="Upload Data to Unlock AI Assistant"
          onUploadSuccess={onUploadSuccess}
        />
      </div>
    );
  }

  const sampleQuestions = [
    `What are the key insights in ${categoryLabel}?`,
    `What are the top customer complaints in ${categoryLabel}?`,
    `What actions should we take based on demand and reviews?`,
  ];

  const handleAskQuestion = async (queryText?: string) => {
    const q = queryText || userQuery;
    if (!q.trim()) return;

    setIsQuerying(true);
    setAiResponse(null);

    try {
      const data = await api.queryRag({
        query: q,
        category: categoryLabel,
        categoryKey: currentCategory,
        retrievedChunks: ragChunks,
        opportunityContext: topOpportunity,
      });
      setAiResponse(data.answer || 'Unable to generate answer at this time.');
      setModelUsed(data.modelUsed);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Network error';
      setAiResponse(`Error generating response: ${msg}`);
    } finally {
      setIsQuerying(false);
    }
  };

  const handleRunAgent = async (step: AgentStep) => {
    setRunningAgentId(step.agentId);
    try {
      await api.runAgent({
        agentId: step.agentId,
        agentName: step.agentName,
        categoryKey: currentCategory,
      });
      await onRefreshAgents();
    } catch (err) {
      console.error('Failed to run agent:', err);
    } finally {
      setRunningAgentId(null);
    }
  };

  const handleRunAllAgents = async () => {
    setIsRunningAll(true);
    try {
      for (const step of agentSteps) {
        setRunningAgentId(step.agentId);
        await api.runAgent({
          agentId: step.agentId,
          agentName: step.agentName,
          categoryKey: currentCategory,
        });
      }
      await onRefreshAgents();
    } catch (err) {
      console.error('Failed to run full pipeline:', err);
    } finally {
      setRunningAgentId(null);
      setIsRunningAll(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-600" />
            <h2 className="text-lg font-bold text-slate-900">AI Insights Assistant</h2>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Answers strictly grounded in your uploaded {categoryLabel} sales, reviews, and catalog data
          </p>
        </div>

        <button
          onClick={onOpenReportModal}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all shrink-0 cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          Generate Full Report
        </button>
      </div>

      {/* RAG Q&A */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-500" />
            Ask About Your Uploaded Data
          </h3>
        </div>

        <div className="flex flex-wrap gap-2">
          {sampleQuestions.map((q, idx) => (
            <button
              key={idx}
              onClick={() => {
                setUserQuery(q);
                handleAskQuestion(q);
              }}
              className="text-xs px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-900 hover:border-slate-300 transition-all text-left cursor-pointer"
            >
              {q}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Ask about your demand, complaints, or actions..."
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAskQuestion()}
            className="flex-1 px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
          />
          <button
            onClick={() => handleAskQuestion()}
            disabled={isQuerying}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition-all shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {isQuerying ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                Analyzing...
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" />
                Ask AI
              </>
            )}
          </button>
        </div>

        {aiResponse && (
          <div className="bg-slate-50 p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200 flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Evidence-Grounded Answer
                </span>
                {modelUsed && (
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                    {modelUsed}
                  </span>
                )}
              </div>
              <button
                onClick={onOpenReportModal}
                className="text-[11px] text-blue-600 hover:underline flex items-center gap-1 font-medium cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                Open Full Report
              </button>
            </div>
            <div className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
              {aiResponse}
            </div>
          </div>
        )}
      </div>

      {/* Multi-Agent Pipeline */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-blue-600" />
              Multi-Agent Discovery Pipeline ({agentSteps.length} Agents)
            </h3>
          </div>
          <button
            type="button"
            onClick={handleRunAllAgents}
            disabled={isRunningAll || runningAgentId !== null}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white flex items-center gap-1.5 transition-colors disabled:opacity-50 shrink-0 self-start sm:self-auto cursor-pointer"
          >
            {isRunningAll ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunningAll ? 'Running Pipeline...' : 'Run All Agents'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {agentSteps.map((step) => {
            const isRunning = runningAgentId === step.agentId;
            return (
              <div
                key={step.id}
                className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <CheckCircle2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            step.status === 'completed' ? 'text-emerald-600' : 'text-slate-400'
                          }`}
                        />
                        <h4 className="text-xs font-bold text-slate-900">{step.agentName}</h4>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">{step.role}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRunAgent(step)}
                      disabled={isRunning || isRunningAll}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white hover:bg-blue-50 text-blue-700 border border-slate-200 hover:border-blue-300 flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      {isRunning ? <RefreshCw className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                      <span>{isRunning ? 'Running' : 'Re-run'}</span>
                    </button>
                  </div>

                  <div className="bg-white p-2.5 rounded-lg border border-slate-200 space-y-1">
                    {step.thoughtProcess.map((thought, idx) => (
                      <div key={idx} className="text-[11px] text-slate-600 flex items-start gap-1.5">
                        <span className="text-blue-600 font-bold">•</span>
                        <span>{thought}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-emerald-800 font-medium">{step.outputSummary}</span>
                  {step.timestamp && (
                    <span className="text-[10px] font-mono text-slate-400 shrink-0">
                      {step.timestamp}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RAG Chunks */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
          <Database className="w-4 h-4 text-emerald-600" />
          Retrieved Evidence Context ({ragChunks.length} Chunks from Uploaded Data)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {ragChunks.map((chunk) => (
            <div
              key={chunk.id}
              className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                  {chunk.sourceType}
                </span>
                <span className="text-[10px] font-mono text-emerald-700 font-semibold">
                  Relevance {(chunk.similarityScore * 100).toFixed(0)}%
                </span>
              </div>
              <p className="text-slate-700 leading-relaxed">{chunk.content}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
