from __future__ import annotations

import os
from fastapi import APIRouter

from ..ai_service import generate_report_service, query_rag_service, run_agent_service
from ..models import (
    AgentRunRequest,
    AgentRunResponse,
    GenerateReportRequest,
    GeneratedReport,
    QueryRagRequest,
    QueryRagResponse,
)

router = APIRouter(tags=["AI & Reports"])


@router.post("/api/ai/query-rag", response_model=QueryRagResponse)
@router.post("/api/gemini/query-rag", response_model=QueryRagResponse)
async def query_rag(payload: QueryRagRequest) -> QueryRagResponse:
    return await query_rag_service(payload)


@router.post("/api/ai/generate-report", response_model=GeneratedReport)
@router.post("/api/gemini/generate-report", response_model=GeneratedReport)
async def generate_report(payload: GenerateReportRequest) -> GeneratedReport:
    return await generate_report_service(payload)


@router.post("/api/ai/agent-run", response_model=AgentRunResponse)
@router.post("/api/gemini/agent-run", response_model=AgentRunResponse)
async def agent_run(payload: AgentRunRequest) -> AgentRunResponse:
    return await run_agent_service(payload)


@router.get("/api/ai/status")
def ai_status() -> dict:
    has_key = bool(os.getenv("GEMINI_API_KEY", "").strip())
    return {
        "mode": "gemini-live" if has_key else "dynamic-local-rag",
        "hasGeminiKey": has_key,
        "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash") if has_key else "fastapi-dynamic-rag-engine",
    }
