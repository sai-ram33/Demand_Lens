from __future__ import annotations

import csv
import io
import json
import re
import secrets
from collections import Counter
from datetime import date, datetime, timezone
from typing import Any, Dict, List, Literal, Optional, Tuple

from fastapi import APIRouter, File, Form, HTTPException, UploadFile
from fastapi.responses import PlainTextResponse

from ..analytics import (
    extract_requirement_and_issue,
    get_data_collection,
    infer_aspect_from_text,
    infer_need_type_from_text,
    infer_sentiment_from_text,
    parse_date_to_year_month,
)
from ..models import (
    AddProductRequest,
    AddReviewRequest,
    AddSalesPointRequest,
    DataCollectionResponse,
    PasteCsvRequest,
    ProductSpec,
    ReviewRecord,
    UploadDataResponse,
)
from ..store import store

router = APIRouter(prefix="/api/data", tags=["Data Collection"])


def _norm_key(col: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", str(col).lower().strip())


def _pick_value(norm_row: Dict[str, Any], aliases: List[str]) -> Optional[str]:
    for alias in aliases:
        nk = _norm_key(alias)
        if nk in norm_row:
            val = norm_row[nk]
            if val is not None and str(val).strip() != "" and str(val).strip().lower() != "nan":
                return str(val).strip()
    return None


def _parse_number(raw: Optional[str]) -> Optional[float]:
    if raw is None:
        return None
    cleaned = re.sub(r"[^\d.\-]", "", str(raw))
    if not cleaned:
        return None
    try:
        return float(cleaned)
    except ValueError:
        return None


def _read_rows_from_bytes(file_name: str, raw_bytes: bytes) -> Tuple[List[str], List[Dict[str, Any]]]:
    lower = file_name.lower()
    if lower.endswith(".xlsx"):
        import openpyxl

        wb = openpyxl.load_workbook(io.BytesIO(raw_bytes), read_only=True, data_only=True)
        ws = wb.active
        all_rows = list(ws.iter_rows(values_only=True))
        wb.close()
        if not all_rows:
            return [], []
        columns = [str(c).strip() if c is not None else f"col_{idx}" for idx, c in enumerate(all_rows[0])]
        rows: List[Dict[str, Any]] = []
        for r in all_rows[1:]:
            if not any(v is not None and str(v).strip() != "" for v in r):
                continue
            rows.append({columns[idx]: r[idx] if idx < len(r) else None for idx in range(len(columns))})
        return columns, rows

    if lower.endswith(".xls"):
        import xlrd

        book = xlrd.open_workbook(file_contents=raw_bytes)
        sheet = book.sheet_by_index(0)
        if sheet.nrows == 0:
            return [], []
        columns = [str(sheet.cell_value(0, c)).strip() for c in range(sheet.ncols)]
        rows = []
        for r_idx in range(1, sheet.nrows):
            vals = [sheet.cell_value(r_idx, c) for c in range(sheet.ncols)]
            if not any(str(v).strip() != "" for v in vals):
                continue
            rows.append({columns[c]: vals[c] for c in range(len(columns))})
        return columns, rows

    if lower.endswith(".json"):
        text = raw_bytes.decode("utf-8-sig", errors="replace")
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            for key in ("data", "records", "rows", "items", "reviews", "sales", "products"):
                if isinstance(parsed.get(key), list):
                    parsed = parsed[key]
                    break
            else:
                parsed = [parsed]
        if not isinstance(parsed, list) or not parsed:
            raise HTTPException(status_code=400, detail="JSON file must contain a non-empty array of records.")
        columns = list(parsed[0].keys()) if isinstance(parsed[0], dict) else []
        return columns, parsed

    # Default: CSV / TSV
    try:
        text = raw_bytes.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw_bytes.decode("latin-1")

    sample = text[:2048]
    delimiter = "\t" if sample.count("\t") > sample.count(",") else ","
    reader = csv.DictReader(io.StringIO(text), delimiter=delimiter)
    columns = [c for c in (reader.fieldnames or []) if c]
    rows = [dict(r) for r in reader if any(v and str(v).strip() for v in r.values())]
    return columns, rows


def _ingest_rows(
    file_name: str,
    columns: List[str],
    rows: List[Dict[str, Any]],
    dataset_type: Literal["auto", "sales", "reviews", "products"],
    target_category: str,
) -> UploadDataResponse:
    if not rows:
        raise HTTPException(status_code=400, detail="The uploaded data contains no rows.")

    norm_cols = {_norm_key(c) for c in columns}

    # Column aliases covering common real-world e-commerce datasets
    cat_aliases = ["category", "product_category", "main_category", "sub_category", "cat", "department"]
    prod_aliases = ["productname", "product_name", "product", "title", "item_name", "item", "sku_name", "name"]
    brand_aliases = ["brand", "manufacturer", "vendor", "seller", "company"]
    price_aliases = ["price", "unit_price", "selling_price", "discounted_price", "actual_price", "amount", "mrp", "cost"]
    discount_aliases = ["discount", "discount_pct", "discount_percentage", "promo", "offer"]
    revenue_aliases = ["revenue", "total_sales", "total", "gross_sales", "sales_amount"]
    units_aliases = ["unitssold", "units_sold", "units", "quantity", "qty", "volume", "sold", "orders", "sales"]
    date_aliases = ["month", "date", "order_date", "review_date", "sale_date", "period", "timestamp", "year_month"]
    review_aliases = ["review", "review_text", "review_content", "comment", "comments", "feedback", "text", "body", "review_title"]
    rating_aliases = ["rating", "stars", "star_rating", "score", "overall", "rate"]
    sentiment_aliases = ["sentiment", "polarity", "label"]
    aspect_aliases = ["aspect", "feature", "topic", "attribute", "issue_area"]
    req_aliases = ["customerrequirement", "customer_requirement", "requirement", "need", "requested_feature", "suggestion"]
    issue_aliases = ["currentissue", "current_issue", "issue", "complaint", "problem"]
    need_type_aliases = ["needtype", "need_type"]
    verified_aliases = ["verifiedpurchase", "verified_purchase", "verified", "is_verified"]

    has_sales_cols = any(_norm_key(a) in norm_cols for a in units_aliases)
    has_review_cols = any(_norm_key(a) in norm_cols for a in review_aliases)
    has_product_cols = any(_norm_key(a) in norm_cols for a in prod_aliases) and any(
        _norm_key(a) in norm_cols for a in price_aliases + brand_aliases
    )

    want_sales = dataset_type == "sales" or (dataset_type == "auto" and has_sales_cols)
    want_reviews = dataset_type == "reviews" or (dataset_type == "auto" and has_review_cols)
    want_products = dataset_type == "products" or (dataset_type == "auto" and (has_product_cols or (not want_sales and not want_reviews)))

    sales_imported = 0
    reviews_imported = 0
    products_imported = 0
    seen_products: set[Tuple[str, str]] = {(p["category"], p["name"].lower()) for p in store.products}
    cat_counter: Counter[str] = Counter()

    reserved_spec_keys = {
        _norm_key(a)
        for a in (
            ["id", "productid", "product_id", "reviewid", "review_id", "index"]
            + cat_aliases
            + prod_aliases
            + brand_aliases
            + price_aliases
            + discount_aliases
            + revenue_aliases
            + units_aliases
            + date_aliases
            + review_aliases
            + rating_aliases
            + sentiment_aliases
            + aspect_aliases
            + req_aliases
            + issue_aliases
            + need_type_aliases
            + verified_aliases
        )
    }

    for row in rows:
        norm_row = {_norm_key(k): v for k, v in row.items() if k is not None}
        raw_cat = _pick_value(norm_row, cat_aliases)
        row_cat = (
            store.resolve_or_create_category(raw_cat, fallback="laptops")
            if target_category == "auto"
            else store.resolve_or_create_category(target_category, fallback=target_category)
        )
        prod_name = _pick_value(norm_row, prod_aliases)
        raw_date = _pick_value(norm_row, date_aliases)
        raw_price = _parse_number(_pick_value(norm_row, price_aliases))
        raw_discount = _parse_number(_pick_value(norm_row, discount_aliases)) or 0.0
        raw_revenue = _parse_number(_pick_value(norm_row, revenue_aliases))

        # 1. Sales record ingestion
        if want_sales:
            raw_units = _parse_number(_pick_value(norm_row, units_aliases))
            if raw_units is not None and raw_units >= 0:
                _, _, month_label = parse_date_to_year_month(raw_date)
                units_int = max(0, round(raw_units))
                rev_val = raw_revenue if raw_revenue is not None else (units_int * raw_price if raw_price else None)
                store.sales_records.append(
                    {
                        "id": f"sale-{secrets.token_hex(4)}",
                        "category": row_cat,
                        "productName": prod_name,
                        "month": month_label,
                        "unitsSold": units_int,
                        "price": round(raw_price, 2) if raw_price is not None else None,
                        "discount": round(raw_discount, 2),
                        "revenue": round(rev_val, 2) if rev_val is not None else None,
                    }
                )
                sales_imported += 1
                cat_counter[row_cat] += 1

        # 2. Review record ingestion
        if want_reviews:
            rev_text = _pick_value(norm_row, review_aliases)
            if rev_text:
                raw_rating = _parse_number(_pick_value(norm_row, rating_aliases))
                rating = max(1, min(5, round(raw_rating))) if raw_rating is not None else 3
                raw_sent = (_pick_value(norm_row, sentiment_aliases) or "").lower()
                if raw_sent in ("positive", "pos", "good", "1"):
                    sentiment = "positive"
                elif raw_sent in ("negative", "neg", "bad", "-1"):
                    sentiment = "negative"
                elif raw_sent in ("neutral", "neu", "0"):
                    sentiment = "neutral"
                else:
                    sentiment = infer_sentiment_from_text(rev_text, round(raw_rating) if raw_rating is not None else None)

                aspect = _pick_value(norm_row, aspect_aliases) or infer_aspect_from_text(rev_text)
                auto_issue, auto_req = extract_requirement_and_issue(rev_text, aspect, sentiment)
                issue = _pick_value(norm_row, issue_aliases) or auto_issue
                req_text = _pick_value(norm_row, req_aliases) or auto_req
                need_type = _pick_value(norm_row, need_type_aliases) or infer_need_type_from_text(rev_text, aspect)
                if need_type not in ("Performance", "Usability", "Ergonomics", "Reliability", "Value"):
                    need_type = infer_need_type_from_text(rev_text, aspect)

                verified_raw = (_pick_value(norm_row, verified_aliases) or "true").lower()
                verified = verified_raw in ("true", "1", "yes", "y", "verified")
                rev_date = raw_date or date.today().isoformat()

                store.reviews.insert(
                    0,
                    {
                        "id": f"rev-{secrets.token_hex(4)}",
                        "productId": _pick_value(norm_row, ["productid", "product_id"]) or f"prod-{secrets.token_hex(3)}",
                        "productName": prod_name or store.get_category_label(row_cat),
                        "category": row_cat,
                        "review": rev_text,
                        "rating": rating,
                        "date": str(rev_date)[:20],
                        "verifiedPurchase": verified,
                        "aspect": aspect,
                        "sentiment": sentiment,
                        "currentIssue": issue,
                        "customerRequirement": req_text,
                        "needType": need_type,
                    },
                )
                reviews_imported += 1
                cat_counter[row_cat] += 1

        # 3. Product catalog ingestion (deduplicated per category + name)
        if want_products and prod_name:
            dedup_key = (row_cat, prod_name.lower())
            if dedup_key not in seen_products:
                brand = _pick_value(norm_row, brand_aliases) or "Unspecified"
                specs = {
                    str(k).strip(): str(v).strip()
                    for k, v in row.items()
                    if k is not None
                    and _norm_key(str(k)) not in reserved_spec_keys
                    and v is not None
                    and str(v).strip() != ""
                    and str(v).strip().lower() != "nan"
                }
                store.products.append(
                    {
                        "id": f"prod-{secrets.token_hex(4)}",
                        "name": prod_name,
                        "brand": brand,
                        "category": row_cat,
                        "price": round(raw_price, 2) if raw_price is not None and raw_price > 0 else 0.0,
                        "features": dict(specs),
                        "specs": specs,
                    }
                )
                seen_products.add(dedup_key)
                products_imported += 1
                cat_counter[row_cat] += 1

    total_imported = sales_imported + reviews_imported + products_imported
    if total_imported == 0:
        raise HTTPException(
            status_code=400,
            detail=(
                f"Could not detect matching sales, review, or product columns in '{file_name}'. "
                f"Found columns: {', '.join(columns[:12])}. Download a sample CSV header template to check expected names."
            ),
        )

    categories_updated = [k for k, _ in cat_counter.most_common()]
    primary_category = categories_updated[0] if categories_updated else "laptops"

    store.uploaded_files.insert(
        0,
        {
            "id": f"file-{secrets.token_hex(4)}",
            "fileName": file_name,
            "datasetType": dataset_type,
            "rowsProcessed": len(rows),
            "salesImported": sales_imported,
            "reviewsImported": reviews_imported,
            "productsImported": products_imported,
            "categoriesUpdated": categories_updated,
            "detectedColumns": columns[:20],
            "uploadedAt": datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        },
    )

    parts = []
    if sales_imported:
        parts.append(f"{sales_imported} sales record(s)")
    if reviews_imported:
        parts.append(f"{reviews_imported} review(s)")
    if products_imported:
        parts.append(f"{products_imported} product(s)")

    return UploadDataResponse(
        ok=True,
        fileName=file_name,
        datasetType=dataset_type,
        rowsProcessed=len(rows),
        salesImported=sales_imported,
        reviewsImported=reviews_imported,
        productsImported=products_imported,
        categoriesUpdated=categories_updated,
        primaryCategory=primary_category,
        detectedColumns=columns[:20],
        message=f"Uploaded '{file_name}': imported {', '.join(parts)} into {len(categories_updated)} category(ies).",
    )


@router.get("/{category}", response_model=DataCollectionResponse)
def get_category_data(category: str) -> DataCollectionResponse:
    return get_data_collection(category)


@router.post("/reviews", response_model=ReviewRecord)
def add_review(payload: AddReviewRequest) -> ReviewRecord:
    cat = store.resolve_or_create_category(payload.category)
    sentiment = payload.sentiment or infer_sentiment_from_text(payload.review, payload.rating)
    aspect = (payload.aspect or "").strip() or infer_aspect_from_text(payload.review)
    auto_issue, auto_req = extract_requirement_and_issue(payload.review, aspect, sentiment)
    issue = (payload.currentIssue or "").strip() or auto_issue
    req_text = (payload.customerRequirement or "").strip() or auto_req
    need_type = payload.needType or infer_need_type_from_text(payload.review, aspect)

    matched_product = next(
        (p for p in store.products if p["category"] == cat and p["name"].lower() == payload.productName.strip().lower()),
        None,
    )
    record = {
        "id": f"rev-{secrets.token_hex(4)}",
        "productId": matched_product["id"] if matched_product else f"prod-{secrets.token_hex(3)}",
        "productName": payload.productName.strip(),
        "category": cat,
        "review": payload.review.strip(),
        "rating": payload.rating,
        "date": (payload.date or date.today().isoformat()),
        "verifiedPurchase": payload.verifiedPurchase,
        "aspect": aspect,
        "sentiment": sentiment,
        "currentIssue": issue,
        "customerRequirement": req_text,
        "needType": need_type,
    }
    store.reviews.insert(0, record)
    return ReviewRecord(**record)


@router.post("/products", response_model=ProductSpec)
def add_product(payload: AddProductRequest) -> ProductSpec:
    cat = store.resolve_or_create_category(payload.category)
    specs = {k.strip(): v.strip() for k, v in payload.specs.items() if k.strip() and v.strip()}
    record = {
        "id": f"prod-{secrets.token_hex(4)}",
        "name": payload.name.strip(),
        "brand": payload.brand.strip(),
        "category": cat,
        "price": round(payload.price, 2),
        "features": dict(specs),
        "specs": specs,
    }
    store.products.append(record)
    return ProductSpec(**record)


@router.post("/sales")
def add_sales_point(payload: AddSalesPointRequest) -> dict:
    cat = store.resolve_or_create_category(payload.category)
    _, _, label = parse_date_to_year_month(payload.month)
    rev_val = payload.units * payload.price if payload.price else None
    store.sales_records.append(
        {
            "id": f"sale-{secrets.token_hex(4)}",
            "category": cat,
            "productName": payload.productName,
            "month": label,
            "unitsSold": payload.units,
            "price": payload.price,
            "discount": payload.discount or 0.0,
            "revenue": round(rev_val, 2) if rev_val is not None else None,
        }
    )
    return {"ok": True, "category": cat, "month": label, "units": payload.units}


@router.post("/upload-csv", response_model=UploadDataResponse)
async def upload_csv(
    dataset_type: Literal["auto", "sales", "reviews", "products"] = Form(default="auto"),
    category: str = Form(default="auto"),
    file: UploadFile = File(...),
) -> UploadDataResponse:
    if not file.filename:
        raise HTTPException(status_code=400, detail="Please choose a CSV, Excel (.xlsx/.xls), or JSON file.")
    raw_bytes = await file.read()
    if not raw_bytes:
        raise HTTPException(status_code=400, detail="The selected file is empty.")
    try:
        columns, rows = _read_rows_from_bytes(file.filename, raw_bytes)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse '{file.filename}': {exc}")
    return _ingest_rows(file.filename, columns, rows, dataset_type, category)


@router.post("/paste-csv", response_model=UploadDataResponse)
def paste_csv(payload: PasteCsvRequest) -> UploadDataResponse:
    raw_bytes = payload.csvText.encode("utf-8")
    try:
        columns, rows = _read_rows_from_bytes(payload.fileName or "pasted_data.csv", raw_bytes)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Failed to parse pasted CSV text: {exc}")
    return _ingest_rows(payload.fileName or "pasted_data.csv", columns, rows, payload.datasetType, payload.category)


@router.get("/sample-csv/{dataset_type}", response_class=PlainTextResponse)
def download_sample_csv(dataset_type: Literal["combined", "sales", "reviews", "products"]) -> str:
    if dataset_type == "combined":
        return "category,productName,brand,month,unitsSold,price,discount,rating,aspect,review\n"
    if dataset_type == "sales":
        return "month,unitsSold,price,discount,category,productName\n"
    if dataset_type == "reviews":
        return "category,productName,rating,aspect,sentiment,customerRequirement,date,review\n"
    return "category,name,brand,price,batteryLife,weight,display\n"


@router.post("/reset")
@router.post("/clear")
def clear_data() -> dict:
    store.clear_dataset()
    return {
        "ok": True,
        "message": "All uploaded data has been cleared. Upload your original dataset to generate new insights.",
    }
