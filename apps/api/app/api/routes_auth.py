from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.security import create_access_token, get_current_operator, verify_password
from app.models.entities import OperatorUser
from app.schemas.schemas import LoginRequest, OperatorInfo, TokenResponse

router = APIRouter(prefix="/api/v1/auth", tags=["auth"])


@router.post("/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> TokenResponse:
    user = db.query(OperatorUser).filter(OperatorUser.username == payload.username).first()
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    token = create_access_token(subject=user.username, role=user.role)
    return TokenResponse(access_token=token, username=user.username, role=user.role)


@router.get("/me", response_model=OperatorInfo)
def me(current_user: OperatorUser = Depends(get_current_operator)) -> OperatorInfo:
    return OperatorInfo(id=current_user.id, username=current_user.username, role=current_user.role)
