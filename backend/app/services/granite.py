import json
import re
import time
import html
import requests

from decimal import Decimal, InvalidOperation
from pathlib import Path
from threading import Lock

import torch
from PIL import Image, ImageOps
from transformers import AutoProcessor, AutoModelForImageTextToText


# ============================================================
# MODEL CONFIGURATION
# ============================================================

MODEL_ID = "ibm-granite/granite-docling-v2-500m"

OLLAMA_URL = "http://localhost:11434/api/generate"
QWEN_MODEL = "qwen2.5:3b"

processor = None
model = None

model_load_lock = Lock()
inference_lock = Lock()


# ============================================================
# GRANITE MODEL LOADING
# ============================================================

def load_model():
    global processor, model

    with model_load_lock:

        if model is not None:
            return

        print("Loading Granite processor...", flush=True)

        processor = AutoProcessor.from_pretrained(MODEL_ID)

        print("Loading Granite model...", flush=True)

        model = AutoModelForImageTextToText.from_pretrained(
            MODEL_ID,
            dtype=torch.float16,
            device_map="auto",
            use_kernels=False,
        )

        model.eval()

        print("Granite loaded successfully!", flush=True)


# ============================================================
# QWEN TEXT GENERATION THROUGH OLLAMA
# ============================================================

def generate_text(prompt, max_new_tokens=4096):
    """
    Send extracted invoice text to Qwen2.5 3B
    using the Ollama local API.

    Granite is not used for this stage.
    """

    payload = {
        "model": QWEN_MODEL,
        "prompt": prompt,
        "stream": False,
        "format": "json",
        "options": {
            "temperature": 0,
            "num_predict": max_new_tokens,
        },
    }

    try:

        print(
            "Sending invoice text to Qwen2.5 3B...",
            flush=True,
        )

        response = requests.post(
            OLLAMA_URL,
            json=payload,
            timeout=300,
        )

        response.raise_for_status()

        result = response.json()

        generated_text = result.get("response", "")

        if not generated_text.strip():

            raise ValueError(
                "Qwen returned an empty response."
            )

        return generated_text.strip()

    except requests.exceptions.ConnectionError as exc:

        raise RuntimeError(
            "Could not connect to Ollama. "
            "Make sure Ollama is running at "
            "http://localhost:11434."
        ) from exc

    except requests.exceptions.Timeout as exc:

        raise RuntimeError(
            "Qwen inference timed out."
        ) from exc

    except requests.exceptions.RequestException as exc:

        raise RuntimeError(
            f"Ollama request failed: {exc}"
        ) from exc


# ============================================================
# GRANITE DOCUMENT RECOGNITION
# ============================================================

def generate_doclang(image):

    load_model()

    messages = [
        {
            "role": "user",
            "content": [
                {
                    "type": "image",
                    "image": image,
                },
                {
                    "type": "text",
                    "text": "<doclang>",
                },
            ],
        }
    ]

    inputs = processor.apply_chat_template(
        messages,
        add_generation_prompt=True,
        tokenize=True,
        return_dict=True,
        return_tensors="pt",
    ).to(model.device)

    print(
        "Reading invoice with Granite...",
        flush=True,
    )

    with inference_lock:

        with torch.inference_mode():

            outputs = model.generate(
                **inputs,
                max_new_tokens=8192,
                do_sample=False,
            )

    generated = outputs[0][
        inputs["input_ids"].shape[1]:
    ]

    raw_doclang = processor.decode(
        generated,
        skip_special_tokens=False,
    )

    raw_doclang = raw_doclang.removesuffix(
        processor.tokenizer.eos_token
    ).strip()

    print("\n========== RAW DOCLANG ==========")

    print(repr(raw_doclang))

    print("========== END RAW DOCLANG ==========")

    if not raw_doclang or raw_doclang == "<doclang/>":

        raise ValueError(
            "Granite returned an empty DocLang document."
        )

    return raw_doclang


# ============================================================
# DOCLANG TO READABLE TEXT
# ============================================================

def convert_doclang_to_text(raw_doclang):

    if raw_doclang is None:

        raise ValueError(
            "Granite returned None instead of DocLang output."
        )

    text = str(raw_doclang).strip()

    print(
        "\n========== RAW DOCLANG ==========",
        flush=True,
    )

    print(repr(text), flush=True)

    print(
        "========== END RAW DOCLANG ==========",
        flush=True,
    )

    if not text:

        raise ValueError(
            "Granite returned an empty DocLang response."
        )

    # Decode HTML entities.

    text = html.unescape(text)

    # Remove known special tokens.

    text = re.sub(
        r"<\|(?:endoftext|im_start|im_end|"
        r"assistant|user|end_of_task)\|>",
        " ",
        text,
        flags=re.IGNORECASE,
    )

    # Extract text from common DocLang label elements.

    text = re.sub(
        r'<(?:text|label|title|paragraph)\b[^>]*'
        r'\b(?:value|text)=["\']([^"\']*)["\'][^>]*>',
        r'\n\1\n',
        text,
        flags=re.IGNORECASE,
    )

    # Remove remaining XML-like tags.

    text = re.sub(
        r"<[^>]+>",
        "\n",
        text,
    )

    # Normalize whitespace.

    text = re.sub(
        r"[ \t]+",
        " ",
        text,
    )

    text = re.sub(
        r"\n\s*\n+",
        "\n",
        text,
    )

    text = text.strip()

    print(
        "\n========== CONVERTED DOCUMENT TEXT ==========",
        flush=True,
    )

    print(text, flush=True)

    print(
        "========== END CONVERTED DOCUMENT TEXT ==========",
        flush=True,
    )

    if not text:

        raise ValueError(
            "No readable text could be obtained from DocLang."
        )

    return text


# ============================================================
# JSON EXTRACTION
# ============================================================

def extract_json_from_text(response):

    if not response:

        raise ValueError(
            "Qwen returned an empty JSON extraction response."
        )

    response = response.strip()

    response = re.sub(
        r"```(?:json)?",
        "",
        response,
        flags=re.IGNORECASE,
    ).replace("```", "").strip()

    try:

        result = json.loads(response)

        if isinstance(result, dict):
            return result

    except json.JSONDecodeError:
        pass

    start = response.find("{")

    if start == -1:

        raise ValueError(
            "No JSON object found in Qwen response."
        )

    depth = 0
    in_string = False
    escaped = False

    for index in range(start, len(response)):

        char = response[index]

        if escaped:
            escaped = False
            continue

        if char == "\\" and in_string:
            escaped = True
            continue

        if char == '"':
            in_string = not in_string
            continue

        if not in_string:

            if char == "{":
                depth += 1

            elif char == "}":

                depth -= 1

                if depth == 0:

                    candidate = response[start:index + 1]

                    try:

                        result = json.loads(candidate)

                        if isinstance(result, dict):
                            return result

                    except json.JSONDecodeError:
                        break

    raise ValueError(
        "Qwen did not return valid invoice JSON. "
        f"Response: {response[:1000]}"
    )


# ============================================================
# VALUE NORMALIZATION
# ============================================================

def clean_text(value):

    if value is None:
        return None

    if isinstance(value, (dict, list)):
        return None

    value = str(value).strip()

    if not value:
        return None

    if value.lower() in {
        "null",
        "none",
        "n/a",
        "not available",
        "not found",
        "unknown",
        "-",
    }:
        return None

    value = re.sub(r"\s+", " ", value)

    return value
# ============================================================
# SUPPLIER NAME VALIDATION
# ============================================================

def is_tax_identifier(value):
    """
    Identify GSTIN, VAT, PAN and similar tax identifiers.
    """

    if not value:
        return False

    text = str(value).strip().upper()

    tax_labels = [
        "GSTIN",
        "GST NO",
        "GST NUMBER",
        "VAT NUMBER",
        "VAT NO",
        "TAX ID",
        "TAX IDENTIFICATION",
        "PAN NUMBER",
        "PAN NO",
        "TIN NUMBER",
        "TIN NO",
    ]

    if any(label in text for label in tax_labels):
        return True

    gstin_pattern = (
        r"^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]"
        r"[1-9A-Z]Z[0-9A-Z]$"
    )

    compact = re.sub(r"\s+", "", text)

    if re.fullmatch(gstin_pattern, compact):
        return True

    if re.fullmatch(r"[A-Z0-9]{15}", compact):
        if compact[:2].isdigit() and compact[2:7].isalpha():
            return True

    return False


def is_invalid_supplier_name(value):

    value = clean_text(value)

    if not value:
        return True

    text = value.strip()

    if is_tax_identifier(text):
        return True

    # Reject email addresses.
    if re.search(
        r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b",
        text,
        re.IGNORECASE,
    ):
        return True

    # Reject phone numbers.
    digits = re.sub(r"\D", "", text)

    if 10 <= len(digits) <= 15:
        if len(re.sub(r"[\d\s+\-().]", "", text)) == 0:
            return True

    invalid_labels = [
        "GSTIN",
        "GST NUMBER",
        "TAX ID",
        "VAT NUMBER",
        "SUPPLIER TAX ID",
        "PHONE",
        "EMAIL",
        "ADDRESS",
    ]

    upper_text = text.upper()

    if any(
        upper_text.startswith(label + ":")
        or upper_text.startswith(label + " ")
        for label in invalid_labels
    ):
        return True

    return False


def validate_supplier_name(supplier_name):

    supplier_name = clean_text(supplier_name)

    if is_invalid_supplier_name(supplier_name):
        return None

    return supplier_name

def safe_decimal(value):

    if value is None or isinstance(value, bool):
        return None

    try:

        if isinstance(value, (int, float, Decimal)):
            return Decimal(str(value))

        text = str(value).strip()

        negative = (
            text.startswith("(")
            and text.endswith(")")
        )

        text = text.replace(",", "")

        text = re.sub(
            r"[^\d.\-]",
            "",
            text,
        )

        if not text:
            return None

        number = Decimal(text)

        if negative:
            number = -abs(number)

        return number

    except (InvalidOperation, ValueError):

        return None


def as_number(value):

    if value is None:
        return None

    return float(value)


# ============================================================
# NORMALIZE INVOICE DATA
# ============================================================

def normalize_invoice_data(data):

    if not isinstance(data, dict):
        raise ValueError(
            "Qwen did not return a valid invoice object."
        )

    supplier = data.get("supplier") or {}
    buyer = data.get("buyer") or {}
    financials = data.get("financials") or {}

    if not isinstance(supplier, dict):
        supplier = {}

    if not isinstance(buyer, dict):
        buyer = {}

    if not isinstance(financials, dict):
        financials = {}

    def get_value(source, *keys):

        for key in keys:

            value = source.get(key)

            if value is not None and value != "":
                return value

        return None

    # ========================================================
    # VALIDATE SUPPLIER NAME
    # ========================================================

    supplier_name = validate_supplier_name(
        supplier.get("name")
    )

    supplier_tax_id = clean_text(
        get_value(
            supplier,
            "tax_id",
            "gstin",
            "vat_number",
        )
    )

    # ========================================================
    # NORMALIZE LINE ITEMS
    # ========================================================

    normalized_items = []

    items = data.get("line_items") or []

    if isinstance(items, list):

        for item in items:

            if not isinstance(item, dict):
                continue

            quantity = safe_decimal(
                item.get("quantity")
            )

            unit_price = safe_decimal(
                get_value(
                    item,
                    "unit_price",
                    "unitPrice",
                )
            )

            printed_total = safe_decimal(
                get_value(
                    item,
                    "total",
                    "printed_total",
                    "line_total",
                    "lineTotal",
                    "amount",
                )
            )

            normalized_items.append({
                "description": clean_text(
                    item.get("description")
                ),
                "quantity": as_number(quantity),
                "unit_price": as_number(unit_price),
                "total": as_number(printed_total),
            })

    # ========================================================
    # NORMALIZE FINANCIAL VALUES
    # ========================================================

    subtotal = safe_decimal(
        financials.get("subtotal")
    )

    discount = safe_decimal(
        get_value(
            financials,
            "discount",
            "discount_amount",
        )
    )

    tax = safe_decimal(
        get_value(
            financials,
            "tax",
            "tax_amount",
        )
    )

    total = safe_decimal(
        get_value(
            financials,
            "total",
            "grand_total",
        )
    )

    calculated_total = None
    difference = None

    if subtotal is not None and tax is not None:

        calculated_total = (
            subtotal
            - (discount or Decimal("0"))
            + tax
        )

    if calculated_total is not None and total is not None:

        difference = abs(
            calculated_total - total
        )

    # ========================================================
    # FINAL NORMALIZED INVOICE DATA
    # ========================================================

    return {

        "document_type": (
            clean_text(data.get("document_type"))
            or "UNKNOWN"
        ).upper(),

        "invoice_number": clean_text(
            data.get("invoice_number")
        ),

        "invoice_date": clean_text(
            data.get("invoice_date")
        ),

        "due_date": clean_text(
            data.get("due_date")
        ),

        "po_number": clean_text(
            data.get("po_number")
        ),

        "currency": clean_text(
            data.get("currency")
        ),

        "supplier": {

            "name": supplier_name,

            "address": clean_text(
                supplier.get("address")
            ),

            "tax_id": supplier_tax_id,

            "email": clean_text(
                supplier.get("email")
            ),

            "website": clean_text(
                supplier.get("website")
            ),

            "phone": clean_text(
                supplier.get("phone")
            ),
        },

        "buyer": {

            "name": clean_text(
                buyer.get("name")
            ),

            "address": clean_text(
                buyer.get("address")
            ),

            "phone": clean_text(
                buyer.get("phone")
            ),

            "email": clean_text(
                buyer.get("email")
            ),

            "tax_id": clean_text(
                get_value(
                    buyer,
                    "tax_id",
                    "gstin",
                    "vat_number",
                )
            ),
        },

        "line_items": normalized_items,

        "financials": {

            "subtotal": as_number(subtotal),

            "discount": as_number(discount),

            "tax": as_number(tax),

            "total": as_number(total),

            "calculated_total": as_number(
                calculated_total
            ),

            "difference": as_number(
                difference
            ),
        },
    }

# ============================================================
# QWEN STRUCTURED INVOICE EXTRACTION
# ============================================================


def convert_to_json(document_text):

    if not document_text or not document_text.strip():
        raise ValueError("Invoice document text is empty.")

    prompt = f"""
You are AIVA, an accurate invoice data extraction system.

Extract structured information from the invoice text.

==================================================
SUPPLIER IDENTIFICATION RULES
==================================================

1. The supplier is the business or person ISSUING the invoice.

2. Identify the actual supplier business name from:
   - Company name at the invoice header
   - Logo text
   - Seller
   - Supplier
   - From
   - Issued By
   - Billed By

3. The supplier name must contain only the actual
   business name or person's name.

4. NEVER put GSTIN in supplier.name.

5. NEVER put PAN, VAT, TIN or another tax identifier
   in supplier.name.

6. NEVER put an email address, phone number or website
   in supplier.name.

7. NEVER combine the supplier name with GSTIN,
   address or contact information.

8. GSTIN must be placed ONLY in supplier.tax_id.

9. Supplier address must be placed ONLY in supplier.address.

10. Supplier email must be placed ONLY in supplier.email.

11. Supplier phone must be placed ONLY in supplier.phone.

12. If the actual supplier name is not clearly identifiable,
    return null.

13. Do not guess the supplier name using a tax identifier.

14. Do not automatically consider the first line of the
    invoice to be the supplier name.

15. If multiple tax identifiers exist, keep them separate.

==================================================
BUYER IDENTIFICATION RULES
==================================================

1. Buyer is the person or business receiving the invoice.

2. Look for:
   - Bill To
   - Billed To
   - Customer
   - Buyer
   - Client

3. Never confuse buyer information with supplier information.

4. Keep buyer tax ID separate from supplier tax ID.

5. Return null if buyer name is missing.

==================================================
INVOICE IDENTIFICATION RULES
==================================================

1. Extract only information explicitly present.

2. Never invent or guess missing information.

3. Invoice number may be labelled Invoice No,
   Invoice Number, Bill No or Document Number.

4. Do not confuse invoice number with PO number.

5. Extract invoice date and due date separately.

6. Preserve the original printed date.

7. If a date is ambiguous, preserve its original text.

==================================================
LINE ITEM RULES
==================================================

1. Preserve every line item as a separate row.

2. Keep each description associated with its own quantity.

3. Extract unit price from the correct column.

4. Extract printed line total from the correct column.

5. Do not merge separate rows.

6. Do not calculate missing values.

7. Return null if a value is unreadable.

8. Preserve original row order.

==================================================
FINANCIAL RULES
==================================================

1. Extract subtotal, discount, tax and final total separately.

2. Preserve printed amounts exactly.

3. Do not calculate missing amounts.

4. Never replace the printed total with a calculated total.

5. Do not assume subtotal plus tax equals total.

6. Preserve discounts and additional charges.

7. Identify currency from the invoice.

==================================================
OUTPUT JSON STRUCTURE
==================================================

Return only valid JSON.

Use null for missing values.

Use an empty array if no line items exist.

{{
    "document_type": "INVOICE",

    "invoice_number": null,
    "invoice_date": null,
    "due_date": null,
    "po_number": null,
    "currency": null,

    "supplier": {{
        "name": null,
        "address": null,
        "tax_id": null,
        "email": null,
        "website": null,
        "phone": null
    }},

    "buyer": {{
        "name": null,
        "address": null,
        "phone": null,
        "email": null,
        "tax_id": null
    }},

    "line_items": [
        {{
            "description": null,
            "quantity": null,
            "unit_price": null,
            "total": null
        }}
    ],

    "financials": {{
        "subtotal": null,
        "discount": null,
        "tax": null,
        "total": null
    }}
}}

==================================================
INVOICE TEXT
==================================================

{document_text}

==================================================

Extract the actual supplier business name.
Do not return a GSTIN as the supplier name.

Return the completed JSON object only.
"""

    print(
        "Sending invoice text to Qwen2.5 3B...",
        flush=True,
    )

    response = generate_text(
        prompt,
        max_new_tokens=4096,
    )

    print(
        "\\n========== QWEN JSON RESPONSE ==========",
        flush=True,
    )

    print(response, flush=True)

    print(
        "========== END QWEN JSON RESPONSE ==========\\n",
        flush=True,
    )

    extracted_data = extract_json_from_text(response)

    if not isinstance(extracted_data.get("supplier"), dict):
        extracted_data["supplier"] = {}

    if not isinstance(extracted_data.get("buyer"), dict):
        extracted_data["buyer"] = {}

    if not isinstance(extracted_data.get("financials"), dict):
        extracted_data["financials"] = {}

    if not isinstance(extracted_data.get("line_items"), list):
        extracted_data["line_items"] = []

    return normalize_invoice_data(extracted_data)


# ============================================================
# AI VERIFICATION
# ============================================================

def classify_invoice(data):

    issues = []
    checks = {}

    if data.get("document_type") != "INVOICE":

        return {
            "final_classification": "NOT_APPLICABLE",
            "reason": "Document is not identified as an invoice.",
            "verification_results": {},
        }

    supplier = data.get("supplier") or {}
    financials = data.get("financials") or {}
    line_items = data.get("line_items") or []

    required = {

        "supplier_name": supplier.get("name"),

        "invoice_number": data.get("invoice_number"),

        "invoice_date": data.get("invoice_date"),

        "line_items": line_items,

        "subtotal": financials.get("subtotal"),

        "tax": financials.get("tax"),

        "total": financials.get("total"),

    }

    for field, value in required.items():

        passed = value not in (None, "", [])

        checks[field] = {

            "status": "PASS" if passed else "REVIEW",

            "reason": (
                "Available"
                if passed
                else "Required field is missing."
            ),

        }

        if not passed:

            issues.append(
                f"{field} is missing."
            )

    # LINE ITEM SUBTOTAL VALIDATION

    subtotal = safe_decimal(
        financials.get("subtotal")
    )

    line_total = Decimal("0")
    valid_items = bool(line_items)

    for item in line_items:

        quantity = safe_decimal(
            item.get("quantity")
        )

        unit_price = safe_decimal(
            item.get("unit_price")
        )

        if quantity is None or unit_price is None:

            valid_items = False
            continue

        line_total += quantity * unit_price

    if valid_items and subtotal is not None:

        difference = abs(
            line_total - subtotal
        )

        passed = difference <= Decimal("0.01")

        checks["subtotal_calculation"] = {

            "status": "PASS" if passed else "REVIEW",

            "calculated": str(line_total),

            "reported": str(subtotal),

            "difference": str(difference),

        }

        if not passed:

            issues.append(
                "Line-item totals do not match the subtotal."
            )

    else:

        checks["subtotal_calculation"] = {

            "status": "REVIEW",

            "reason": (
                "Cannot verify subtotal because "
                "line-item quantities, prices or subtotal "
                "are missing."
            ),

        }

        issues.append(
            "Subtotal calculation could not be verified."
        )

    # FINAL TOTAL VALIDATION

    discount = safe_decimal(
        financials.get("discount")
    ) or Decimal("0")

    tax = safe_decimal(
        financials.get("tax")
    )

    printed_total = safe_decimal(
        financials.get("total")
    )

    if (
        subtotal is not None
        and tax is not None
        and printed_total is not None
    ):

        calculated_total = (
            subtotal - discount + tax
        )

        difference = abs(
            calculated_total - printed_total
        )

        passed = difference <= Decimal("0.01")

        checks["total_calculation"] = {

            "status": "PASS" if passed else "REVIEW",

            "calculated_total": str(calculated_total),

            "printed_total": str(printed_total),

            "difference": str(difference),

        }

        if not passed:

            issues.append(
                "Printed total differs from calculated total "
                f"by {difference}."
            )

    else:

        checks["total_calculation"] = {

            "status": "REVIEW",

            "reason": "Financial values are incomplete.",

        }

        issues.append(
            "Final total could not be verified."
        )

    return {

        "final_classification": (
            "INCOMPLETE" if issues else "COMPLETE"
        ),

        "reason": (
            "All configured checks passed."
            if not issues
            else "; ".join(issues)
        ),

        "verification_results": checks,

    }


# ============================================================
# MAIN ENTRY POINT
# ============================================================

def extract_invoice(image_path):

    start_time = time.time()

    image_path = Path(image_path)

    if not image_path.exists():

        raise FileNotFoundError(
            f"Invoice not found: {image_path}"
        )

    if image_path.suffix.lower() == ".pdf":

        raise ValueError(
            "PDF processing is not configured in this version. "
            "Convert the PDF pages to images before processing."
        )

    with Image.open(image_path) as source:

        image = ImageOps.exif_transpose(
            source
        ).convert("RGB")

    # Step 1: Recognize invoice document using Granite.

    raw_doclang = generate_doclang(image)

    print(
        "\n========== GRANITE RAW DOCLANG ==========",
        flush=True,
    )

    print(raw_doclang, flush=True)

    print(
        "========== END GRANITE RAW DOCLANG ==========\n",
        flush=True,
    )

    # Step 2: Convert DocLang to readable text.

    document_text = convert_doclang_to_text(
        raw_doclang
    )

    # Step 3: Extract structured invoice JSON using Qwen.

    invoice_data = convert_to_json(
        document_text
    )

    # Step 4: Verify extracted invoice information.

    verification = classify_invoice(
        invoice_data
    )

    # Add classification to invoice JSON.

    invoice_data["ai_classification"] = (
        verification["final_classification"]
    )

    processing_time = round(
        time.time() - start_time,
        2,
    )

    print(
        "\n========== FINAL INVOICE JSON ==========",
        flush=True,
    )

    print(
        json.dumps(
            invoice_data,
            indent=4,
            ensure_ascii=False,
        ),
        flush=True,
    )

    print(
        "\n========== AIVA VERIFICATION ==========",
        flush=True,
    )

    print(
        json.dumps(
            verification,
            indent=4,
            ensure_ascii=False,
        ),
        flush=True,
    )

    print(
        f"Processing time: {processing_time} seconds",
        flush=True,
    )

    return {

        "invoice_data": invoice_data,

        "raw_doclang": raw_doclang,

        "document_markdown": document_text,

        "verification": verification,

        "processing_time": processing_time,

    }
