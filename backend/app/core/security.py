"""
Security, Authentication, and Cryptographic Utilities.
Handles IoT API key validation, bcrypt password hashing, and JWT tokens (RBAC).
"""
import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from jose import jwt, JWTError
from fastapi import Header, HTTPException, status, Depends
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.orm import Session

from backend.app.core.config import settings
from backend.app.core.database import get_db
from backend.app.models.user import User

# JWT Secret & Algorithm
SECRET_KEY = getattr(settings, "SECRET_KEY", "hydrosense-super-secret-jwt-key-2026-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24  # 24 hours

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login", auto_error=False)


# --- Password Hashing (Direct Bcrypt) ---
def hash_password(password: str) -> str:
    """Hashes a plaintext password using bcrypt."""
    salt = bcrypt.gensalt(rounds=12)
    hashed = bcrypt.hashpw(password.encode("utf-8"), salt)
    return hashed.decode("utf-8")


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plaintext password against a bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False


# --- JWT Token Generation & Decoding ---
def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """Encodes user claims into a signed JWT token."""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt


# --- User Authentication Dependencies ---
def get_current_user(
    token: Optional[str] = Depends(oauth2_scheme),
    db: Session = Depends(get_db),
) -> Optional[User]:
    """
    Decodes the JWT bearer token and fetches the User from the database.
    Returns None if no token provided (allows optional auth on public routes).
    """
    if not token:
        return None

    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            return None
    except JWTError:
        return None

    user = db.query(User).filter(User.email == email).first()
    if not user or not user.is_active:
        return None

    return user


def require_authenticated_user(
    current_user: Optional[User] = Depends(get_current_user),
) -> User:
    """Requires a valid logged-in user token. Rejects with 401 Unauthorized if missing."""
    if not current_user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return current_user


def require_roles(allowed_roles: List[str]):
    """Role-Based Access Control (RBAC) dependency factory."""
    def role_checker(user: User = Depends(require_authenticated_user)) -> User:
        if user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access denied. Requires one of roles: {', '.join(allowed_roles)}.",
            )
        return user
    return role_checker


# --- IoT Ingestion Header Key Validation ---
def verify_station_api_key(
    x_station_api_key: str = Header(..., description="Pre-shared DWLR telemetry API key"),
):
    """
    FastAPI dependency that validates the X-Station-API-Key header.
    Rejects unauthorized IoT telemetry ingestion with HTTP 403 Forbidden.
    """
    if x_station_api_key != settings.INGESTION_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid or missing Station API Key.",
        )
    return x_station_api_key
