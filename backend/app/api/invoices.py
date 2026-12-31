import os
import uuid
from pathlib import Path
from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    UploadFile,
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.database.connection import get_db
from app.models.invoice import (
    Batch,
    Invoice,
    ReviewHistory,
)
from app.services.granite_qwen3_8b import extract_invoice


router = APIRouter(tags=["AIVA"])


# ============================================================
# CONFIGURATION
# ============================================================

UPLOAD_DIR = Path(
    os.getenv("UPLOAD_DIR", "uploads")
).resolve()

UPLOAD_DIR.mkdir(
    parents=True,
    exist_ok=True,
)

ALLOWED = {
    ".pdf",
    ".png",
    ".jpg",
    ".jpeg",
}


# ============================================================
# GENERAL HELPERS
# ============================================================

def serialize_datetime(value):
    if value is None:
        return None

    return value.isoformat()


def get_batch_or_404(batch_id, db):

    batch = (
        db.query(Batch)
        .filter(Batch.id == batch_id)
        .first()
    )

    if not batch:
        raise HTTPException(
            status_code=404,
            detail="Batch not found.",
        )

    return batch


def get_invoice_or_404(invoice_id, db):

    invoice = (
        db.query(Invoice)
        .filter(Invoice.id == invoice_id)
        .first()
    )

    if not invoice:
        raise HTTPException(
            status_code=404,
            detail="Invoice not found.",
        )

    return invoice


def get_batch_statistics(batch, db):

    invoices = (
        db.query(Invoice)
        .filter(Invoice.batch_id == batch.id)
        .all()
    )

    total = len(invoices)

    completed = sum(
        1 for invoice in invoices
        if invoice.verification_status != "pending"
    )

    failed = sum(
        1 for invoice in invoices
        if invoice.verification_status == "failed"
    )

    requiring_review = sum(
        1 for invoice in invoices
        if invoice.review_status == "awaiting_review"
    )

    progress = (
        round((completed / total) * 100)
        if total
        else 0
    )

    return {
        "invoiceCount": total,
        "completedInvoices": completed,
        "failedInvoices": failed,
        "invoicesRequiringReview": requiring_review,
        "progressPercent": progress,
        "processingAttempts": [],
    }


def serialize_batch(batch, db):

    statistics = get_batch_statistics(batch, db)

    return {
        "id": batch.id,
        "uploadDate": serialize_datetime(batch.upload_date),
        "status": batch.status,
        **statistics,
    }


def serialize_invoice(invoice):

    supplier = invoice.supplier or {}
    buyer = invoice.buyer or {}
    financials = invoice.financials or {}

    line_items = invoice.line_items or []

    formatted_items = []

    for index, item in enumerate(line_items):

        if not isinstance(item, dict):
            continue

        formatted_items.append({
            "id": str(index + 1),
            "description": item.get("description"),
            "quantity": item.get("quantity"),
            "unitPrice": item.get("unit_price"),
            "lineTotal": item.get("total"),
        })

    return {
        "id": invoice.id,

        "invoiceNumber": invoice.invoice_number,

        "supplier": {
            "name": supplier.get("name"),
            "address": supplier.get("address"),
            "taxId": supplier.get("tax_id"),
            "email": supplier.get("email"),
            "phone": supplier.get("phone"),
        },

        "buyer": {
            "name": buyer.get("name"),
            "address": buyer.get("address"),
            "taxId": buyer.get("tax_id"),
        },

        "invoiceDate": invoice.invoice_date,
        "dueDate": invoice.due_date,

        "lineItems": formatted_items,

        "financials": {
            "subtotal": financials.get("subtotal"),
            "discount": financials.get("discount"),
            "tax": financials.get("tax"),
            "total": financials.get("total"),
            "currency": financials.get("currency"),
        },

        "batchId": invoice.batch_id,

        "verificationStatus": invoice.verification_status,

        "reviewStatus": invoice.review_status,

        "fileName": invoice.file_name,

        "documentUrl": (
            f"/api/invoices/{invoice.id}/document"
        ),

        "extractionConfidence": invoice.extraction_confidence,
    }


def serialize_review(review):

    return {
        "id": review.id,
        "reviewerName": review.reviewer_name,
        "action": review.action,
        "comment": review.comment,
        "timestamp": serialize_datetime(review.timestamp),
    }


def paginate(items, page, page_size):

    total = len(items)

    start = (page - 1) * page_size
    end = start + page_size

    return {
        "items": items[start:end],
        "total": total,
        "page": page,
        "pageSize": page_size,
    }


# ============================================================
# BATCH UPLOAD
# ============================================================

@router.post("/batches")
async def create_batch(
    files: list[UploadFile] = File(...),
    db: Session = Depends(get_db),
):

    if not files:
        raise HTTPException(
            status_code=400,
            detail="Please upload at least one invoice.",
        )

    batch_id = str(uuid.uuid4())

    batch = Batch(
        id=batch_id,
        status="processing",
    )

    db.add(batch)
    db.commit()
    db.refresh(batch)

    processed = 0
    failed = 0

    for uploaded_file in files:

        original_name = uploaded_file.filename or "invoice"

        extension = Path(original_name).suffix.lower()

        if extension not in ALLOWED:
            failed += 1
            continue

        invoice_id = str(uuid.uuid4())

        target = UPLOAD_DIR / (
            f"{invoice_id}{extension}"
        )

        try:

            content = await uploaded_file.read()

            if not content:
                raise ValueError("Uploaded file is empty.")

            target.write_bytes(content)

            invoice = Invoice(
                id=invoice_id,
                batch_id=batch_id,
                file_name=original_name,
                stored_path=str(target),
                verification_status="pending",
                review_status="awaiting_review",
            )

            db.add(invoice)
            db.commit()

            # Granite currently supports image input.
            # PDF extraction is explicitly unsupported in the
            # existing granite.py implementation.

            if extension == ".pdf":

                invoice.verification_status = "failed"

                invoice.verification = {
                    "final_classification": "INCOMPLETE",
                    "reason": (
                        "PDF processing is not configured. "
                        "Convert PDF pages to images before extraction."
                    ),
                    "verification_results": {},
                }

                db.commit()
                failed += 1
                continue

            try:

                result = extract_invoice(str(target))

                invoice_data = result["invoice_data"]
                verification = result["verification"]

                invoice.invoice_number = (
                    invoice_data.get("invoice_number")
                )

                invoice.supplier = (
                    invoice_data.get("supplier") or {}
                )

                invoice.buyer = (
                    invoice_data.get("buyer") or {}
                )

                invoice.line_items = (
                    invoice_data.get("line_items") or []
                )

                invoice.financials = (
                    invoice_data.get("financials") or {}
                )

                invoice.invoice_date = (
                    invoice_data.get("invoice_date")
                )

                invoice.due_date = (
                    invoice_data.get("due_date")
                )

                invoice.verification = verification

                classification = verification.get(
                    "final_classification",
                    "INCOMPLETE",
                )

                invoice.verification_status = (
                    "verified"
                    if classification == "COMPLETE"
                    else "warnings"
                )

                db.commit()

                processed += 1

            except Exception as exc:

                db.rollback()

                invoice = (
                    db.query(Invoice)
                    .filter(Invoice.id == invoice_id)
                    .first()
                )

                if invoice:

                    invoice.verification_status = "failed"

                    invoice.verification = {
                        "final_classification": "INCOMPLETE",
                        "reason": str(exc),
                        "verification_results": {},
                    }

                    db.commit()

                failed += 1

        except Exception as exc:

            db.rollback()

            if target.exists():
                target.unlink()

            failed += 1

        finally:
            await uploaded_file.close()

    # Update batch status

    batch = get_batch_or_404(batch_id, db)

    batch.status = (
        "failed"
        if processed == 0 and failed > 0
        else "completed"
    )

    db.commit()
    db.refresh(batch)

    return serialize_batch(batch, db)


# ============================================================
# LIST BATCHES
# ============================================================

@router.get("/batches")
def fetch_batches(
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    status: Optional[str] = None,
    db: Session = Depends(get_db),
):

    query = db.query(Batch)

    if search:
        query = query.filter(
            Batch.id.ilike(f"%{search}%")
        )

    if status:
        query = query.filter(
            Batch.status == status
        )

    batches = (
        query
        .order_by(Batch.upload_date.desc())
        .all()
    )

    items = [
        serialize_batch(batch, db)
        for batch in batches
    ]

    return paginate(items, page, pageSize)


# ============================================================
# GET SINGLE BATCH
# ============================================================

@router.get("/batches/{batch_id}")
def fetch_batch(
    batch_id: str,
    db: Session = Depends(get_db),
):

    batch = get_batch_or_404(batch_id, db)

    return serialize_batch(batch, db)


# ============================================================
# DELETE BATCH
# ============================================================

@router.delete("/batches/{batch_id}")
def delete_batch(
    batch_id: str,
    db: Session = Depends(get_db),
):

    batch = get_batch_or_404(batch_id, db)

    invoices = (
        db.query(Invoice)
        .filter(Invoice.batch_id == batch_id)
        .all()
    )

    for invoice in invoices:

        db.query(ReviewHistory).filter(
            ReviewHistory.invoice_id == invoice.id
        ).delete(synchronize_session=False)

        if invoice.stored_path:

            file_path = Path(invoice.stored_path).resolve()

            try:
                file_path.relative_to(UPLOAD_DIR)

                if file_path.is_file():
                    file_path.unlink()

            except ValueError:
                pass

        db.delete(invoice)

    db.delete(batch)
    db.commit()

    return {
        "message": "Batch deleted successfully.",
        "batchId": batch_id,
    }


# ============================================================
# LIST INVOICES
# ============================================================

@router.get("/invoices")
def fetch_invoices(
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    search: Optional[str] = None,
    batchId: Optional[str] = None,
    supplier: Optional[str] = None,
    verificationStatus: Optional[str] = None,
    reviewStatus: Optional[str] = None,
    db: Session = Depends(get_db),
):

    query = db.query(Invoice)

    if batchId:
        query = query.filter(
            Invoice.batch_id == batchId
        )

    if verificationStatus:
        query = query.filter(
            Invoice.verification_status == verificationStatus
        )

    if reviewStatus:
        query = query.filter(
            Invoice.review_status == reviewStatus
        )

    if supplier:
        query = query.filter(
            Invoice.supplier.isnot(None)
        )

    if search:
        query = query.filter(
            Invoice.file_name.ilike(f"%{search}%")
            |
            Invoice.invoice_number.ilike(f"%{search}%")
        )

    invoices = (
        query
        .order_by(Invoice.created_at.desc())
        .all()
    )

    if supplier:
        search_supplier = supplier.lower()

        invoices = [
            invoice
            for invoice in invoices
            if search_supplier in str(
                (invoice.supplier or {}).get("name") or ""
            ).lower()
        ]

    items = [
        serialize_invoice(invoice)
        for invoice in invoices
    ]

    return paginate(items, page, pageSize)


# ============================================================
# GET SINGLE INVOICE
# ============================================================

@router.get("/invoices/{invoice_id}")
def fetch_invoice(
    invoice_id: str,
    db: Session = Depends(get_db),
):

    invoice = get_invoice_or_404(invoice_id, db)

    return serialize_invoice(invoice)


# ============================================================
# ORIGINAL DOCUMENT
# ============================================================

@router.get("/invoices/{invoice_id}/document")
def get_invoice_document(
    invoice_id: str,
    db: Session = Depends(get_db),
):

    invoice = get_invoice_or_404(invoice_id, db)

    if not invoice.stored_path:
        raise HTTPException(
            status_code=404,
            detail="Original document path is missing.",
        )

    file_path = Path(invoice.stored_path).resolve()

    try:
        file_path.relative_to(UPLOAD_DIR)

    except ValueError:
        raise HTTPException(
            status_code=403,
            detail="Invalid document path.",
        )

    if not file_path.is_file():
        raise HTTPException(
            status_code=404,
            detail="Original document not found.",
        )

    media_types = {
        ".pdf": "application/pdf",
        ".png": "image/png",
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
    }

    media_type = media_types.get(
        file_path.suffix.lower()
    )

    if not media_type:
        raise HTTPException(
            status_code=415,
            detail="Unsupported document type.",
        )

    return FileResponse(
        path=str(file_path),
        media_type=media_type,
        filename=invoice.file_name or file_path.name,
        content_disposition_type="inline",
    )


# ============================================================
# INVOICE VERIFICATION
# ============================================================

@router.get("/invoices/{invoice_id}/verification")
def fetch_invoice_verification(
    invoice_id: str,
    db: Session = Depends(get_db),
):

    invoice = get_invoice_or_404(invoice_id, db)

    verification = invoice.verification or {}

    checks = verification.get(
        "verification_results",
        {},
    )

    required_issues = []
    calculation_checks = []
    missing_fields = []

    for field, result in checks.items():

        if result.get("status") != "PASS":

            missing_fields.append(field)

            required_issues.append({
                "field": field,
                "severity": "warning",
                "message": result.get(
                    "reason",
                    "Requires manual review.",
                ),
            })

        if "calculated_total" in result:

            calculation_checks.append({
                "label": "Final total",
                "expected": result.get("calculated_total"),
                "actual": result.get("printed_total"),
                "matches": result.get("status") == "PASS",
            })

        elif "calculated" in result:

            calculation_checks.append({
                "label": "Subtotal",
                "expected": result.get("calculated"),
                "actual": result.get("reported"),
                "matches": result.get("status") == "PASS",
            })

    return {
        "requiredFieldIssues": required_issues,
        "calculationChecks": calculation_checks,
        "missingFields": missing_fields,
        "duplicateWarningIds": [],
        "notes": verification.get("reason"),
    }


# ============================================================
# REVIEW HISTORY
# ============================================================

@router.get("/invoices/{invoice_id}/review-history")
def fetch_review_history(
    invoice_id: str,
    db: Session = Depends(get_db),
):

    get_invoice_or_404(invoice_id, db)

    reviews = (
        db.query(ReviewHistory)
        .filter(
            ReviewHistory.invoice_id == invoice_id
        )
        .order_by(
            ReviewHistory.timestamp.desc()
        )
        .all()
    )

    return [
        serialize_review(review)
        for review in reviews
    ]


# ============================================================
# SUBMIT REVIEW
# ============================================================

@router.post("/invoices/{invoice_id}/review")
def submit_review(
    invoice_id: str,
    payload: dict,
    db: Session = Depends(get_db),
):

    invoice = get_invoice_or_404(invoice_id, db)

    action = payload.get("action")
    comment = payload.get("comment", "")

    allowed_actions = {
        "approved",
        "rejected",
        "correction_requested",
    }

    if action not in allowed_actions:

        raise HTTPException(
            status_code=400,
            detail="Invalid review action.",
        )

    reviewer_name = (
        payload.get("reviewerName")
        or "Reviewer"
    )

    review = ReviewHistory(
        id=str(uuid.uuid4()),
        invoice_id=invoice_id,
        reviewer_name=reviewer_name,
        action=action,
        comment=comment,
    )

    invoice.review_status = action

    db.add(review)
    db.commit()
    db.refresh(review)

    return serialize_review(review)


# ============================================================
# DELETE INVOICE
# ============================================================

@router.delete("/invoices/{invoice_id}")
def delete_invoice(
    invoice_id: str,
    db: Session = Depends(get_db),
):

    invoice = get_invoice_or_404(invoice_id, db)

    db.query(ReviewHistory).filter(
        ReviewHistory.invoice_id == invoice_id
    ).delete(synchronize_session=False)

    if invoice.stored_path:

        file_path = Path(invoice.stored_path).resolve()

        try:
            file_path.relative_to(UPLOAD_DIR)

            if file_path.is_file():
                file_path.unlink()

        except ValueError:
            pass

    db.delete(invoice)
    db.commit()

    return {
        "message": "Invoice deleted successfully.",
        "invoiceId": invoice_id,
    }


# ============================================================
# DUPLICATE DETECTION
# ============================================================

@router.get("/duplicates")
def fetch_duplicates(
    page: int = Query(1, ge=1),
    pageSize: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
):

    invoices = (
        db.query(Invoice)
        .order_by(Invoice.created_at.desc())
        .all()
    )

    groups = {}

    for invoice in invoices:

        if not invoice.invoice_number:
            continue

        supplier_name = (
            (invoice.supplier or {}).get("name") or ""
        ).strip().lower()

        key = (
            supplier_name,
            invoice.invoice_number.strip().lower(),
        )

        groups.setdefault(key, []).append(invoice)

    duplicates = []

    for group in groups.values():

        if len(group) < 2:
            continue

        original = group[0]

        for duplicate in group[1:]:

            original_financials = original.financials or {}
            duplicate_financials = duplicate.financials or {}

            original_summary = {
                "invoiceId": original.id,
                "invoiceNumber": original.invoice_number,
                "supplierName": (
                    (original.supplier or {}).get("name")
                ),
                "amount": original_financials.get("total"),
                "invoiceDate": original.invoice_date,
                "batchId": original.batch_id,
            }

            duplicate_summary = {
                "invoiceId": duplicate.id,
                "invoiceNumber": duplicate.invoice_number,
                "supplierName": (
                    (duplicate.supplier or {}).get("name")
                ),
                "amount": duplicate_financials.get("total"),
                "invoiceDate": duplicate.invoice_date,
                "batchId": duplicate.batch_id,
            }

            duplicates.append({
                "id": f"{original.id}-{duplicate.id}",
                "matchType": "exact",
                "matchingFields": [
                    "supplierName",
                    "invoiceNumber",
                ],
                "original": original_summary,
                "potentialDuplicate": duplicate_summary,
                "previousBatchId": original.batch_id,
            })

    return paginate(
        duplicates,
        page,
        pageSize,
    )


# ============================================================
# DASHBOARD
# ============================================================

@router.get("/dashboard/overview")
def fetch_dashboard_overview(
    db: Session = Depends(get_db),
):

    batches = db.query(Batch).all()
    invoices = db.query(Invoice).all()

    completed = sum(
        1 for invoice in invoices
        if invoice.verification_status == "verified"
    )

    requiring_review = sum(
        1 for invoice in invoices
        if invoice.review_status == "awaiting_review"
    )

    duplicate_count = sum(
        1 for invoice in invoices
        if invoice.invoice_number
    )

    recent_batches = (
        db.query(Batch)
        .order_by(Batch.upload_date.desc())
        .limit(5)
        .all()
    )

    return {
        "totalBatches": len(batches),
        "totalInvoicesProcessed": len(invoices),
        "completedInvoices": completed,
        "invoicesRequiringReview": requiring_review,
        "duplicateAlerts": duplicate_count,
        "recentBatches": [
            serialize_batch(batch, db)
            for batch in recent_batches
        ],
    }