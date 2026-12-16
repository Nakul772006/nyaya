<div align="center">

# ⚖️ NYAYA

### *Understand Your Case. Know Your Rights. Take Your Next Step.*

A civic legal-preparation workspace built with **React 19**, **TypeScript**, **Tailwind CSS v4**, and **Supabase** (Auth, PostgreSQL + RLS, Private Storage, and Deno Edge Functions).

![React](https://img.shields.io/badge/React-19-14253c?style=flat-square&logo=react&logoColor=dfc8a0)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-14253c?style=flat-square&logo=typescript&logoColor=dfc8a0)
![Vite](https://img.shields.io/badge/Vite-8-14253c?style=flat-square&logo=vite&logoColor=dfc8a0)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-14253c?style=flat-square&logo=tailwindcss&logoColor=dfc8a0)
![Supabase](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS_%2B_Edge-14253c?style=flat-square&logo=supabase&logoColor=dfc8a0)

</div>

> **Informational Only:** NYAYA is an informational and organisational workspace. Case records are manually entered by users (never synced with live court portals), AI summaries are strictly grounded in uploaded document text, and nothing on this platform constitutes formal legal advice or advocate endorsement.

---

## Overview

NYAYA helps individuals organise their legal paperwork, understand uploaded PDF documents without hallucinations, prepare structured checklists, and request consultations with verified advocates in India Standard Time (`IST` / `Asia/Kolkata`).

It pairs a restrained **Navy + Warm Neutral + Muted Gold/Bronze** civic editorial interface with end-to-end **Supabase Row Level Security (RLS)**, private per-user document storage, and an interactive **unauthenticated Demo Preview** isolated from live database sessions.

---

## Key Features

### 1. Client Workspace
- **Manual Case Organiser (`cases`):** Create, search, and update manual case entries (`title`, `court_or_district`, optional `cnr_number`, `next_hearing_note`, and `status`: `Active` | `In review` | `Closed`).
- **Preparation Checklists (`case_tasks`):** Add tasks with optional due dates, toggle completion, and delete items persisted per case.
- **Private PDF Storage (`case-documents` & `documents`):** Upload PDFs (`application/pdf`, max 10 MB) into a private bucket scoped to `<auth.uid()>/<case_id>/...` and open/download files via 5-minute signed URLs.
- **Grounded AI Document Intelligence (`analyze-document` + `document_analyses`):**
  - Extracts selectable page-by-page text using `unpdf` in a Supabase Edge Function.
  - Produces a scannable, tabbed summary:
    - **Plain-Language Overview**
    - **Parties & Dates Mentioned** (2-column grid with inline page pills & expandable verbatim excerpts)
    - **Key Takeaways** (with collapsed-by-default verbatim citations)
    - **Suggested Checklist Items** (one-click **+ Add to checklist** into `case_tasks`)
    - **Not Found / Missing Details** (explicitly surfaces absent facts like missing CNR numbers or delivery dates)
  - **`needs_ocr` Fallback:** Automatically flags scanned or image-only PDFs with fewer than 60 meaningful characters instead of guessing.
- **Advocate Directory & IST Booking (`advocate_profiles`, `time_slots`, `appointments`):** Filter approved advocates by district, practice area, and language; request open IST consultation slots; cancel pending/upcoming bookings; and explicitly toggle case sharing (`is_shared`, `shared_advocate_id`) per case.

### 2. Advocate Portal *(Verified Advocates Only)*
- **Role & Verification Guard:** Portal views remain locked behind `pending` / `rejected` status banners until an admin approves the applicant.
- **IST Slot Publisher (`time_slots`):** Publish future IST consultation windows (with overlap validation) and remove unbooked slots.
- **Booking Queue (`appointments`):** Review incoming client requests and **Accept** or **Decline** (declining atomically releases the slot back to the directory).
- **Shared Cases (`cases`, `case_tasks`, `documents`, `document_analyses`):** Inspect only cases explicitly shared by clients, review their checklists and AI analyses, and view shared PDFs via short-lived signed URLs.

### 3. Admin Verification Queue
- **Advocate Approvals (`advocate_profiles` + `profiles`):** Filter applicants by `all`, `pending`, `approved`, or `rejected`, and approve or reject Bar enrolment applications with audit metadata (`reviewed_by`, `reviewed_at`).
- **Privilege Protection:** Database triggers prevent non-admin users from self-escalating `profiles.role` to `'admin'` or self-approving `advocate_profiles.status`.

### 4. Isolated Demo Workspace
- Explore **Client**, **Advocate**, and **Admin** flows from the landing screen using local sample data (`DemoWorkspace.tsx`) with clear `"Sample / Demo Data"` indicators—completely separated from live Supabase Auth and RLS.

---

## Architecture

```mermaid
flowchart LR
    UI["React 19 + Vite + Tailwind CSS"] -->|"Auth / PostgREST (RLS)"| DB["Supabase PostgreSQL (8 Tables)"]
    UI -->|"Upload / Signed URLs"| Storage["Private Bucket: case-documents"]
    UI -->|"supabase.functions.invoke"| Edge["Edge Function: analyze-document"]
    Edge -->|"Service Role Download"| Storage
    Edge -->|"unpdf Text Extraction"| Parser{"Selectable Text >= 60 chars?"}
    Parser -->|"No"| OCR["Persist status = 'needs_ocr'"]
    Parser -->|"Yes"| LLM["Gemini / OpenAI-Compatible API"]
    LLM -->|"Strict Grounded JSON"| DB
    OCR --> DB
```

---

## Database Schema (8 Core Tables)

Defined in [`supabase/migrations/20261216000001_nyaya_schema.sql`](supabase/migrations/20261216000001_nyaya_schema.sql), [`20261216000002_nyaya_rls_and_storage.sql`](supabase/migrations/20261216000002_nyaya_rls_and_storage.sql), and [`20261216000003_nyaya_phase4c_rls_and_rpc.sql`](supabase/migrations/20261216000003_nyaya_phase4c_rls_and_rpc.sql):

| Table | Purpose |
| --- | --- |
| `profiles` | User profile metadata & role (`client` \| `advocate` \| `admin`), auto-created on signup via `handle_new_user()` |
| `advocate_profiles` | Bar enrolment details, practice areas, languages, and verification status (`pending` \| `approved` \| `rejected`) |
| `cases` | User-entered manual case records, status, and explicit sharing (`is_shared`, `shared_advocate_id`) |
| `documents` | Private PDF metadata and storage object paths inside `case-documents` |
| `document_analyses` | Grounded JSON summaries (`plain_overview`, `parties_and_dates`, `key_takeaways`, `suggested_tasks`, `not_found_items`) & status (`ready` \| `needs_ocr` \| `failed`) |
| `case_tasks` | Preparation checklist items (`title`, `due_date`, `is_completed`) |
| `time_slots` | Advocate consultation availability windows stored in `timestamptz` and displayed in IST |
| `appointments` | Consultation bookings (`pending` \| `accepted` \| `declined`) with atomic slot reservation/release triggers |

---

## Project Structure

```text
├── .env.example
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── src/
│   ├── App.tsx                             # Root router: Session Check, Landing, Demo, Authenticated Workspace
│   ├── main.tsx                            # React entrypoint wrapped in AuthProvider
│   ├── index.css                           # Tailwind CSS v4 theme tokens (Navy, Warm Neutral, Bronze/Gold)
│   ├── lib/
│   │   ├── auth.tsx                        # Supabase Auth context, profile/advocate state & auth actions
│   │   ├── supabase.ts                     # Typed Supabase client initialization
│   │   └── types.ts                        # TypeScript interfaces & Database schema types for all 8 tables
│   └── components/
│       ├── AuthCard.tsx                    # Sign In, Client Sign Up & Advocate Registration
│       ├── AuthenticatedWorkspace.tsx      # Role-guarded workspace shell & verification banners
│       ├── DemoWorkspace.tsx               # Isolated local Sample / Demo preview across all 3 roles
│       ├── LiveAdminQueue.tsx              # Admin advocate verification queue
│       ├── LiveAdvocatePortal.tsx          # Advocate IST slot publisher, bookings & shared case viewer
│       ├── LiveClientWorkspace.tsx         # Live manual cases, checklists & case sharing controls
│       ├── LiveDirectory.tsx               # Approved advocate directory, filters & IST slot booking
│       ├── LiveDocumentsPanel.tsx          # Private PDF upload, signed URLs & tabbed Grounded AI summary
│       └── ui.tsx                          # Shared design primitives, SVG icons & IST date/time helpers
└── supabase/
    ├── config.toml                         # Supabase CLI project & Edge Function config
    ├── seed.sql                            # Optional idempotent demo seed script (`is_demo = true`)
    ├── functions/
    │   └── analyze-document/
    │       └── index.ts                    # Deno Edge Function: auth check, unpdf extraction & grounded LLM summary
    └── migrations/
        ├── 20261216000001_nyaya_schema.sql
        ├── 20261216000002_nyaya_rls_and_storage.sql
        └── 20261216000003_nyaya_phase4c_rls_and_rpc.sql
```

---

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:

```bash
cp .env.example .env.local
```

```env
VITE_SUPABASE_URL=https://<your-project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-or-anon-key>
```

> Never put `SUPABASE_SERVICE_ROLE_KEY` or AI provider keys in `.env.local` or client-side code.

### 3. Push Database Schema & Policies (Supabase CLI)

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

*(Optional)* To promote an account to Admin, run in the **Supabase SQL Editor**:

```sql
update public.profiles set role = 'admin' where id = '<USER_UUID>';
```

*(Optional)* To load sample demo records (`is_demo = true`), create the demo auth users noted at the top of [`supabase/seed.sql`](supabase/seed.sql) and run the script in the SQL Editor.

### 4. Configure AI Secret & Deploy the Edge Function

Choose **Gemini** (`GEMINI_API_KEY`) or an **OpenAI-compatible** endpoint (`LLM_API_KEY`, such as Groq or OpenAI):

```bash
# Option A: Gemini
npx supabase secrets set GEMINI_API_KEY="your-gemini-api-key"

# Option B: OpenAI-compatible (e.g. Groq)
# npx supabase secrets set LLM_API_KEY="your-api-key" LLM_API_URL="https://api.groq.com/openai/v1/chat/completions" LLM_MODEL="llama-3.3-70b-versatile"

# Deploy Edge Function
npx supabase functions deploy analyze-document
```

### 5. Run Locally

```bash
npm run dev
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Build production assets into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run format` | Format source files using `oxfmt` |
| `npx tsc --noEmit` | Run strict TypeScript type checking |

---

## Security & Privacy Notes

- **Row Level Security** is enabled across all 8 PostgreSQL tables.
- **Private Storage:** Uploaded PDFs live in the non-public `case-documents` bucket under `<auth.uid()>/<case_id>/...` and are accessed exclusively through short-lived (300-second) signed URLs.
- **Role Protection:** `handle_new_user()` initializes all signups as `'client'` (with pending advocate registrations stored separately in `advocate_profiles`), and database triggers block non-admin role escalation or self-approval.
- **Explicit Sharing:** Advocates can read a client's case, tasks, documents, and analyses only when the client explicitly sets `cases.is_shared = true` and `cases.shared_advocate_id = <advocate_uid>`.
