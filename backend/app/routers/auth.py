from __future__ import annotations

from typing import Optional
from fastapi import APIRouter, Header, HTTPException

from ..models import (
    AuthResponse,
    ForgotPasswordRequest,
    GoogleLoginRequest,
    LoginRequest,
    SignUpRequest,
    UserProfile,
)
from ..store import store

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    parts = authorization.split(" ", 1)
    if len(parts) == 2 and parts[0].lower() == "bearer":
        return parts[1].strip()
    return authorization.strip() or None


@router.post("/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    user_record = store.verify_password(payload.email, payload.password)
    if not user_record:
        raise HTTPException(
            status_code=401,
            detail="Invalid email or password. Try the demo account or create a new account.",
        )
    token = store.create_session(user_record)
    return AuthResponse(
        token=token,
        user=store.sessions[token],
        message="Signed in successfully.",
    )


@router.post("/signup", response_model=AuthResponse)
def signup(payload: SignUpRequest) -> AuthResponse:
    normalized = payload.email.lower().strip()
    if normalized in store.users:
        raise HTTPException(
            status_code=409,
            detail="An account with this email already exists. Please switch to Sign In.",
        )
    if "@" not in normalized or "." not in normalized.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    user_record = store.register_user(payload.fullName, normalized, payload.password)
    token = store.create_session(user_record)
    return AuthResponse(
        token=token,
        user=store.sessions[token],
        message="Account created and signed in successfully.",
    )


@router.post("/google", response_model=AuthResponse)
def google_login(payload: GoogleLoginRequest) -> AuthResponse:
    user_record = store.upsert_google_user(payload.email, payload.displayName)
    token = store.create_session(user_record)
    return AuthResponse(
        token=token,
        user=store.sessions[token],
        message=f"Signed in with Google as {user_record['email']}.",
    )


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest) -> dict:
    normalized = payload.email.lower().strip()
    if "@" not in normalized or "." not in normalized.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid email address.")
    return {
        "ok": True,
        "message": f"Password reset instructions have been prepared for {normalized} (in-memory demo mode).",
    }


@router.get("/me", response_model=UserProfile)
def get_current_user(authorization: Optional[str] = Header(default=None)) -> UserProfile:
    token = _extract_bearer_token(authorization)
    if not token or token not in store.sessions:
        raise HTTPException(status_code=401, detail="Not authenticated or session expired.")
    return store.sessions[token]


@router.post("/logout")
def logout(authorization: Optional[str] = Header(default=None)) -> dict:
    token = _extract_bearer_token(authorization)
    if token and token in store.sessions:
        del store.sessions[token]
    return {"ok": True, "message": "Signed out successfully."}
