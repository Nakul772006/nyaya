export type UserRole = "client" | "advocate" | "admin";

export type AdvocateStatus = "pending" | "approved" | "rejected";

export type AppointmentStatus = "pending" | "accepted" | "declined";

export type DocumentAnalysisStatus = "ready" | "needs_ocr" | "failed";

export type CaseStatus = "Active" | "In review" | "Closed";

/** Grounded party, date, or amount excerpt extracted from an uploaded PDF. */
export interface PartyOrDateItem {
  label: string;
  value: string;
  source_reference: string;
  source_quote: string;
}

/** Grounded takeaway statement paired with an optional source citation. */
export interface KeyTakeawayItem {
  text: string;
  source_reference?: string | null;
  source_quote?: string | null;
}

/** Actionable preparation checklist suggestion derived from a document analysis. */
export interface SuggestedTaskItem {
  title: string;
  rationale?: string | null;
  suggested_due_date?: string | null;
  source_reference?: string | null;
}

/** `profiles` table row. */
export interface Profile {
  id: string;
  full_name: string | null;
  phone: string | null;
  district: string | null;
  preferred_language: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

/** `advocate_profiles` table row. */
export interface AdvocateProfile {
  id: string;
  bar_enrolment_no: string;
  district: string;
  practice_areas: string[];
  languages: string[];
  availability_note: string | null;
  status: AdvocateStatus;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
}

/** `cases` table row (manual user-entered case records). */
export interface LegalCase {
  id: string;
  client_id: string;
  title: string;
  court_or_district: string;
  cnr_number: string | null;
  next_hearing_note: string | null;
  status: CaseStatus;
  is_shared: boolean;
  shared_advocate_id: string | null;
  is_demo: boolean;
  created_at: string;
}

/** `documents` table row for private PDF metadata stored in Supabase Storage. */
export interface CaseDocument {
  id: string;
  case_id: string;
  uploaded_by: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  file_size_bytes: number | null;
  created_at: string;
}

/** `document_analyses` table row for grounded AI PDF summaries or OCR fallback state. */
export interface DocumentAnalysis {
  id: string;
  document_id: string;
  case_id: string;
  status: DocumentAnalysisStatus;
  plain_overview: string | null;
  parties_and_dates: PartyOrDateItem[];
  key_takeaways: KeyTakeawayItem[];
  not_found_items: string[];
  suggested_tasks: SuggestedTaskItem[];
  model_disclaimer: string;
  created_at: string;
}

/** `case_tasks` table row for a case's preparation checklist items. */
export interface CaseTask {
  id: string;
  case_id: string;
  created_by: string;
  title: string;
  due_date: string | null;
  is_completed: boolean;
  created_at: string;
}

/** `time_slots` table row for advocate consultation availability. */
export interface TimeSlot {
  id: string;
  advocate_id: string;
  starts_at: string;
  ends_at: string;
  is_booked: boolean;
  created_at: string;
}

/** `appointments` table row for consultation requests between clients and advocates. */
export interface Appointment {
  id: string;
  client_id: string;
  advocate_id: string;
  slot_id: string;
  case_id: string | null;
  notes: string | null;
  status: AppointmentStatus;
  created_at: string;
}

type TableRecord<T> = { [K in keyof T]: T[K] };

type TableDefinition<
  TRow,
  TOptionalInsertKeys extends keyof TRow = never,
  TNonUpdatableKeys extends keyof TRow = never,
> = {
  Row: TableRecord<TRow>;
  Insert: TableRecord<Omit<TRow, TOptionalInsertKeys> & Partial<Pick<TRow, TOptionalInsertKeys>>>;
  Update: TableRecord<Partial<Omit<TRow, TNonUpdatableKeys>>>;
  Relationships: [];
};

/** Typed Supabase schema covering all 8 NYAYA tables. */
export interface Database {
  public: {
    Tables: {
      profiles: TableDefinition<
        Profile,
        | "full_name"
        | "phone"
        | "district"
        | "preferred_language"
        | "role"
        | "created_at"
        | "updated_at",
        "id" | "created_at"
      >;
      advocate_profiles: TableDefinition<
        AdvocateProfile,
        | "practice_areas"
        | "languages"
        | "availability_note"
        | "status"
        | "reviewed_by"
        | "reviewed_at"
        | "created_at",
        "id" | "created_at"
      >;
      cases: TableDefinition<
        LegalCase,
        | "id"
        | "cnr_number"
        | "next_hearing_note"
        | "status"
        | "is_shared"
        | "shared_advocate_id"
        | "is_demo"
        | "created_at",
        "id" | "client_id" | "created_at"
      >;
      documents: TableDefinition<
        CaseDocument,
        "id" | "mime_type" | "file_size_bytes" | "created_at",
        "id" | "case_id" | "uploaded_by" | "created_at"
      >;
      document_analyses: TableDefinition<
        DocumentAnalysis,
        | "id"
        | "status"
        | "plain_overview"
        | "parties_and_dates"
        | "key_takeaways"
        | "not_found_items"
        | "suggested_tasks"
        | "model_disclaimer"
        | "created_at",
        "id" | "document_id" | "case_id" | "created_at"
      >;
      case_tasks: TableDefinition<
        CaseTask,
        "id" | "due_date" | "is_completed" | "created_at",
        "id" | "case_id" | "created_by" | "created_at"
      >;
      time_slots: TableDefinition<
        TimeSlot,
        "id" | "is_booked" | "created_at",
        "id" | "advocate_id" | "created_at"
      >;
      appointments: TableDefinition<
        Appointment,
        "id" | "case_id" | "notes" | "status" | "created_at",
        "id" | "client_id" | "advocate_id" | "slot_id" | "created_at"
      >;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      user_role: UserRole;
      advocate_status: AdvocateStatus;
      appointment_status: AppointmentStatus;
      document_analysis_status: DocumentAnalysisStatus;
      case_status: CaseStatus;
    };
  };
}
