export type ProductCategory = string;

export type SentimentType = 'positive' | 'neutral' | 'negative';
export type NeedType = 'Performance' | 'Usability' | 'Ergonomics' | 'Reliability' | 'Value';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string | null;
  authProvider: 'password' | 'google.com';
}

export interface AuthResponse {
  token: string;
  user: UserProfile;
  message: string;
}

export interface CategoryMeta {
  key: string;
  label: string;
  icon: string;
  productCount: number;
  reviewCount: number;
  salesCount: number;
  hasData: boolean;
}

export interface UploadedFileMeta {
  id: string;
  fileName: string;
  datasetType: string;
  rowsProcessed: number;
  salesImported: number;
  reviewsImported: number;
  productsImported: number;
  categoriesUpdated: string[];
  detectedColumns: string[];
  uploadedAt: string;
}

export interface UploadDataResponse {
  ok: boolean;
  fileName: string;
  datasetType: string;
  rowsProcessed: number;
  salesImported: number;
  reviewsImported: number;
  productsImported: number;
  categoriesUpdated: string[];
  primaryCategory: string;
  detectedColumns: string[];
  message: string;
}

export interface ReviewRecord {
  id: string;
  productId: string;
  productName: string;
  category: string;
  review: string;
  rating: number;
  date: string;
  verifiedPurchase: boolean;
  aspect: string;
  sentiment: SentimentType;
  currentIssue: string;
  customerRequirement: string;
  needType: NeedType;
}

export interface SalesRecord {
  id: string;
  category: string;
  productName?: string | null;
  month: string;
  unitsSold: number;
  price?: number | null;
  discount?: number | null;
  revenue?: number | null;
}

export interface ProductSpec {
  id: string;
  name: string;
  brand: string;
  category: string;
  price: number;
  features: Record<string, string>;
  specs: Record<string, string | undefined>;
}

export interface ForecastModelMetric {
  modelName: string;
  type: 'Baseline' | 'Machine Learning' | 'Deep Learning';
  mae: number;
  rmse: number;
  mape: number;
  r2: number;
  trainingTime: string;
  isBest?: boolean;
}

export interface ForecastTimePoint {
  month: string;
  historical?: number;
  movingAverage?: number;
  linearRegression?: number;
  xgboost?: number;
  lstm?: number;
  lowerConfidence?: number;
  upperConfidence?: number;
}

export interface EmergingNeedCluster {
  id: string;
  name: string;
  category: string;
  representativeKeywords: string[];
  semanticSummary: string;
  yearCounts: Record<string, number>;
  frequency2024: number;
  frequency2025: number;
  frequency2026: number;
  growthRatePct: number;
  reviewCount: number;
  sampleQuotes: string[];
  status: 'Accelerating' | 'Surging' | 'Steady';
}

export interface ProductGap {
  id: string;
  category: string;
  customerRequirement: string;
  aspect: string;
  existingAvailability: 'None' | 'Low' | 'Medium' | 'High';
  customerDemandLevel: 'Medium' | 'High' | 'Very High';
  existingProductsComparison: Array<{
    productName: string;
    currentSpec: string;
  }>;
  complaintFrequencyPct: number;
  deficitSeverity: 'Critical' | 'High' | 'Moderate';
  potentialOpportunity: string;
  gapScore: number;
}

export interface OpportunityScoreItem {
  id: string;
  category: string;
  title: string;
  targetProductConcept: string;
  signals: {
    demandGrowth: number;
    needFrequency: number;
    needGrowthRate: number;
    unmetNeedLevel: number;
    evidenceStrength: number;
  };
  overallScore: number;
  marketPotential: 'Mass Market' | 'High Margin Niche' | 'Category Disruptor';
  estimatedAddressableUnits: string;
  keyDrivers: string[];
  evidenceReviewIds: string[];
  recommendedSpecs: Record<string, string>;
}

export interface SentimentBreakdown {
  totalCount: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  analyzedCorpusCount: number;
}

export interface AspectDistributionItem {
  aspect: string;
  positive: number;
  neutral: number;
  negative: number;
  totalReviews: number;
}

export type AgentStatus = 'idle' | 'running' | 'completed' | 'error';

export interface AgentStep {
  id: string;
  agentId: string;
  agentName: string;
  role: string;
  status: AgentStatus;
  inputDescription: string;
  thoughtProcess: string[];
  outputSummary: string;
  artifacts?: Array<{
    title: string;
    data: Record<string, unknown>;
  }>;
  timestamp?: string | null;
}

export interface RAGChunk {
  id: string;
  sourceType: 'Customer Review' | 'Product Specification' | 'Sales Trend' | 'Extracted Need';
  content: string;
  similarityScore: number;
  metadata: {
    productName?: string;
    date?: string;
    rating?: number;
    verified?: boolean;
    aspect?: string;
  };
}

export interface GeneratedReport {
  title: string;
  executiveSummary: string;
  demandForecastFindings: string;
  customerNeedBreakdown: string;
  unmetGaps: string[];
  opportunityEvaluation: string;
  groundedEvidence: Array<{
    quote: string;
    source: string;
    verified: boolean;
  }>;
  strategicActionPlan: string[];
  confidenceScore: number;
  generatedAt: string;
}

export interface DashboardOverviewResponse {
  hasData: boolean;
  hasSalesData: boolean;
  hasReviewData: boolean;
  hasProductData: boolean;
  totalWorkspaceRecords: number;
  category: string;
  categoryLabel: string;
  predictedDemandGrowthPct: number | null;
  firstPredictedUnits: number | null;
  sentiment: SentimentBreakdown;
  topOpportunity: OpportunityScoreItem | null;
  emergingNeeds: EmergingNeedCluster[];
  productGaps: ProductGap[];
  reviews: ReviewRecord[];
  salesHistory: ForecastTimePoint[];
  uploadedFilesCount: number;
}

export interface DemandAnalysisResponse {
  hasData: boolean;
  category: string;
  categoryLabel: string;
  priceModifierPct: number;
  discountModifierPct: number;
  elasticityMultiplier: number;
  predictedGrowthPct: number | null;
  historicalMonthCount: number;
  bestModelName: string | null;
  bestModelAccuracyPct: number | null;
  salesHistory: ForecastTimePoint[];
  metrics: ForecastModelMetric[];
  note?: string | null;
}

export interface CustomerInsightsResponse {
  hasData: boolean;
  category: string;
  categoryLabel: string;
  sentiment: SentimentBreakdown;
  aspectDistribution: AspectDistributionItem[];
  topNegativeAspect: AspectDistributionItem | null;
  emergingNeeds: EmergingNeedCluster[];
  reviews: ReviewRecord[];
}

export interface DataCollectionResponse {
  hasData: boolean;
  category: string;
  categoryLabel: string;
  products: ProductSpec[];
  reviews: ReviewRecord[];
  salesRecords: SalesRecord[];
  salesHistory: ForecastTimePoint[];
  uploadedFiles: UploadedFileMeta[];
}
