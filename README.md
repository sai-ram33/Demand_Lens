# DemandLens — AI Product Demand & Customer Need Discovery

Full-stack React + FastAPI application (in-memory dynamic analytics store, no database required).

## Structure

- `backend/` — FastAPI server (`app/main.py`, `app/store.py`, `app/analytics.py`, `app/ai_service.py`, `app/routers/`)
- `frontend/` — Vite + React + TypeScript + Tailwind CSS application
  - `frontend/src/components/` — All React components (`LoginPage.tsx`, `Sidebar.tsx`, `Header.tsx`, `OverviewTab.tsx`, `DemandAnalysisTab.tsx`, `CustomerInsightsTab.tsx`, `ProductGapTab.tsx`, `OpportunityScoreTab.tsx`, `AgenticAIStudioTab.tsx`, `DataHubTab.tsx`, `ReportModal.tsx`, `ErrorBoundary.tsx`)
  - `frontend/src/styles/` — Stylesheets (`index.css`, `dashboard.css`)

## Running Locally

### 1. Start FastAPI Backend
```powershell
cd backend
uvicorn app.main:app --reload --port 8000
```
API docs available at `http://127.0.0.1:8000/docs`.

### 2. Start React Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`.

## Demo Account
- Email: `sravani.kallepalli@sasi.ac.in`
- Password: `demandlens123`
- Or click **Continue with Google** or **Sign Up** to create a new account in memory.
