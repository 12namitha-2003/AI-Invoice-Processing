from sqlalchemy import (
    Column,
    DateTime,
    ForeignKey,
    String,
    Float,
    JSON,
    func,
)
from sqlalchemy.orm import relationship

from app.database.connection import Base


# ============================================================
# BATCH MODEL
# ============================================================

class Batch(Base):
    __tablename__ = "batches"

    id = Column(
        String(36),
        primary_key=True,
    )

    upload_date = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    status = Column(
        String(20),
        default="queued",
        nullable=False,
    )

    # Automatically delete associated invoices
    invoices = relationship(
        "Invoice",
        back_populates="batch",
        cascade="all, delete-orphan",
    )


# ============================================================
# INVOICE MODEL
# ============================================================

class Invoice(Base):
    __tablename__ = "invoices"

    id = Column(
        String(36),
        primary_key=True,
    )

    batch_id = Column(
        String(36),
        ForeignKey("batches.id"),
        index=True,
        nullable=False,
    )

    file_name = Column(
        String(500),
        nullable=False,
    )

    stored_path = Column(
        String(1000),
        nullable=False,
    )

    invoice_number = Column(
        String(255),
        nullable=True,
        index=True,
    )

    supplier = Column(
        JSON,
        nullable=True,
    )

    buyer = Column(
        JSON,
        nullable=True,
    )

    line_items = Column(
        JSON,
        nullable=True,
    )

    financials = Column(
        JSON,
        nullable=True,
    )

    invoice_date = Column(
        String(50),
        nullable=True,
    )

    due_date = Column(
        String(50),
        nullable=True,
    )

    verification_status = Column(
        String(30),
        default="pending",
        nullable=False,
    )

    review_status = Column(
        String(40),
        default="awaiting_review",
        nullable=False,
    )

    extraction_confidence = Column(
        Float,
        nullable=True,
    )

    verification = Column(
        JSON,
        nullable=True,
    )

    created_at = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationship with batch
    batch = relationship(
        "Batch",
        back_populates="invoices",
    )

    # Automatically delete associated review history
    review_history = relationship(
        "ReviewHistory",
        back_populates="invoice",
        cascade="all, delete-orphan",
    )


# ============================================================
# REVIEW HISTORY MODEL
# ============================================================

class ReviewHistory(Base):
    __tablename__ = "review_history"

    id = Column(
        String(36),
        primary_key=True,
    )

    invoice_id = Column(
        String(36),
        ForeignKey("invoices.id"),
        index=True,
        nullable=False,
    )

    reviewer_name = Column(
        String(150),
        nullable=False,
    )

    action = Column(
        String(40),
        nullable=False,
    )

    comment = Column(
        String(4000),
        nullable=True,
    )

    timestamp = Column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )

    # Relationship with invoice
    invoice = relationship(
        "Invoice",
        back_populates="review_history",
    )