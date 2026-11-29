# AGENTS.md

This file provides guidance to agents when working with code in this repository.

## Status

**Active Stack**: React 19 + TypeScript (Vite frontend in `client/`), Node.js + Express backend (in `server/`), MySQL database, and Google Gemini AI API integration.

## Project

**AI Job Portal** — Full-stack AI-Powered Recruitment & ATS Candidate Intelligence Platform.

---

## 1. Build, Lint & Test Commands

- **Frontend build**:
  ```bash
  cmd /c "npm --prefix client run build"
  ```
  *(Note on Windows: invoke via `cmd /c` to avoid PowerShell script execution policy blocks).*
- **Frontend dev server**:
  ```bash
  npm --prefix client run dev
  ```
- **Backend start**:
  ```bash
  npm --prefix server run dev
  ```
- **Single test run** (when test harnesses are invoked):
  ```bash
  npm --prefix client test -- <test-filename>
  ```

---

## 2. Package Manager

- **Package Manager**: `npm` is standard across both `client/` and `server/`.
- Run commands with `--prefix client` or `--prefix server`.

---

## 3. Environment Variables

### Frontend (`client/.env.local` / `client/.env`):
- `VITE_API_URL`: Base URL for backend Express API (defaults to `http://localhost:5000/api` if omitted).
- `VITE_GOOGLE_CLIENT_ID`: Google OAuth 2.0 Web Client ID for Google Sign-In.

### Backend (`server/.env`):
- `PORT`: Server listen port (default `5000`).
- `DB_HOST`: MySQL host (default `localhost`).
- `DB_USER`: MySQL database user.
- `DB_PASSWORD`: MySQL database password.
- `DB_NAME`: MySQL database name (default `ai_job_portal`).
- `JWT_SECRET`: Secret key used for signing authentication JWT tokens.
- `GEMINI_API_KEY`: Google Gemini API key for resume parsing, scoring, and matching.
- `GOOGLE_CLIENT_ID`: Google OAuth Web Client ID for validating Google authentication tokens.

---

## 4. Architecture & Design Patterns

- **Visual Design System**: Custom SaaS styling in `client/src/index.css` using modern color tokens (Midnight Slate `#111827`, Electric Indigo `#6366F1`, Violet Accent `#8B5CF6`, Soft Slate `#F8FAFC`).
- **Icons**: Centralized Feather/Lucide-style SVG icons in `client/src/components/icons/Icons.tsx` (no emojis for UI icons).
- **Public Entry Rule**: The root route `/` must always display `LandingPage.tsx` first, even if a user has an active token. No automatic dashboard redirects on visit or refresh.
- **Role Isolation**:
  - `candidate`: Access to `/dashboard`, `/candidate/profile`, `/candidate/resume`, `/candidate/analysis`, `/jobs`, `/applications`, `/saved-jobs`.
  - `recruiter`: Access to `/recruiter/dashboard`, `/recruiter/company`, `/recruiter/jobs`, `/recruiter/jobs/new`, `/recruiter/jobs/:id/edit`, `/recruiter/jobs/:id/applicants`.

---

## 5. Critical Gotchas

- **Job Type Skills**: `Job` models use `required_skills?: string[]` (array of skill strings), not `skills: Skill[]`.
- **Backend Preservation**: Do not modify backend endpoints, SQL schemas, Gemini prompts, or JWT/OAuth auth logic when making UI/UX adjustments.
- **File Uploads**: Resume upload accepts PDF documents (`multipart/form-data`) passed to `server/src/routes/resume.routes.js`.
