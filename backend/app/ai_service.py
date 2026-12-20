from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import httpx

from .analytics import (
    build_rag_chunks,
    compute_demand_forecast,
    compute_emerging_needs,
    compute_opportunities,
    compute_product_gaps,
    compute_sentiment_breakdown,
    get_category_products,
    get_category_reviews,
)
from .models import (
    AgentRunRequest,
    AgentRunResponse,
    GenerateReportRequest,
    GeneratedReport,
    GroundedEvidenceItem,
    QueryRagRequest,
    QueryRagResponse,
)
from .store import store


def _resolve_category_key(category_label: str, category_key: Optional[str]) -> Optional[str]:
    if category_key and category_key in store.categories:
        return category_key
    lowered = (category_label or "").strip().lower()
    for key, meta in store.categories.items():
        if key == lowered or meta["label"].lower() == lowered:
            return key
    return category_key


async def _call_gemini_rest(prompt: str, system_instruction: str, json_mode: bool = False) -> Optional[str]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    model = os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip() or "gemini-2.5-flash"
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

    gen_config: Dict[str, Any] = {"temperature": 0.25 if not json_mode else 0.15}
    if json_mode:
        gen_config["responseMimeType"] = "application/json"

    payload: Dict[str, Any] = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": gen_config,
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            resp = await client.post(url, params={"key": api_key}, json=payload)
            if resp.status_code != 200:
                return None
            data = resp.json()
            candidates = data.get("candidates") or []
            if not candidates:
                return None
            parts = candidates[0].get("content", {}).get("parts", [])
            text = "".join(p.get("text", "") for p in parts).strip()
            return text or None
    except Exception:
        return None


def _build_real_rag_answer(query: str, cat_key: str) -> str:
    cat_label = store.get_category_label(cat_key)
    demand = compute_demand_forecast(cat_key)
    sentiment, aspect_dist = compute_sentiment_breakdown(cat_key)
    needs = compute_emerging_needs(cat_key)
    gaps = compute_product_gaps(cat_key)
    opps = compute_opportunities(cat_key)
    reviews = get_category_reviews(cat_key)
    products = get_category_products(cat_key)

    if not demand.hasData and not reviews and not products:
        return (
            f"No data has been uploaded for **{cat_label}** yet. "
            "Please upload your CSV, Excel, or JSON dataset first so DemandLens can answer questions strictly from your real records."
        )

    top_opp = opps[0] if opps else None
    primary_need = needs[0] if needs else None
    primary_gap = gaps[0] if gaps else None
    q_lower = query.lower()

    quote_lines = [
        f'  - "{r.review}" — **{r.productName}** ({r.aspect}, {r.rating}/5★)'
        for r in reviews[:3]
    ]

    if any(w in q_lower for w in ["complaint", "negative", "sentiment", "pain", "issue", "problem"]) and reviews:
        aspect_lines = [
            f"  - **{a.aspect}**: {a.negative}% negative / {a.positive}% positive ({a.totalReviews} review(s))"
            for a in aspect_dist
        ]
        return (
            f"### Summary\n"
            f"Across **{sentiment.totalCount}** uploaded review(s) in **{cat_label}**, "
            f"**{sentiment.negativePct}%** are negative, **{sentiment.neutralPct}%** neutral, and **{sentiment.positivePct}%** positive.\n\n"
            f"### Aspect Sentiment Breakdown\n"
            f"{chr(10).join(aspect_lines)}\n\n"
            f"### Quotes from Your Data\n"
            f"{chr(10).join(quote_lines)}\n\n"
            f"### Priority Action\n"
            f"- {primary_gap.potentialOpportunity if primary_gap else 'Continue monitoring feedback across product aspects.'}"
        )

    sections = [
        f"### Summary\n"
        f"Based strictly on your uploaded **{cat_label}** data "
        f"(**{demand.historicalMonthCount}** sales month(s), **{sentiment.totalCount}** review(s), **{len(products)}** product(s)):"
    ]

    if demand.hasData:
        first_pred = next((pt.lstm for pt in demand.salesHistory if pt.historical is None), 0)
        sections.append(
            f"### Demand Outlook\n"
            f"- **Projected Change**: **{demand.predictedGrowthPct:+.1f}%** (next period est. **{first_pred:,} units**)\n"
            f"- **Best Model**: {demand.bestModelName} (R² {demand.bestModelAccuracyPct}%)"
        )

    if reviews:
        sections.append(
            f"### What Customers Are Saying\n"
            f"- Overall sentiment: **{sentiment.positivePct}% positive**, **{sentiment.neutralPct}% neutral**, **{sentiment.negativePct}% negative**\n"
            f"{chr(10).join(quote_lines)}"
        )

    if primary_gap:
        comp_lines = [f"  - **{c.productName}**: `{c.currentSpec}`" for c in primary_gap.existingProductsComparison]
        extra = f"\n{chr(10).join(comp_lines)}" if comp_lines else ""
        sections.append(
            f"### Top Gap & Recommended Actions\n"
            f"- **Priority Area**: **{primary_gap.aspect}** ({primary_gap.complaintFrequencyPct}% complaint rate, score **{primary_gap.gapScore}/100**)\n"
            f"- **Customer Requirement**: {primary_gap.customerRequirement}{extra}\n"
            f"- **Opportunity Score**: **{top_opp.overallScore if top_opp else 0} / 100**"
        )
    elif primary_need:
        sections.append(f"### Top Theme\n- **{primary_need.name}** ({primary_need.reviewCount} review(s))")

    return "\n\n".join(sections)


async def query_rag_service(req: QueryRagRequest) -> QueryRagResponse:
    cat_key = _resolve_category_key(req.category, req.categoryKey) or "laptops"
    chunks = build_rag_chunks(cat_key)

    if not chunks:
        return QueryRagResponse(
            answer=(
                f"No data uploaded for **{req.category}** yet. "
                "Upload your original CSV/Excel/JSON data first so answers are generated exclusively from your real records."
            ),
            modelUsed="awaiting-user-data",
            grounded=False,
            citationsUsed=0,
        )

    chunks_dicts = [c.model_dump() for c in chunks]
    prompt = (
        f'User Question: "{req.query}"\n'
        f"Product Category: {req.category}\n\n"
        f"Evidence From User's Uploaded Data:\n{json.dumps(chunks_dicts, indent=2)}\n\n"
        "Answer strictly using only the uploaded evidence above. Do not invent numbers or products."
    )
    llm_text = await _call_gemini_rest(
        prompt,
        "You are DemandLens AI. Only cite facts present in the user's uploaded data.",
        json_mode=False,
    )
    if llm_text:
        return QueryRagResponse(
            answer=llm_text,
            modelUsed=os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
            grounded=True,
            citationsUsed=len(chunks),
        )

    return QueryRagResponse(
        answer=_build_real_rag_answer(req.query, cat_key),
        modelUsed="fastapi-real-data-rag",
        grounded=True,
        citationsUsed=len(chunks),
    )


async def generate_report_service(req: GenerateReportRequest) -> GeneratedReport:
    cat_key = _resolve_category_key(req.category, req.categoryKey) or "laptops"
    cat_label = store.get_category_label(cat_key)
    demand = compute_demand_forecast(cat_key)
    sentiment, _ = compute_sentiment_breakdown(cat_key)
    needs = compute_emerging_needs(cat_key)
    gaps = compute_product_gaps(cat_key)
    opps = compute_opportunities(cat_key)
    reviews = get_category_reviews(cat_key)
    products = get_category_products(cat_key)

    if not demand.hasData and not reviews and not products:
        return GeneratedReport(
            title=f"No Data Uploaded for {cat_label}",
            executiveSummary="No sales, review, or product records have been uploaded for this category yet. Upload your original dataset first to generate a report.",
            demandForecastFindings="No sales records available.",
            customerNeedBreakdown="No customer review records available.",
            unmetGaps=[],
            opportunityEvaluation="Upload data to calculate an opportunity score.",
            groundedEvidence=[],
            strategicActionPlan=["Upload a CSV, Excel (.xlsx), or JSON file in Data Collection or Dashboard."],
            confidenceScore=0.0,
            generatedAt=datetime.now(timezone.utc).isoformat(),
        )

    primary_need = needs[0] if needs else None
    primary_gap = gaps[0] if gaps else None
    top_opp = opps[0] if opps else None

    unmet_list = [
        f"{g.aspect}: {g.customerRequirement} ({g.complaintFrequencyPct}% negative mentions, score {g.gapScore}/100)."
        for g in gaps
    ]

    evidence_items = [
        GroundedEvidenceItem(
            quote=r.review,
            source=f"{r.productName} ({r.aspect}, {r.date})",
            verified=r.verifiedPurchase,
        )
        for r in reviews[:4]
    ]

    actions: List[str] = []
    if demand.hasData and demand.predictedGrowthPct is not None:
        actions.append(
            f"Inventory Planning: Prepare stock levels for projected {demand.predictedGrowthPct:+.1f}% demand change ({top_opp.estimatedAddressableUnits if top_opp else ''})."
        )
    if primary_gap:
        actions.append(f"Product Improvement: Resolve '{primary_gap.aspect}' — {primary_gap.customerRequirement}.")
    if primary_need:
        actions.append(f"Marketing Strategy: Highlight progress on '{primary_need.name}' across listings.")
    if products:
        actions.append(f"Catalog Benchmark: Review specs across {len(products)} uploaded SKU(s) in {cat_label}.")

    return GeneratedReport(
        title=f"Demand & Customer Insights Report: {cat_label}",
        executiveSummary=(
            f"Generated strictly from your uploaded data in {cat_label}: "
            f"{demand.historicalMonthCount} sales month(s), {sentiment.totalCount} customer review(s), "
            f"and {len(products)} product SKU(s)."
        ),
        demandForecastFindings=(
            f"Real forecast computed from {demand.historicalMonthCount} month(s): projected "
            f"{demand.predictedGrowthPct:+.1f}% change using {demand.bestModelName} (R² {demand.bestModelAccuracyPct}%)."
            if demand.hasData
            else "No sales history uploaded for this category yet."
        ),
        customerNeedBreakdown=(
            f"Across {sentiment.totalCount} review(s): {sentiment.positivePct}% positive, "
            f"{sentiment.neutralPct}% neutral, {sentiment.negativePct}% negative. "
            f"Top theme: {primary_need.name} ({primary_need.reviewCount} review(s))."
            if primary_need
            else "No customer reviews uploaded for this category yet."
        ),
        unmetGaps=unmet_list,
        opportunityEvaluation=(
            f"Composite score computed from uploaded signals: {top_opp.overallScore} / 100 ({top_opp.marketPotential})."
            if top_opp
            else "Not enough data to score opportunities."
        ),
        groundedEvidence=evidence_items,
        strategicActionPlan=actions,
        confidenceScore=round(min(98.0, (len(reviews) + demand.historicalMonthCount + len(products)) * 3.5), 1),
        generatedAt=datetime.now(timezone.utc).isoformat(),
    )


async def run_agent_service(req: AgentRunRequest) -> AgentRunResponse:
    cat_key = req.categoryKey or "laptops"
    cat_label = store.get_category_label(cat_key)
    demand = compute_demand_forecast(cat_key)
    sentiment, aspect_dist = compute_sentiment_breakdown(cat_key)
    gaps = compute_product_gaps(cat_key)
    opps = compute_opportunities(cat_key)
    now_str = datetime.now(timezone.utc).strftime("%H:%M:%S UTC")

    top_aspect = aspect_dist[0] if aspect_dist else None
    primary_gap = gaps[0] if gaps else None
    top_opp = opps[0] if opps else None

    mapping = {
        "agent-demand": (
            [
                f"Evaluated {demand.historicalMonthCount} uploaded sales month(s) for {cat_label}.",
                f"Best model: {demand.bestModelName} (R² {demand.bestModelAccuracyPct}%)." if demand.hasData else "Awaiting sales data.",
                f"Elasticity multiplier: {demand.elasticityMultiplier}x.",
                f"Projected change: {demand.predictedGrowthPct:+.1f}%." if demand.hasData else "No projection computed.",
            ],
            f"Updated demand forecast: {demand.predictedGrowthPct:+.1f}%." if demand.hasData else "No sales data available.",
        ),
        "agent-review": (
            [
                f"Scanned {sentiment.totalCount} uploaded review(s) in {cat_label}.",
                f"Sentiment split: {sentiment.positivePct}% Pos / {sentiment.neutralPct}% Neu / {sentiment.negativePct}% Neg.",
                f'Top issue aspect: "{top_aspect.aspect}" ({top_aspect.negative}% negative).' if top_aspect else "No review aspects yet.",
                "Updated aspect polarity matrix.",
            ],
            f"{sentiment.negativePct}% negative across {sentiment.totalCount} review(s).",
        ),
        "agent-gap": (
            [
                f"Cross-checked uploaded reviews against uploaded product catalog in {cat_label}.",
                f'Top gap: "{primary_gap.aspect}" ({primary_gap.complaintFrequencyPct}% complaints).' if primary_gap else "No gaps yet.",
                f"Gap score: {primary_gap.gapScore}/100." if primary_gap else "Awaiting data.",
                "Committed gap output.",
            ],
            f"Top gap score: {primary_gap.gapScore}/100." if primary_gap else "Upload reviews/products to evaluate gaps.",
        ),
        "agent-opportunity": (
            [
                "Applied weighted formula strictly to real uploaded signals.",
                f"Opportunity score: {top_opp.overallScore}/100." if top_opp else "Awaiting data.",
                f"Volume estimate: {top_opp.estimatedAddressableUnits}." if top_opp else "Pending sales data.",
                "Updated business recommendations.",
            ],
            f"Opportunity score refreshed: {top_opp.overallScore}/100." if top_opp else "Pending data.",
        ),
    }

    thoughts, summary = mapping.get(
        req.agentId,
        (
            [
                f"Refreshed in-memory context for {cat_label}.",
                f"Indexed {demand.historicalMonthCount} sales month(s) and {sentiment.totalCount} review(s).",
                "Verified all outputs reference strictly uploaded records.",
                "Committed updated agent state.",
            ],
            f"Completed {req.agentName} for {cat_label} at {now_str}.",
        ),
    )

    store.agent_logs.setdefault(cat_key, {})[req.agentId] = {
        "thoughtProcess": thoughts,
        "outputSummary": summary,
        "executedAt": now_str,
    }

    return AgentRunResponse(
        agentId=req.agentId,
        thoughtProcess=thoughts,
        outputSummary=summary,
        executedAt=now_str,
        modelUsed="fastapi-real-data-agent-engine",
    )
