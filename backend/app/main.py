from __future__ import annotations

import os
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import ai, analytics, auth, data

load_dotenv(Path(__file__).resolve().parent.parent / ".env")

app = FastAPI(
    title="DemandLens API — Product Demand & Customer Need Discovery",
    version="1.0.0",
    description="Dynamic in-memory FastAPI backend for demand forecasting, sentiment & need discovery, product gap analysis, opportunity scoring, and RAG insights.",
)

origins_raw = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
)
allowed_origins = [o.strip() for o in origins_raw.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(analytics.router)
app.include_router(data.router)
app.include_router(ai.router)


@app.get("/api/health")
def health_check() -> dict:
    return {
        "status": "ok",
        "backend": "fastapi",
        "storage": "in-memory (no database)",
        "hasGeminiKey": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
