import { useCallback, useEffect, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './services/api';
import {
  AgentStep,
  CategoryMeta,
  CustomerInsightsResponse,
  DashboardOverviewResponse,
  DataCollectionResponse,
  DemandAnalysisResponse,
  OpportunityScoreItem,
  ProductGap,
  RAGChunk,
  UploadDataResponse,
  UserProfile,
} from './types';
import { LoginPage } from './components/LoginPage';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { OverviewTab } from './components/OverviewTab';
import { DemandAnalysisTab } from './components/DemandAnalysisTab';
import { CustomerInsightsTab } from './components/CustomerInsightsTab';
import { ProductGapTab } from './components/ProductGapTab';
import { OpportunityScoreTab } from './components/OpportunityScoreTab';
import { AgenticAIStudioTab } from './components/AgenticAIStudioTab';
import { DataHubTab } from './components/DataHubTab';
import { ReportModal } from './components/ReportModal';

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);

  const [categories, setCategories] = useState<CategoryMeta[]>([]);
  const [currentCategory, setCurrentCategory] = useState<string>('laptops');
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [isReportModalOpen, setIsReportModalOpen] = useState<boolean>(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);

  const [overview, setOverview] = useState<DashboardOverviewResponse | null>(null);
  const [demand, setDemand] = useState<DemandAnalysisResponse | null>(null);
  const [insights, setInsights] = useState<CustomerInsightsResponse | null>(null);
  const [gaps, setGaps] = useState<ProductGap[]>([]);
  const [opportunities, setOpportunities] = useState<OpportunityScoreItem[]>([]);
  const [ragChunks, setRagChunks] = useState<RAGChunk[]>([]);
  const [agentSteps, setAgentSteps] = useState<AgentStep[]>([]);
  const [dataCollection, setDataCollection] = useState<DataCollectionResponse | null>(null);
  const [isLoadingData, setIsLoadingData] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Check backend connectivity + restore session
  useEffect(() => {
    let active = true;

    api
      .healthCheck()
      .then(() => {
        if (active) setBackendConnected(true);
      })
      .catch(() => {
        if (active) setBackendConnected(false);
      });

    const token = getStoredToken();
    if (!token) {
      setAuthReady(true);
      return;
    }

    api
      .getCurrentUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => {
        if (active) setAuthReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const loadCategoryData = useCallback(async (category: string) => {
    setIsLoadingData(true);
    setLoadError(null);
    try {
      const [
        catsRes,
        overviewRes,
        demandRes,
        insightsRes,
        gapsRes,
        oppsRes,
        ragRes,
        agentsRes,
        dataRes,
      ] = await Promise.all([
        api.getCategories(),
        api.getDashboardOverview(category),
        api.getDemandAnalysis(category),
        api.getCustomerInsights(category),
        api.getProductGaps(category),
        api.getOpportunities(category),
        api.getRagChunks(category),
        api.getAgents(category),
        api.getDataCollection(category),
      ]);
      setBackendConnected(true);
      setCategories(catsRes);
      setOverview(overviewRes);
      setDemand(demandRes);
      setInsights(insightsRes);
      setGaps(gapsRes);
      setOpportunities(oppsRes);
      setRagChunks(ragRes);
      setAgentSteps(agentsRes);
      setDataCollection(dataRes);
    } catch (err: unknown) {
      setBackendConnected(false);
      setLoadError(err instanceof Error ? err.message : 'Unable to reach FastAPI backend.');
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      loadCategoryData(currentCategory);
    }
  }, [user, currentCategory, loadCategoryData]);

  const handleUploadSuccess = useCallback(
    async (res: UploadDataResponse) => {
      const nextCat = res.primaryCategory || currentCategory;
      if (nextCat !== currentCategory) {
        setCurrentCategory(nextCat);
      } else {
        await loadCategoryData(nextCat);
      }
      if (activeTab === 'data') {
        setActiveTab('overview');
      }
    },
    [currentCategory, loadCategoryData, activeTab]
  );

  const refreshAgents = useCallback(async () => {
    const nextAgents = await api.getAgents(currentCategory);
    setAgentSteps(nextAgents);
  }, [currentCategory]);

  const handleSignOut = async () => {
    try {
      await api.logout();
    } catch {
      // clear local session regardless
    } finally {
      setStoredToken(null);
      setUser(null);
      setIsMobileMenuOpen(false);
      setIsReportModalOpen(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
          <p className="text-xs font-medium text-slate-500">Checking session...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={(loggedUser) => setUser(loggedUser)} />;
  }

  const categoryLabel =
    overview?.categoryLabel ||
    categories.find((c) => c.key === currentCategory)?.label ||
    'Product Category';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row selection:bg-blue-600 selection:text-white">
      <Sidebar
        categories={categories}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        currentCategory={currentCategory}
        onSelectCategory={setCurrentCategory}
        onOpenReportModal={() => setIsReportModalOpen(true)}
        isOpenMobile={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        userEmail={user.email}
        userName={user.displayName}
        userPhotoURL={user.photoURL}
        onSignOut={handleSignOut}
        backendConnected={backendConnected}
      />

      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <Header
          categoryLabel={categoryLabel}
          activeTab={activeTab}
          onOpenReportModal={() => setIsReportModalOpen(true)}
          onOpenUpload={() => setActiveTab('data')}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          onSignOut={handleSignOut}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-6xl w-full mx-auto">
          {loadError ? (
            <div className="bg-white border border-rose-200 rounded-2xl p-6 text-center space-y-3 shadow-sm">
              <p className="text-sm font-bold text-slate-900">
                Unable to connect to FastAPI backend
              </p>
              <p className="text-xs text-rose-700">{loadError}</p>
              <button
                onClick={() => loadCategoryData(currentCategory)}
                className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white cursor-pointer"
              >
                Retry Connection
              </button>
            </div>
          ) : isLoadingData && !overview ? (
            <div className="py-24 flex flex-col items-center gap-3">
              <div className="w-8 h-8 rounded-full border-2 border-blue-600 border-t-transparent animate-spin" />
              <p className="text-xs font-medium text-slate-500">
                Connecting to FastAPI backend...
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && overview && (
                <OverviewTab
                  overview={overview}
                  categories={categories}
                  onSelectTab={setActiveTab}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'demand' && demand && (
                <DemandAnalysisTab
                  category={currentCategory}
                  categories={categories}
                  initialDemand={demand}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'insights' && insights && (
                <CustomerInsightsTab
                  insights={insights}
                  categories={categories}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'gaps' && (
                <ProductGapTab
                  category={currentCategory}
                  categoryLabel={categoryLabel}
                  categories={categories}
                  productGaps={gaps}
                  onSelectTab={setActiveTab}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'opportunities' && demand && (
                <OpportunityScoreTab
                  category={currentCategory}
                  categoryLabel={categoryLabel}
                  categories={categories}
                  opportunities={opportunities}
                  productGaps={gaps}
                  emergingNeeds={insights?.emergingNeeds || []}
                  predictedGrowthPct={demand.predictedGrowthPct}
                  onOpenReportModal={() => setIsReportModalOpen(true)}
                  onSelectTab={setActiveTab}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'agentic' && overview && (
                <AgenticAIStudioTab
                  hasData={overview.hasData}
                  categories={categories}
                  ragChunks={ragChunks}
                  agentSteps={agentSteps}
                  currentCategory={currentCategory}
                  categoryLabel={categoryLabel}
                  topOpportunity={overview.topOpportunity}
                  onOpenReportModal={() => setIsReportModalOpen(true)}
                  onRefreshAgents={refreshAgents}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}

              {activeTab === 'data' && dataCollection && (
                <DataHubTab
                  dataCollection={dataCollection}
                  categories={categories}
                  currentCategory={currentCategory}
                  onDataMutated={() => loadCategoryData(currentCategory)}
                  onUploadSuccess={handleUploadSuccess}
                />
              )}
            </>
          )}
        </main>
      </div>

      {overview && demand && (
        <ReportModal
          isOpen={isReportModalOpen}
          onClose={() => setIsReportModalOpen(false)}
          hasData={overview.hasData}
          categoryKey={currentCategory}
          category={categoryLabel}
          opportunity={overview.topOpportunity}
          metrics={demand.metrics}
          emergingNeeds={overview.emergingNeeds}
          productGaps={overview.productGaps}
        />
      )}
    </div>
  );
}
