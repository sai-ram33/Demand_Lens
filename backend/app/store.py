from __future__ import annotations

import hashlib
import re
import secrets
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from .models import UserProfile


def _hash_password(password: str) -> str:
    return hashlib.sha256(f"demandlens-salt::{password}".encode("utf-8")).hexdigest()


# Standard 14 category definitions (labels only — zero mock data!)
DEFAULT_CATEGORIES: Dict[str, Dict[str, str]] = {
    "laptops": {"label": "Laptops & Ultrabooks", "icon": "Laptop"},
    "smartphones": {"label": "Mobile & Smartphones", "icon": "Smartphone"},
    "audio": {"label": "Audio & Wireless Earbuds", "icon": "Headphones"},
    "wearables": {"label": "Smart Wearables & Bands", "icon": "Watch"},
    "appliances": {"label": "Home & Kitchen Appliances", "icon": "Refrigerator"},
    "fashion": {"label": "Fashion & Apparel", "icon": "Shirt"},
    "footwear": {"label": "Footwear & Sneakers", "icon": "Footprints"},
    "beauty": {"label": "Beauty & Personal Care", "icon": "Sparkles"},
    "furniture": {"label": "Home & Furniture", "icon": "Armchair"},
    "grocery": {"label": "Grocery & Gourmet", "icon": "ShoppingBasket"},
    "sports": {"label": "Sports & Fitness", "icon": "Dumbbell"},
    "toys": {"label": "Toys, Kids & Baby", "icon": "Baby"},
    "books": {"label": "Books & Stationery", "icon": "BookOpen"},
    "automotive": {"label": "Automotive & Accessories", "icon": "Car"},
}

CATEGORY_ALIAS_KEYWORDS: Dict[str, List[str]] = {
    "laptops": ["laptop", "ultrabook", "notebook", "macbook", "pc", "computer"],
    "smartphones": ["smartphone", "phone", "mobile", "iphone", "android", "cell"],
    "audio": ["audio", "earbud", "headphone", "earphone", "speaker", "tws", "headset"],
    "wearables": ["wearable", "smartwatch", "watch", "fitness band", "tracker"],
    "appliances": ["appliance", "kitchen", "air fryer", "purifier", "mixer", "blender", "vacuum", "fridge"],
    "fashion": ["fashion", "apparel", "clothing", "shirt", "pant", "chino", "hoodie", "dress", "wear"],
    "footwear": ["footwear", "shoe", "sneaker", "boot", "sandal", "runner"],
    "beauty": ["beauty", "skincare", "serum", "cosmetic", "makeup", "hair", "personal care", "lotion"],
    "furniture": ["furniture", "chair", "desk", "table", "sofa", "bed", "shelf"],
    "grocery": ["grocery", "gourmet", "food", "protein", "snack", "beverage", "coffee", "tea", "shake"],
    "sports": ["sport", "fitness", "yoga", "gym", "workout", "mat", "dumbbell"],
    "toys": ["toy", "kid", "baby", "stem", "game", "puzzle"],
    "books": ["book", "stationery", "planner", "notebook", "pen", "journal"],
    "automotive": ["auto", "car", "dash cam", "vehicle", "motor", "tire"],
}


def slugify_category(raw: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", raw.lower().strip()).strip("-")
    return slug or "general"


class InMemoryStore:
    """In-memory state store (no database). Starts COMPLETELY EMPTY of analytics data."""

    def __init__(self) -> None:
        self.users: Dict[str, Dict[str, Any]] = {}
        self.sessions: Dict[str, UserProfile] = {}
        self.categories: Dict[str, Dict[str, str]] = {}
        self.products: List[Dict[str, Any]] = []
        self.reviews: List[Dict[str, Any]] = []
        self.sales_records: List[Dict[str, Any]] = []
        self.uploaded_files: List[Dict[str, Any]] = []
        self.agent_logs: Dict[str, Dict[str, Any]] = {}
        self.reset_all()

    def reset_all(self) -> None:
        self.users = {
            "sravani.kallepalli@sasi.ac.in": {
                "uid": "user-demo-sravani",
                "email": "sravani.kallepalli@sasi.ac.in",
                "displayName": "sravani kallepalli",
                "passwordHash": _hash_password("demandlens123"),
                "photoURL": None,
                "authProvider": "password",
                "createdAt": datetime.now(timezone.utc).isoformat(),
            },
            "analyst@demandlens.ai": {
                "uid": "user-demo-analyst",
                "email": "analyst@demandlens.ai",
                "displayName": "Product Analyst",
                "passwordHash": _hash_password("analyst123"),
                "photoURL": None,
                "authProvider": "password",
                "createdAt": datetime.now(timezone.utc).isoformat(),
            },
        }
        self.clear_dataset()

    def clear_dataset(self) -> None:
        """Clear all uploaded analytics data — leaves zero mock or stale records."""
        self.categories = {k: dict(v) for k, v in DEFAULT_CATEGORIES.items()}
        self.products = []
        self.reviews = []
        self.sales_records = []
        self.uploaded_files = []
        self.agent_logs = {}

    def resolve_or_create_category(self, raw_category: Optional[str], fallback: str = "laptops") -> str:
        """Match an uploaded category string to one of the 14 keys, or register it dynamically."""
        if not raw_category or not raw_category.strip():
            return fallback if fallback != "auto" else "laptops"

        cleaned = raw_category.strip()
        lowered = cleaned.lower()

        if lowered in self.categories:
            return lowered

        # Exact label match
        for key, meta in self.categories.items():
            if meta["label"].lower() == lowered:
                return key

        # Keyword alias match
        for key, aliases in CATEGORY_ALIAS_KEYWORDS.items():
            if any(alias in lowered for alias in aliases):
                return key

        # Dynamically register custom category from the user's real file
        slug = slugify_category(cleaned)
        if slug not in self.categories:
            self.categories[slug] = {"label": cleaned.title()[:60], "icon": "Package"}
        return slug

    def get_category_label(self, key: str) -> str:
        if key in self.categories:
            return self.categories[key]["label"]
        return key.replace("-", " ").title()

    def total_records(self) -> int:
        return len(self.products) + len(self.reviews) + len(self.sales_records)

    # --- Auth Helpers ---

    def create_session(self, user_record: Dict[str, Any]) -> str:
        token = secrets.token_urlsafe(32)
        self.sessions[token] = UserProfile(
            uid=user_record["uid"],
            email=user_record["email"],
            displayName=user_record["displayName"],
            photoURL=user_record.get("photoURL"),
            authProvider=user_record.get("authProvider", "password"),
        )
        return token

    def verify_password(self, email: str, password: str) -> Optional[Dict[str, Any]]:
        record = self.users.get(email.lower().strip())
        if not record:
            return None
        if record["passwordHash"] == _hash_password(password):
            return record
        return None

    def register_user(self, full_name: str, email: str, password: str) -> Dict[str, Any]:
        normalized = email.lower().strip()
        record = {
            "uid": f"user-{secrets.token_hex(6)}",
            "email": normalized,
            "displayName": full_name.strip()[:120] or normalized.split("@")[0],
            "passwordHash": _hash_password(password),
            "photoURL": None,
            "authProvider": "password",
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        self.users[normalized] = record
        return record

    def upsert_google_user(self, email: Optional[str], display_name: Optional[str]) -> Dict[str, Any]:
        normalized = (email or "sravani.kallepalli@sasi.ac.in").lower().strip()
        existing = self.users.get(normalized)
        if existing:
            if display_name and display_name.strip():
                existing["displayName"] = display_name.strip()[:120]
            return existing
        record = {
            "uid": f"google-{secrets.token_hex(6)}",
            "email": normalized,
            "displayName": (display_name or normalized.split("@")[0]).strip()[:120],
            "passwordHash": _hash_password(secrets.token_hex(16)),
            "photoURL": None,
            "authProvider": "google.com",
            "createdAt": datetime.now(timezone.utc).isoformat(),
        }
        self.users[normalized] = record
        return record


store = InMemoryStore()
