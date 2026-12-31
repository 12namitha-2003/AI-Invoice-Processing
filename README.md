
# AIVA – AI-Powered Invoice Processing and Verification System

**Challenge:** AI-Powered Invoice Processing  
**Built by:** Namitha A Suresh

AIVA is an AI-powered invoice processing application designed to help a city council accounts team extract, organize, and verify information from supplier invoices. It combines document understanding, large language models, rule-based validation, duplicate detection, and a human-review dashboard.

The purpose of AIVA is to reduce repetitive manual data entry and help accounts staff identify missing or inconsistent invoice information. It is a decision-support tool: it does not automatically approve invoices or initiate payments.

---

# 1. The problem

A city council accounts team receives invoices from different suppliers. These invoices may have different layouts, formats, fonts, table structures, and levels of image quality.

An accounts clerk generally needs to:

1. Open each invoice.
2. Identify the supplier and invoice details.
3. Enter the information into a system.
4. Check invoice dates and required fields.
5. Verify subtotal, tax, and final amount.
6. Check whether the invoice has already been submitted.
7. Identify missing or inconsistent information.
8. Send the invoice for further review or approval.

Performing these tasks manually for a large number of invoices can consume time and introduce human errors.

For example:
- An invoice may have a missing invoice number.
- The supplier name may appear in a different format.
- The calculated total may not match the printed total.
- The same invoice may be submitted more than once.
- A scanned invoice may be difficult to read.

**The problem I wanted to solve:** How can we use AI to extract invoice information automatically while using reliable validation rules to identify errors and help the accounts team review invoices more efficiently?

## My solution

I developed AIVA, which follows a combination of AI-based document understanding and deterministic business-rule validation.

Instead of relying on one AI model to perform every task, I divided the workflow into separate stages:

- Document understanding: Understand the invoice layout and content.
- Structured extraction: Convert the extracted information into a predefined JSON structure.
- Verification: Apply Python rules to check the extracted information.
- Duplicate detection: Compare the new invoice against previously stored records.
- Human review: Display the results and warnings in a dashboard.

This separation makes the processing pipeline easier to understand, test, and maintain.

---

# 2. Questions I asked (and the answers), and questions I'd still ask

During the planning stage, I identified the following questions to understand the problem and define the scope.

| Question | Decision made for this implementation |
|---|---|
| What documents does the accounts team receive? | Supplier invoices, including scanned documents and digital invoice files. |
| Do all invoices follow the same layout? | No. The system should handle different invoice layouts rather than depend on fixed document coordinates. |
| Which information needs to be extracted? | Supplier details, invoice number, invoice date, due date, line items, and financial totals. |
| Is extracting text enough? | No. The extracted information must be converted into structured data that the application can store and display. |
| Should an AI model verify all financial calculations? | No. Python rules are used for deterministic financial checks. |
| How should duplicate invoices be detected? | Compare relevant extracted fields with previously stored invoices. |
| Should the application automatically approve invoices? | No. AIVA only assists with extraction and verification. Final decisions belong to human reviewers. |
| Should invoice data be stored? | Yes. PostgreSQL is used to retain invoice records and support later comparisons and retrieval. |
| Should the AI model require a paid API? | I selected a local inference approach using Ollama for the Qwen model to avoid depending on a paid inference API. |

These are the design decisions made for the prototype, not confirmed statements from the council. The following questions would need to be discussed with the actual accounts team before a production deployment.

### Questions I'd still ask the accounts team

**Business rules**
- Which invoice fields are mandatory according to the council's policies?
- Are there specific tax calculation and rounding rules?
- How should credit notes, cancelled invoices, and amended invoices be handled?
- What conditions make an invoice incomplete or unsuitable for processing?

**Duplicate detection**
- Should supplier tax identification numbers be used in addition to supplier names?
- Can the same invoice number legitimately occur for different branches of a supplier?
- Should duplicate detection consider line-item similarity?

**Security and operations**
- What are the council's document retention and deletion policies?
- Who can upload, review, edit, and export invoice information?
- Are there specific requirements for audit logs and access control?
- What is the expected number of invoices processed per day?

These questions matter because a prototype's assumptions should not automatically become official financial policies.

---

# 3. Assumptions I made

## Assumptions I made

1. Supplier invoices may come in different formats, layouts, and document qualities.
2. The essential invoice information includes supplier details, invoice number, invoice date, due date, line items, subtotal, tax, and total amount.
3. AI-extracted information may contain errors, so required fields and financial calculations must be independently validated using Python.
4. Previously processed invoices are stored in PostgreSQL and can be compared with newly uploaded invoices to identify possible duplicates.
5. I assumed that duplicate detection should use two levels of comparison:
   - **Exact duplicate:** The normalized supplier name and invoice number match.
   - **Potential duplicate:** If invoice numbers differ, the system compares the supplier name, invoice date, currency, and total amount (within ₹0.01). This helps identify duplicate submissions that might otherwise be missed by checking invoice numbers alone.
6. Duplicate matches should be flagged for human review rather than automatically rejected or deleted.
7. Document understanding and structured information extraction are separate stages. IBM Granite Docling V2 understands invoice content and layout, while Qwen interprets the extracted content and converts it into structured JSON.
8. Local AI model execution through Ollama is preferred to reduce dependence on paid external inference APIs.
9. The application is intended to assist accounts staff with invoice processing, not replace human approval or the council's existing accounting procedures.
10. Council-specific financial rules, tax policies, access permissions, and document-retention requirements would need confirmation before production deployment.

---

# 4. What I built and how it works

## 4.1 Application overview

AIVA consists of four main parts:

1. React frontend – user interface and invoice review.
2. FastAPI backend – API endpoints and application logic.
3. AI processing pipeline – document understanding and structured extraction.
4. PostgreSQL database – persistent invoice storage.

### Technology stack

| Layer | Technology | Why I used it |
|---|---|---|
| Frontend | React | Component-based user interface. |
| Frontend language | TypeScript | Type safety and easier maintenance. |
| Build tool | Vite | Frontend development and build tooling. |
| Backend | Python, FastAPI | API development and integration with Python AI libraries. |
| Document understanding | IBM Granite Docling V2 500M | Understands document content and layout. |
| Structured extraction | Qwen2.5 3B, Qwen 7B, Qwen3 8B | Tested for interpreting extracted invoice content and generating structured JSON. |
| Current extraction model | Qwen3 8B | Used in the current invoice extraction pipeline. |
| Model runtime | Ollama | Runs Qwen locally. |
| Database | PostgreSQL | Stores invoice information and application records. |
| Database ORM | SQLAlchemy | Interacts with PostgreSQL through Python objects and queries. |
| Data validation | Pydantic and Python | Validates API data structures and application-level information. |
| API communication | Axios | Connects the React frontend to the FastAPI backend. |

### Tested AI model combinations

I tested three Qwen model combinations with IBM Granite Docling V2 for invoice information extraction.

| Combination | Document understanding | Structured extraction |
|---|---|---|
| Combination 1 | Granite Docling V2 500M | Qwen2.5 3B |
| Combination 2 | Granite Docling V2 500M | Qwen 7B |
| Combination 3 | Granite Docling V2 500M | Qwen3 8B |

The Qwen 7B and Qwen3 8B combinations provided better extraction results in the tests compared with the smaller Qwen model.

The current implementation uses Granite Docling V2 500M with Qwen3 8B through Ollama.

## 4.2 Complete system architecture

```text
                         USER
                           |
                           v
                  REACT + TYPESCRIPT
                      FRONTEND
                           |
                           | Upload invoice
                           v
                    FASTAPI BACKEND
                           |
                           v
                   DOCUMENT PROCESSING
                           |
                           v
                IBM GRANITE DOCLING V2
                Document understanding
                Content and layout extraction
                           |
                           v
                    EXTRACTED DOCLANG
                           |
                           v
                PYTHON DOCLANG CONVERTER
                   Readable text
                           |
                           v
                      QWEN3 8B
                   Running through Ollama
                           |
                           v
                STRUCTURED INVOICE JSON
                           |
                           v
                 PYTHON NORMALIZATION
                           |
                           v
                 PYTHON VERIFICATION
                  /        |        \
                 /         |         \
           Field checks  Financial   Duplicate
                         checks      detection
                 \         |         /
                  \        |        /
                           v
                       POSTGRESQL
                           |
                           v
                 REACT REVIEW DASHBOARD
                           |
                           v
                    HUMAN REVIEWER
```

## Model Evaluation Notebook

I conducted experiments with IBM Granite Docling V2 to evaluate its document-understanding capabilities using invoice samples.

The notebook includes the model setup, environment configuration, model loading, invoice testing, and examination of the extracted results.

**[View IBM Granite Model Evaluation Notebook](notebooks/ibm_grantie_model%20evaluation.ipynb)**

The two AI models have separate responsibilities. Python performs the deterministic checks after the AI extraction stage.

## 4.3 Invoice processing workflow

### Step 1: Invoice upload

The user selects an invoice through the React application.

The frontend sends the document to the FastAPI backend using an HTTP request.

The backend receives the file and starts the processing workflow.

### Step 2: Document understanding using IBM Granite Docling V2

I used IBM Granite Docling V2 500M for document understanding.

The purpose of this stage is to understand the invoice as a document rather than simply treat it as an ordinary text file.

Invoices may contain:
- Supplier information at the top of the page.
- Invoice numbers and dates in different positions.
- Tables containing descriptions, quantities, and prices.
- Subtotals, taxes, and final totals.
- Multiple sections with different formatting.

Granite Docling helps identify document content and layout and generates DocLang for the next stage.

**Why I chose it:** Traditional fixed-position extraction can become difficult to maintain when invoices have different layouts. A document-understanding approach is more suitable for this type of input.

### Step 3: Structured information extraction using Qwen3 8B

The DocLang generated by Granite is converted into readable text using Python.

The converted text is passed to Qwen3 8B, which runs locally through Ollama.

Qwen interprets the content and maps the information into the application's expected JSON structure.

For example, the structured result is conceptually similar to:

```json
{
  "supplier": {
    "name": "Example Supplies Ltd"
  },
  "invoice_number": "INV-1001",
  "invoice_date": "2026-12-01",
  "due_date": "2026-12-31",
  "financials": {
    "subtotal": 1000.00,
    "tax": 180.00,
    "total": 1180.00,
    "currency": "INR"
  },
  "line_items": [
    {
      "description": "Office supplies",
      "quantity": 10,
      "unit_price": 100.00,
      "amount": 1000.00
    }
  ]
}
```

This is an illustrative example of the expected structure, not a claim that every invoice produces these exact values.

**Why use a second model?**

Granite Docling and Qwen have different responsibilities:

- Granite Docling focuses on document understanding and layout.
- Python converts the DocLang output into readable text.
- Qwen focuses on interpreting the extracted content and mapping it into the application's structured format.

I tested three Qwen combinations with Granite: Qwen2.5 3B, Qwen 7B, and Qwen3 8B. The Qwen 7B and Qwen3 8B combinations provided better extraction results in the tests. Qwen3 8B is used in the current implementation.

Using two models introduces additional processing time and resource requirements. I chose this separation to make the extraction stages more modular and easier to evaluate independently.

### Step 4: Python-based verification

After receiving the structured JSON, the backend performs application-level checks.

I did not rely on the language model to decide whether the financial calculations were correct.

Python is better suited for checks that require predictable and repeatable results.

The verification stage checks information such as:

**Required-field checks**
- Supplier name.
- Invoice number.
- Invoice date.
- Financial totals.

Missing required information can be flagged for review.

**Line-item and financial checks**

For example:

```text
Quantity   = 10
Unit price = 100
Amount     = 1000
```

The backend independently calculates:

```text
Expected line-item amount = Quantity × Unit price
                          = 10 × 100
                          = 1000
```

It also calculates the expected invoice total:

```text
Subtotal = 1000
Tax      = 180
Total    = 1180
```

The backend compares the calculated values with the extracted values.

If the values do not match within the applicable tolerance, the application flags the invoice for review.

**Invoice classification**

The current verification logic uses:

- **PASS:** A particular validation check succeeds.
- **REVIEW:** A field is missing or a validation check needs attention.
- **COMPLETE:** All configured checks pass.
- **INCOMPLETE:** One or more checks require attention.
- **NOT_APPLICABLE:** The document is not classified as an invoice.

Technical processing errors are handled separately through exceptions.

The exact financial rules should be aligned with the council's tax and rounding policies before production use.

### Step 5: Duplicate invoice detection

AIVA uses Python-based rule comparison to identify duplicate or potentially duplicated invoices.

It compares a newly processed invoice with previously stored invoice records in PostgreSQL.

Before comparing, supplier names and invoice numbers are normalized.

Normalization includes:
- Converting text to lowercase.
- Removing leading and trailing spaces.
- Removing spaces and special characters.

For example:

```text
ABC Supplies Ltd
abc supplies ltd
ABC-Supplies Ltd
```

These can be normalized to the same comparison value.

**Rule 1: Exact duplicate**

An invoice is classified as an exact duplicate when:

- Supplier name matches after normalization.
- Invoice number matches after normalization.

**Rule 2: Potential duplicate**

If the invoice numbers do not match, the system checks whether:

- Supplier name matches.
- Invoice date matches.
- Currency matches.
- Total amount differs by no more than ₹0.01.

If these conditions match, the system flags a potential duplicate.

**What happens after detection?**

1. The backend retrieves previously stored invoices.
2. It compares the new invoice against those records.
3. It identifies exact or potential matches.
4. It stores duplicate warnings in the related invoice records.
5. The dashboard makes the warnings available for human review.

The system does not automatically delete or reject a duplicate invoice.

**Why did I use rule-based duplicate detection instead of AI?**

The comparison is based on known structured fields. Rule-based logic is easier to explain, test, reproduce, and audit.

AI similarity could be explored later for invoices with more complicated variations, but it should not replace clear deterministic checks where reliable identifiers are available.

### Step 6: Database storage

PostgreSQL stores the invoice records and related application information.

SQLAlchemy is used to interact with the database.

The stored information supports:
- Retrieving processed invoices.
- Displaying invoice details.
- Comparing new invoices with historical records.
- Displaying verification warnings.
- Supporting review workflows.

### Step 7: Frontend dashboard and human review

The React frontend communicates with the FastAPI backend to retrieve invoice information.

The dashboard allows users to view processed invoice information and the associated verification results.

The purpose of the dashboard is to make the AI output understandable and actionable for the accounts team.

A human reviewer remains responsible for deciding what to do with an invoice.

---

# 5. Why I chose this architecture

## Why FastAPI instead of putting everything in React?

React is responsible for the user interface. It should not contain database credentials, model execution logic, or sensitive verification rules.

FastAPI provides a separate backend where document processing, database operations, and validation can be handled.

This separation also makes it easier to change the frontend or AI models independently.

## Why Granite Docling instead of ordinary OCR?

Ordinary OCR primarily focuses on recognizing text.

Invoices also contain structure: tables, labels, relationships between values, and document layout.

A document-understanding model is useful because it can provide more context about how the information is arranged.

OCR can still be useful as part of a document-processing pipeline, particularly for scanned images.

## Why combine Granite Docling and Qwen?

I tested three combinations:

1. Granite Docling V2 500M + Qwen2.5 3B.
2. Granite Docling V2 500M + Qwen 7B.
3. Granite Docling V2 500M + Qwen3 8B.

The Qwen 7B and Qwen3 8B combinations provided better extraction results in the tests.

Granite handles document understanding, while Qwen interprets the extracted content and generates structured JSON.

The current implementation uses Qwen3 8B.

## Why Qwen3 8B?

I selected Qwen3 8B after testing different Qwen model combinations with Granite Docling V2.

It is responsible for interpreting the extracted content and generating the application's structured output.

The model still requires validation because language models can omit, misinterpret, or generate incorrect information.

## Why Ollama?

Ollama provides a convenient local runtime for running supported language models.

It allows the FastAPI backend to communicate with Qwen through a local API instead of relying on an external paid inference service.

Running locally does not guarantee faster inference. Performance depends on available CPU, GPU, RAM, and model size.

## Why PostgreSQL?

Invoice information is structured and needs to be stored persistently.

PostgreSQL provides relational database capabilities, reliable queries, and support for comparing invoice records.

## Why combine AI and Python rules?

AI is useful for interpreting documents with different layouts and formats.

Python is useful for deterministic checks such as:
- Checking whether required fields are present.
- Comparing invoice numbers.
- Calculating expected totals.
- Comparing previously stored invoice records.

Combining the two avoids depending on an AI model for every decision.

---

# 6. How I checked it works

I experimented with invoice samples, including the [Kaggle Invoices Dataset](https://www.kaggle.com/datasets/cankatsrc/invoices).

The evaluation focused on the individual stages of the processing pipeline.

| Area | What I checked |
|---|---|
| Document understanding | Whether the document content could be extracted and interpreted. |
| Structured extraction | Whether invoice details were mapped into the expected JSON fields. |
| Model combinations | Tested Granite Docling V2 with three Qwen model configurations. |
| Field validation | Whether required information could be identified as missing. |
| Financial verification | Whether extracted financial values could be checked independently. |
| Duplicate detection | Whether exact and potential duplicate rules identified matching records. |
| Database | Whether invoice information could be stored and retrieved. |
| Backend | Whether the application APIs supported the invoice-processing workflow. |
| Frontend | Whether invoice details and verification results could be displayed. |

### Model combination testing

The three tested combinations were:

- Granite Docling V2 500M + Qwen2.5 3B.
- Granite Docling V2 500M + Qwen 7B.
- Granite Docling V2 500M + Qwen3 8B.

The Qwen 7B and Qwen3 8B combinations provided better extraction results in the tests. Qwen3 8B is used in the current implementation.

### Important evaluation considerations

A successful model response does not automatically mean the extracted information is correct.

During invoice testing, I checked how extracted fields were handled by the Python verification stage. For example, a missing supplier name and a mismatch between the calculated and printed invoice total were flagged for review.

This demonstrates why extraction and financial verification are separate stages.

For a more complete evaluation, I would measure:

- Field-level extraction accuracy.
- Exact-match accuracy for invoice numbers and dates.
- Financial amount extraction accuracy.
- Duplicate detection precision and recall.
- Average processing time per invoice.
- Failure rate for poor-quality or unsupported documents.

These measurements require labelled ground-truth invoice data and repeatable tests. I have not included unmeasured accuracy or performance claims.

---

# 7. How I used AI tools

AI tools supported both the implementation process and the application's document-processing workflow.

### AI used inside AIVA

**IBM Granite Docling V2**
- Used for document understanding.
- Helps extract invoice content and layout.
- Generates DocLang for further processing.

**Qwen2.5 3B, Qwen 7B and Qwen3 8B**
- Tested for structured invoice extraction.
- Interpret the content extracted by Granite.
- Generate structured invoice information in JSON format.
- Qwen3 8B is used in the current implementation.

**Ollama**
- Runs Qwen locally.
- Provides a local API for model inference.

### AI tools used during development

**ChatGPT**
- Helped break down the problem into implementation stages.
- Helped understand model integration and architecture.
- Supported debugging and technical problem-solving.
- Helped review design decisions and prepare documentation.

I used AI as a development assistant, but I made the architecture and implementation decisions and tested the application components.

### How I handled AI-generated output

I did not treat the model's output as automatically trustworthy.

The application uses Python-based verification to independently check important information.

The human reviewer remains responsible for final decisions.

---

# 8. What I would do next with more time

The current prototype focuses on the core invoice-processing workflow. The following improvements would make it more reliable and suitable for real-world deployment.

**1. Improve extraction accuracy**
- Fine-tune Qwen3 8B using labelled invoice data.
- Add field-level confidence scores.
- Improve handling of rotated, blurred, and low-quality scans.
- Test more supplier invoice layouts.
- Add stronger handling for multi-page invoices.

**2. Improve verification**
- Add configurable council-specific financial rules.
- Validate tax calculations and rounding.
- Add supplier tax identification checks.
- Improve validation of line-item calculations.

**3. Improve duplicate detection**
- Consider supplier tax IDs and additional identifiers.
- Add fuzzy matching for supplier names.
- Evaluate line-item similarity.
- Measure false-positive and false-negative rates.

**4. Improve the review workflow**
- Allow reviewers to correct extracted values.
- Maintain an audit trail of changes.
- Add role-based permissions.
- Make uncertain fields easier to identify.

**5. Improve production readiness**
- Add automated backend and frontend tests.
- Add secure document storage and access controls.
- Introduce monitoring and structured error logging.
- Evaluate performance with realistic invoice volumes.
- Add deployment and backup procedures.

---

# 9. Limitations and scope

It is important to distinguish the current prototype from a production accounting system.

- AI extraction can produce incorrect or incomplete information.
- Duplicate detection is based on the implemented comparison rules and may not identify every real-world duplicate.
- Different invoice formats and poor-quality scans may affect extraction quality.
- Local model performance depends on the hardware available.
- Council-specific financial and compliance policies must be confirmed before production use.
- Human review is required before any financial approval.
- The prototype does not initiate payments or replace the council's accounting system.

**Document format note:** The current Granite extraction implementation rejects PDF files. PDF pages need to be converted into images before processing.

---

# 10. How to run the project locally

## Prerequisites

- Python
- Node.js and npm
- PostgreSQL
- Ollama

## Step 1: Clone the repository

```bash
git clone https://github.com/12namitha-2003/AI-Invoice-Processing.git
cd AI-Invoice-Processing
```

## Step 2: Configure the database

Create a PostgreSQL database for AIVA.

Configure the database connection string in the backend `.env` file.

Do not upload `.env` files, database passwords, API keys, or private invoice documents to GitHub.

## Step 3: Set up the backend

```bash
cd ai_invoice_connected/backend
python -m venv venv
```

Activate the virtual environment on Windows:

```powershell
.\venv\Scripts\Activate
```

Install the backend dependencies:

```bash
pip install -r requirements.txt
```

## Step 4: Start Ollama

Install Ollama and download the current Qwen model:

```bash
ollama pull qwen3:8b
```

Ensure the Ollama service is running and accessible to the backend.

The Granite Docling model must also be available through the configured backend model-loading process.

## Step 5: Start the FastAPI backend

From the backend directory, use the project's configured entry point:

```bash
uvicorn app.main:app --reload
```

## Step 6: Start the React frontend

Open a second terminal:

```bash
cd ai_invoice_connected/frontend
npm install
npm run dev
```

Open the local address displayed by Vite.

> The commands above assume the corresponding project scripts and backend entry point exist. Check the actual `requirements.txt`, `main.py`, `.env` configuration, and `package.json` before running. Database initialization must also be completed according to the project's current setup.

---

# 11. Project structure

```text
AI-Invoice-Processing/
│
├── ai_invoice_connected/
│   │
│   ├── backend/
│   │   ├── app/
│   │   │   ├── api/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── auth.py
│   │   │   │   └── invoices.py
│   │   │   │
│   │   │   ├── core/
│   │   │   │   ├── __init__.py
│   │   │   │   └── security.py
│   │   │   │
│   │   │   ├── database/
│   │   │   │   ├── __init__.py
│   │   │   │   └── connection.py
│   │   │   │
│   │   │   ├── models/
│   │   │   │   ├── __init__.py
│   │   │   │   ├── invoice.py
│   │   │   │   └── user.py
│   │   │   │
│   │   │   ├── schemas/
│   │   │   │   ├── __init__.py
│   │   │   │   └── user.py
│   │   │   │
│   │   │   ├── services/
│   │   │   │   ├── __init__.py
│   │   │   │   └── granite.py
│   │   │   │
│   │   │   └── main.py
│   │   │
│   │   ├── uploads/
│   │   │   └── .gitkeep
│   │   │
│   │   ├── test_granite.py
│   │   ├── requirements.txt
│   │   └── .gitignore
│   │
│   ├── frontend/
│   │   ├── src/
│   │   │   ├── components/
│   │   │   │   ├── aiva/
│   │   │   │   ├── layout/
│   │   │   │   ├── shared/
│   │   │   │   └── ui/
│   │   │   │
│   │   │   ├── hooks/
│   │   │   ├── lib/
│   │   │   ├── pages/
│   │   │   ├── services/
│   │   │   ├── types/
│   │   │   │
│   │   │   ├── App.tsx
│   │   │   ├── App.css
│   │   │   ├── index.css
│   │   │   └── main.tsx
│   │   │
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── package-lock.json
│   │   ├── vite.config.ts
│   │   ├── tailwind.config.js
│   │   ├── postcss.config.js
│   │   └── tsconfig.json
│   │
│   ├── notebooks/
│   │   └── ibm_grantie_model evaluation.ipynb
│   │
│   ├── demo/
│   │   └── invoice_demo.mp4
│   │
│   ├── .gitignore
│   └── README.md
│
└── project-structure.txt
```

---

# 12. Demo

The demo video walks through the AIVA application and demonstrates its main workflow.

https://drive.google.com/drive/folders/1NO5DMYk-tWjymuVY5EGeNNcylPylLeOt?usp=sharing

---

# 13. Repository

**GitHub:** https://github.com/12namitha-2003/AI-Invoice-Processing
