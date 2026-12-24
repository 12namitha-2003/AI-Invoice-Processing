# AIVA Invoice Processing — connected project

## Setup

1. Create the PostgreSQL database named `invoice_processing` in pgAdmin.
2. Copy `backend/.env.example` to `backend/.env` and replace `YOUR_PASSWORD` with your local PostgreSQL password. Do not share or commit `.env`.
3. Backend (PowerShell):

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

4. Frontend (new PowerShell terminal):

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`. API docs: `http://localhost:8000/docs`.

## Current integration boundary

- Signup registration is connected to PostgreSQL.
- Batch upload saves the original PDF/image files and creates database batch/invoice records.
- Dashboard, batch list/detail, invoice list/detail, verification summary, review history, human review submission and duplicate-list endpoints are wired to the frontend API contract.
- Invoice extraction with IBM Granite Docling V2 is **not yet connected** in this package because the model inference code/checkpoint/API endpoint was not present in the supplied source. Uploaded invoices remain `pending`; no extraction values, duplicate matches, or verification outcomes are fabricated. The duplicate endpoint currently returns an honest empty result until extracted invoice data and matching logic are integrated.
- Review submission records a reviewer action; authentication/session enforcement is not implemented yet. Add production authentication before deployment.

The project source provided contained the frontend `src` files and a subset of backend code from the conversation. Missing frontend project configuration and backend modules were created to make the project runnable and establish the API integration.
