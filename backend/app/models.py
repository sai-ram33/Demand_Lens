from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field

ProductCategory = str
SentimentType = Literal["positive", "neutral", "negative"]
NeedType = Literal["Performance", "Usability", "Ergonomics", "Reliability", "Value"]


# --- Auth Models ---

class UserProfile(BaseModel):
    uid: str
    email: str
    displayName: str
    photoURL: Optional[str] = None
    authProvider: Literal["password", "google.com"] = "password"


class SignUpRequest(BaseModel):
    fullName: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=6, max_length=128)


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class GoogleLoginRequest(BaseModel):
    email: Optional[str] = None
    displayName: Optional[str] = None


class ForgotPasswordRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)


class AuthResponse(BaseModel):
    token: str
    user: UserProfile
    message: str


# --- Core Domain Models ---

class CategoryMeta(BaseModel):
    key: str
    label: str
    icon: str
    productCount: int
    reviewCount: int
    salesCount: int
    hasData: bool


class UploadedFileMeta(BaseModel):
    id: str
    fileName: str
    datasetType: str
    rowsProcessed: int
    salesImported: int
    reviewsImported: int
    productsImported: int
    categoriesUpdated: List[str]
    detectedColumns: List[str]
    uploadedAt: str


class ProductSpec(BaseModel):
    id: str
    name: str
    brand: str
    category: str
    price: float
    features: Dict[str, str] = Field(default_factory=dict)
    specs: Dict[str, str] = Field(default_factory=dict)


class ReviewRecord(BaseModel):
    id: str
    productId: str
    productName: str
    category: str
    review: str
    rating: int = Field(ge=1, le=5)
    date: str
    verifiedPurchase: bool = True
    aspect: str
    sentiment: SentimentType
    currentIssue: str
    customerRequirement: str
    needType: NeedType = "Performance"


class SalesRecord(BaseModel):
    id: str
    category: str
    productName: Optional[str] = None
    month: str
    unitsSold: int = Field(ge=0)
    price: Optional[float] = None
    discount: Optional[float] = 0.0
    revenue: Optional[float] = None


class AddProductRequest(BaseModel):
    category: str
    name: str = Field(min_length=1, max_length=180)
    brand: str = Field(min_length=1, max_length=100)
    price: float = Field(gt=0)
    specs: Dict[str, str] = Field(default_factory=dict)


class AddReviewRequest(BaseModel):
    category: str
    productName: str = Field(min_length=1, max_length=180)
    review: str = Field(min_length=2, max_length=4000)
    rating: int = Field(ge=1, le=5)
    aspect: Optional[str] = None
    sentiment: Optional[SentimentType] = None
    currentIssue: Optional[str] = None
    customerRequirement: Optional[str] = None
    needType: Optional[NeedType] = None
    verifiedPurchase: bool = True
    date: Optional[str] = None


class AddSalesPointRequest(BaseModel):
    category: str
    month: str = Field(min_length=2, max_length=40)
    units: int = Field(ge=1)
    price: Optional[float] = None
    discount: Optional[float] = 0.0
    productName: Optional[str] = None


class PasteCsvRequest(BaseModel):
    datasetType: Literal["auto", "sales", "reviews", "products"] = "auto"
    category: str = "auto"
    csvText: str = Field(min_length=3)
    fileName: str = "pasted_data.csv"


# --- Analytics Models ---

class ForecastModelMetric(BaseModel):
    modelName: str
    type: Literal["Baseline", "Machine Learning", "Deep Learning"]
    mae: float
    rmse: float
    mape: float
    r2: float
    trainingTime: str
    isBest: bool = False


class ForecastTimePoint(BaseModel):
    month: str
    historical: Optional[int] = None
    movingAverage: Optional[int] = None
    linearRegression: Optional[int] = None
    xgboost: Optional[int] = None
    lstm: Optional[int] = None
    lowerConfidence: Optional[int] = None
    upperConfidence: Optional[int] = None


class EmergingNeedCluster(BaseModel):
    id: str
    name: str
    category: str
    representativeKeywords: List[str]
    semanticSummary: str
    yearCounts: Dict[str, float] = Field(default_factory=dict)
    frequency2024: float
    frequency2025: float
    frequency2026: float
    growthRatePct: float
    reviewCount: int
    sampleQuotes: List[str]
    status: Literal["Accelerating", "Surging", "Steady"]


class ExistingProductComparison(BaseModel):
    productName: str
    currentSpec: str


class ProductGap(BaseModel):
    id: str
    category: str
    customerRequirement: str
    aspect: str
    existingAvailability: Literal["None", "Low", "Medium", "High"]
    customerDemandLevel: Literal["Medium", "High", "Very High"]
    existingProductsComparison: List[ExistingProductComparison]
    complaintFrequencyPct: float
    deficitSeverity: Literal["Critical", "High", "Moderate"]
    potentialOpportunity: str
    gapScore: float


class OpportunitySignals(BaseModel):
    demandGrowth: float
    needFrequency: float
    needGrowthRate: float
    unmetNeedLevel: float
    evidenceStrength: float


class OpportunityScoreItem(BaseModel):
    id: str
    category: str
    title: str
    targetProductConcept: str
    signals: OpportunitySignals
    overallScore: float
    marketPotential: Literal["Mass Market", "High Margin Niche", "Category Disruptor"]
    estimatedAddressableUnits: str
    keyDrivers: List[str]
    evidenceReviewIds: List[str]
    recommendedSpecs: Dict[str, str]


class AspectDistributionItem(BaseModel):
    aspect: str
    positive: int
    neutral: int
    negative: int
    totalReviews: int


class SentimentBreakdown(BaseModel):
    totalCount: int
    positiveCount: int
    neutralCount: int
    negativeCount: int
    positivePct: int
    neutralPct: int
    negativePct: int
    analyzedCorpusCount: int


class AgentArtifact(BaseModel):
    title: str
    data: Dict[str, Any]


class AgentStep(BaseModel):
    id: str
    agentId: str
    agentName: str
    role: str
    status: Literal["idle", "running", "completed", "error"]
    inputDescription: str
    thoughtProcess: List[str]
    outputSummary: str
    artifacts: List[AgentArtifact] = Field(default_factory=list)
    timestamp: Optional[str] = None


class RAGChunkMetadata(BaseModel):
    productName: Optional[str] = None
    date: Optional[str] = None
    rating: Optional[int] = None
    verified: Optional[bool] = None
    aspect: Optional[str] = None


class RAGChunk(BaseModel):
    id: str
    sourceType: Literal[
        "Customer Review",
        "Product Specification",
        "Sales Trend",
        "Extracted Need",
    ]
    content: str
    similarityScore: float
    metadata: RAGChunkMetadata


class GroundedEvidenceItem(BaseModel):
    quote: str
    source: str
    verified: bool


class GeneratedReport(BaseModel):
    title: str
    executiveSummary: str
    demandForecastFindings: str
    customerNeedBreakdown: str
    unmetGaps: List[str]
    opportunityEvaluation: str
    groundedEvidence: List[GroundedEvidenceItem]
    strategicActionPlan: List[str]
    confidenceScore: float
    generatedAt: str


# --- Composite Endpoint Payloads ---

class DashboardOverviewResponse(BaseModel):
    hasData: bool
    hasSalesData: bool
    hasReviewData: bool
    hasProductData: bool
    totalWorkspaceRecords: int
    category: str
    categoryLabel: str
    predictedDemandGrowthPct: Optional[float] = None
    firstPredictedUnits: Optional[int] = None
    sentiment: SentimentBreakdown
    topOpportunity: Optional[OpportunityScoreItem] = None
    emergingNeeds: List[EmergingNeedCluster] = Field(default_factory=list)
    productGaps: List[ProductGap] = Field(default_factory=list)
    reviews: List[ReviewRecord] = Field(default_factory=list)
    salesHistory: List[ForecastTimePoint] = Field(default_factory=list)
    uploadedFilesCount: int = 0


class DemandAnalysisResponse(BaseModel):
    hasData: bool
    category: str
    categoryLabel: str
    priceModifierPct: float
    discountModifierPct: float
    elasticityMultiplier: float
    predictedGrowthPct: Optional[float] = None
    historicalMonthCount: int = 0
    bestModelName: Optional[str] = None
    bestModelAccuracyPct: Optional[float] = None
    salesHistory: List[ForecastTimePoint] = Field(default_factory=list)
    metrics: List[ForecastModelMetric] = Field(default_factory=list)
    note: Optional[str] = None


class CustomerInsightsResponse(BaseModel):
    hasData: bool
    category: str
    categoryLabel: str
    sentiment: SentimentBreakdown
    aspectDistribution: List[AspectDistributionItem] = Field(default_factory=list)
    topNegativeAspect: Optional[AspectDistributionItem] = None
    emergingNeeds: List[EmergingNeedCluster] = Field(default_factory=list)
    reviews: List[ReviewRecord] = Field(default_factory=list)


class DataCollectionResponse(BaseModel):
    hasData: bool
    category: str
    categoryLabel: str
    products: List[ProductSpec] = Field(default_factory=list)
    reviews: List[ReviewRecord] = Field(default_factory=list)
    salesRecords: List[SalesRecord] = Field(default_factory=list)
    salesHistory: List[ForecastTimePoint] = Field(default_factory=list)
    uploadedFiles: List[UploadedFileMeta] = Field(default_factory=list)


class UploadDataResponse(BaseModel):
    ok: bool
    fileName: str
    datasetType: str
    rowsProcessed: int
    salesImported: int
    reviewsImported: int
    productsImported: int
    categoriesUpdated: List[str]
    primaryCategory: str
    detectedColumns: List[str]
    message: str


# --- AI Request / Response Models ---

class QueryRagRequest(BaseModel):
    query: str = Field(min_length=1, max_length=1000)
    category: str
    categoryKey: Optional[str] = None
    retrievedChunks: Optional[List[Dict[str, Any]]] = None
    opportunityContext: Optional[Dict[str, Any]] = None


class QueryRagResponse(BaseModel):
    answer: str
    modelUsed: str
    grounded: bool
    citationsUsed: int


class GenerateReportRequest(BaseModel):
    category: str
    categoryKey: Optional[str] = None
    opportunity: Optional[Dict[str, Any]] = None
    modelMetrics: Optional[List[Dict[str, Any]]] = None
    emergingNeeds: Optional[List[Dict[str, Any]]] = None
    productGaps: Optional[List[Dict[str, Any]]] = None


class AgentRunRequest(BaseModel):
    agentId: str
    agentName: str
    categoryKey: Optional[str] = None
    context: Optional[Dict[str, Any]] = None


class AgentRunResponse(BaseModel):
    agentId: str
    thoughtProcess: List[str]
    outputSummary: str
    executedAt: str
    modelUsed: str
