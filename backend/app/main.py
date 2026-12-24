from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database.connection import Base, engine

# Import models before creating database tables
from app.models.user import User
from app.models.invoice import Batch, Invoice, ReviewHistory

from app.api.auth import router as auth_router
from app.api.invoices import router as invoice_router


app = FastAPI(
    title="AIVA - AI Invoice Processing API",
    description="Backend API for invoice extraction, verification and review",
    version="1.0.0",
)


# ============================================================
# CORS
# ============================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================
# DATABASE
# ============================================================

Base.metadata.create_all(bind=engine)


# ============================================================
# API ROUTERS
# ============================================================

app.include_router(
    auth_router,
    prefix="/api",
)

app.include_router(
    invoice_router,
    prefix="/api",
)


# ============================================================
# HOME
# ============================================================

@app.get("/")
def home():
    return {
        "message": "AIVA API is running",
        "version": "1.0.0",
    }


# ============================================================
# HEALTH
# ============================================================

@app.get("/health")
def health_check():
    try:
        with engine.connect():
            database_status = "connected"
    except Exception:
        database_status = "disconnected"

    return {
        "status": "healthy" if database_status == "connected" else "unhealthy",
        "database": database_status,
    }