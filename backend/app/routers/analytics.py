from __future__ import annotations

from typing import List
from fastapi import APIRouter, Query

from ..analytics import (
    build_agent_steps,
    build_rag_chunks,
    compute_demand_forecast,
    compute_opportunities,
    compute_product_gaps,
    get_categories_summary,
    get_customer_insights,
    get_dashboard_overview,
)
from ..models import (
    AgentStep,
    CategoryMeta,
    CustomerInsightsResponse,
    DashboardOverviewResponse,
    DemandAnalysisResponse,
    OpportunityScoreItem,
    ProductGap,
    RAGChunk,
)

router = APIRouter(prefix="/api", tags=["Analytics"])


@router.get("/categories", response_model=List[CategoryMeta])
def list_categories() -> List[CategoryMeta]:
    return get_categories_summary()


@router.get("/dashboard/{category}", response_model=DashboardOverviewResponse)
def dashboard_overview(category: str) -> DashboardOverviewResponse:
    return get_dashboard_overview(category)


@router.get("/demand/{category}", response_model=DemandAnalysisResponse)
def demand_analysis(
    category: str,
    price_modifier: float = Query(default=0.0, ge=-40.0, le=40.0),
    discount_modifier: float = Query(default=0.0, ge=0.0, le=50.0),
) -> DemandAnalysisResponse:
    return compute_demand_forecast(
        category,
        price_modifier_pct=price_modifier,
        discount_modifier_pct=discount_modifier,
    )


@router.get("/insights/{category}", response_model=CustomerInsightsResponse)
def customer_insights(category: str) -> CustomerInsightsResponse:
    return get_customer_insights(category)


@router.get("/gaps/{category}", response_model=List[ProductGap])
def product_gaps(category: str) -> List[ProductGap]:
    return compute_product_gaps(category)


@router.get("/opportunities/{category}", response_model=List[OpportunityScoreItem])
def opportunities(category: str) -> List[OpportunityScoreItem]:
    return compute_opportunities(category)


@router.get("/rag/{category}", response_model=List[RAGChunk])
def rag_chunks(category: str) -> List[RAGChunk]:
    return build_rag_chunks(category)


@router.get("/agents/{category}", response_model=List[AgentStep])
def agent_pipeline(category: str) -> List[AgentStep]:
    return build_agent_steps(category)
