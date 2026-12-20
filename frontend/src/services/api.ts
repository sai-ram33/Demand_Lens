import {
  AgentStep,
  AuthResponse,
  CategoryMeta,
  CustomerInsightsResponse,
  DashboardOverviewResponse,
  DataCollectionResponse,
  DemandAnalysisResponse,
  GeneratedReport,
  NeedType,
  OpportunityScoreItem,
  ProductGap,
  ProductSpec,
  RAGChunk,
  ReviewRecord,
  SentimentType,
  UploadDataResponse,
  UserProfile,
} from '../types';

const TOKEN_STORAGE_KEY = 'demandlens_session_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail =
      (payload && (payload.detail || payload.error || payload.message)) ||
      `Request failed (${response.status})`;
    throw new Error(detail);
  }
  return payload as T;
}

export const api = {
  // Backend Health Check
  healthCheck(): Promise<{ status: string; backend: string; storage: string; hasGeminiKey: boolean }> {
    return requestJson('/api/health');
  },

  // Auth endpoints
  login(email: string, password: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
  },

  signup(fullName: string, email: string, password: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ fullName, email, password }),
    });
  },

  googleLogin(email?: string, displayName?: string): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify({ email, displayName }),
    });
  },

  forgotPassword(email: string): Promise<{ ok: boolean; message: string }> {
    return requestJson('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  getCurrentUser(): Promise<UserProfile> {
    return requestJson<UserProfile>('/api/auth/me');
  },

  logout(): Promise<{ ok: boolean; message: string }> {
    return requestJson('/api/auth/logout', { method: 'POST' });
  },

  // Dynamic Analytics endpoints
  getCategories(): Promise<CategoryMeta[]> {
    return requestJson<CategoryMeta[]>('/api/categories');
  },

  getDashboardOverview(category: string): Promise<DashboardOverviewResponse> {
    return requestJson<DashboardOverviewResponse>(`/api/dashboard/${encodeURIComponent(category)}`);
  },

  getDemandAnalysis(
    category: string,
    priceModifier = 0,
    discountModifier = 0
  ): Promise<DemandAnalysisResponse> {
    const params = new URLSearchParams({
      price_modifier: String(priceModifier),
      discount_modifier: String(discountModifier),
    });
    return requestJson<DemandAnalysisResponse>(
      `/api/demand/${encodeURIComponent(category)}?${params.toString()}`
    );
  },

  getCustomerInsights(category: string): Promise<CustomerInsightsResponse> {
    return requestJson<CustomerInsightsResponse>(`/api/insights/${encodeURIComponent(category)}`);
  },

  getProductGaps(category: string): Promise<ProductGap[]> {
    return requestJson<ProductGap[]>(`/api/gaps/${encodeURIComponent(category)}`);
  },

  getOpportunities(category: string): Promise<OpportunityScoreItem[]> {
    return requestJson<OpportunityScoreItem[]>(`/api/opportunities/${encodeURIComponent(category)}`);
  },

  getRagChunks(category: string): Promise<RAGChunk[]> {
    return requestJson<RAGChunk[]>(`/api/rag/${encodeURIComponent(category)}`);
  },

  getAgents(category: string): Promise<AgentStep[]> {
    return requestJson<AgentStep[]>(`/api/agents/${encodeURIComponent(category)}`);
  },

  // Data Collection & Real Uploads
  getDataCollection(category: string): Promise<DataCollectionResponse> {
    return requestJson<DataCollectionResponse>(`/api/data/${encodeURIComponent(category)}`);
  },

  uploadFile(
    file: File,
    datasetType: 'auto' | 'sales' | 'reviews' | 'products',
    category: string
  ): Promise<UploadDataResponse> {
    const form = new FormData();
    form.append('dataset_type', datasetType);
    form.append('category', category);
    form.append('file', file);
    return requestJson<UploadDataResponse>('/api/data/upload-csv', {
      method: 'POST',
      body: form,
    });
  },

  pasteCsv(payload: {
    datasetType: 'auto' | 'sales' | 'reviews' | 'products';
    category: string;
    csvText: string;
    fileName?: string;
  }): Promise<UploadDataResponse> {
    return requestJson<UploadDataResponse>('/api/data/paste-csv', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  addReview(payload: {
    category: string;
    productName: string;
    review: string;
    rating: number;
    aspect?: string;
    sentiment?: SentimentType;
    customerRequirement?: string;
    needType?: NeedType;
    verifiedPurchase: boolean;
    date?: string;
  }): Promise<ReviewRecord> {
    return requestJson<ReviewRecord>('/api/data/reviews', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  addProduct(payload: {
    category: string;
    name: string;
    brand: string;
    price: number;
    specs: Record<string, string>;
  }): Promise<ProductSpec> {
    return requestJson<ProductSpec>('/api/data/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  addSalesPoint(payload: {
    category: string;
    month: string;
    units: number;
    price?: number;
    discount?: number;
    productName?: string;
  }): Promise<{ ok: boolean; category: string; month: string; units: number }> {
    return requestJson('/api/data/sales', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  clearAllData(): Promise<{ ok: boolean; message: string }> {
    return requestJson('/api/data/clear', { method: 'POST' });
  },

  // AI & Report endpoints
  queryRag(payload: {
    query: string;
    category: string;
    categoryKey?: string;
    retrievedChunks?: RAGChunk[];
    opportunityContext?: OpportunityScoreItem | null;
  }): Promise<{ answer: string; modelUsed: string; grounded: boolean; citationsUsed: number }> {
    return requestJson('/api/ai/query-rag', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  generateReport(payload: {
    category: string;
    categoryKey?: string;
    opportunity?: OpportunityScoreItem | null;
    modelMetrics?: unknown[];
    emergingNeeds?: unknown[];
    productGaps?: unknown[];
  }): Promise<GeneratedReport> {
    return requestJson<GeneratedReport>('/api/ai/generate-report', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  runAgent(payload: {
    agentId: string;
    agentName: string;
    categoryKey: string;
  }): Promise<{
    agentId: string;
    thoughtProcess: string[];
    outputSummary: string;
    executedAt: string;
    modelUsed: string;
  }> {
    return requestJson('/api/ai/agent-run', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
