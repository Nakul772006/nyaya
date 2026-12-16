import { createClient } from "npm:@supabase/supabase-js@2";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const MODEL_DISCLAIMER =
  "Informational summary generated from uploaded text only; not legal advice.";

const NEEDS_OCR_OVERVIEW =
  "This PDF appears to be a scanned image or contains no selectable text. Upload a text-selectable PDF or run OCR before summarising.";

const MAX_TEXT_CHARS = 50_000;
const MIN_MEANINGFUL_CHARS = 60;

interface PartyOrDateItem {
  label: string;
  value: string;
  source_reference: string;
  source_quote: string;
}

interface KeyTakeawayItem {
  text: string;
  source_reference?: string | null;
  source_quote?: string | null;
}

interface SuggestedTaskItem {
  title: string;
  rationale?: string | null;
  suggested_due_date?: string | null;
  source_reference?: string | null;
}

interface StructuredSummaryPayload {
  plain_overview: string;
  parties_and_dates: PartyOrDateItem[];
  key_takeaways: KeyTakeawayItem[];
  not_found_items: string[];
  suggested_tasks: SuggestedTaskItem[];
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function asNonEmptyString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizeSummaryPayload(raw: unknown): StructuredSummaryPayload {
  const obj = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};

  const plainOverview =
    asNonEmptyString(obj.plain_overview) ?? "Summary generated from the uploaded document text.";

  const partiesAndDates: PartyOrDateItem[] = Array.isArray(obj.parties_and_dates)
    ? obj.parties_and_dates
        .filter(
          (item): item is Record<string, unknown> => typeof item === "object" && item !== null,
        )
        .map((item) => ({
          label: asNonEmptyString(item.label) ?? "Detail",
          value: asNonEmptyString(item.value) ?? "",
          source_reference: asNonEmptyString(item.source_reference) ?? "Document text",
          source_quote: asNonEmptyString(item.source_quote) ?? "",
        }))
        .filter((item) => item.value.length > 0)
    : [];

  const keyTakeaways: KeyTakeawayItem[] = Array.isArray(obj.key_takeaways)
    ? obj.key_takeaways
        .map((item) => {
          if (typeof item === "string") {
            const text = asNonEmptyString(item);
            return text ? { text, source_reference: null, source_quote: null } : null;
          }
          if (typeof item === "object" && item !== null) {
            const rec = item as Record<string, unknown>;
            const text = asNonEmptyString(rec.text);
            if (!text) return null;
            return {
              text,
              source_reference: asNonEmptyString(rec.source_reference),
              source_quote: asNonEmptyString(rec.source_quote),
            };
          }
          return null;
        })
        .filter((item): item is KeyTakeawayItem => item !== null)
    : [];

  const notFoundItems: string[] = Array.isArray(obj.not_found_items)
    ? obj.not_found_items
        .map((item) => asNonEmptyString(item))
        .filter((item): item is string => item !== null)
    : [];

  const suggestedTasks: SuggestedTaskItem[] = Array.isArray(obj.suggested_tasks)
    ? obj.suggested_tasks
        .map((item) => {
          if (typeof item === "string") {
            const title = asNonEmptyString(item);
            return title ? { title } : null;
          }
          if (typeof item === "object" && item !== null) {
            const rec = item as Record<string, unknown>;
            const title = asNonEmptyString(rec.title);
            if (!title) return null;
            const due = asNonEmptyString(rec.suggested_due_date);
            return {
              title,
              rationale: asNonEmptyString(rec.rationale),
              suggested_due_date: due && /^\d{4}-\d{2}-\d{2}$/.test(due) ? due : null,
              source_reference: asNonEmptyString(rec.source_reference),
            };
          }
          return null;
        })
        .filter((item): item is SuggestedTaskItem => item !== null)
    : [];

  return {
    plain_overview: plainOverview,
    parties_and_dates: partiesAndDates,
    key_takeaways: keyTakeaways,
    not_found_items: notFoundItems,
    suggested_tasks: suggestedTasks,
  };
}

function extractJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  return JSON.parse(candidate);
}

function buildGroundingPrompt(pageLabeledText: string, fileName: string): string {
  return [
    "You are NYAYA's grounded legal-document summariser.",
    "STRICT GROUNDING RULES:",
    "1. Summarise ONLY facts, names, dates, amounts, clauses, and requests explicitly written in the provided PDF text.",
    "2. Never guess, extrapolate, or invent missing facts (no invented CNR numbers, court dates, statutory sections, or outcomes).",
    "3. Never give formal legal advice, predict court outcomes, or tell the user what legal strategy will win.",
    "4. Attach accurate page/section citations (e.g., 'p. 1', 'p. 2 · § 4') and short verbatim source quotes from the provided text.",
    "5. List important case/procedural details that are absent from the document in `not_found_items` (e.g., 'CNR number', 'Court hearing date', 'Proof of delivery date').",
    "6. Keep `suggested_tasks` practical and organisational (e.g., gathering receipts, confirming delivery proof, noting dates).",
    "",
    "Return ONLY valid JSON with this exact schema:",
    "{",
    '  "plain_overview": "2-4 sentences in plain language summarising only what is in the document.",',
    '  "parties_and_dates": [',
    '    { "label": "string", "value": "string", "source_reference": "string", "source_quote": "string" }',
    "  ],",
    '  "key_takeaways": [',
    '    { "text": "string", "source_reference": "string or null", "source_quote": "string or null" }',
    "  ],",
    '  "not_found_items": ["string"],',
    '  "suggested_tasks": [',
    '    { "title": "string", "rationale": "string or null", "suggested_due_date": "YYYY-MM-DD or null", "source_reference": "string or null" }',
    "  ]",
    "}",
    "",
    `Document filename: ${fileName}`,
    "Extracted PDF text:",
    pageLabeledText,
  ].join("\n");
}

async function callGroundedLlm(prompt: string): Promise<StructuredSummaryPayload> {
  const geminiApiKey = Deno.env.get("GEMINI_API_KEY")?.trim();
  const llmApiKey = Deno.env.get("LLM_API_KEY")?.trim();

  if (geminiApiKey) {
    const model = Deno.env.get("LLM_MODEL")?.trim() || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(geminiApiKey)}`;

    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Gemini API error (${response.status}): ${errorText.slice(0, 300)}`);
    }

    const payload = await response.json();
    const rawContent = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      throw new Error("Gemini API returned an empty response.");
    }

    return sanitizeSummaryPayload(extractJsonFromText(rawContent));
  }

  if (llmApiKey) {
    const apiUrl =
      Deno.env.get("LLM_API_URL")?.trim() || "https://api.openai.com/v1/chat/completions";
    const model = Deno.env.get("LLM_MODEL")?.trim() || "gpt-4o-mini";

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${llmApiKey}`,
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "system",
            content:
              "You extract grounded, factual JSON summaries from legal PDFs without inventing facts or giving legal advice.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`LLM API error (${response.status}): ${errorText.slice(0, 300)}`);
    }

    const payload = await response.json();
    const rawContent = payload?.choices?.[0]?.message?.content;
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      throw new Error("LLM API returned an empty response.");
    }

    return sanitizeSummaryPayload(extractJsonFromText(rawContent));
  }

  throw new Error(
    "No AI provider secret configured. Set GEMINI_API_KEY or LLM_API_KEY in Supabase Edge Function secrets.",
  );
}

async function saveAnalysisRecord(
  // deno-lint-ignore no-explicit-any
  supabaseAdmin: any,
  record: {
    document_id: string;
    case_id: string;
    status: "ready" | "needs_ocr" | "failed";
    plain_overview: string | null;
    parties_and_dates: PartyOrDateItem[];
    key_takeaways: KeyTakeawayItem[];
    not_found_items: string[];
    suggested_tasks: SuggestedTaskItem[];
  },
) {
  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("document_analyses")
    .select("id")
    .eq("document_id", record.document_id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`Failed checking existing analysis: ${lookupError.message}`);
  }

  const rowValues = {
    document_id: record.document_id,
    case_id: record.case_id,
    status: record.status,
    plain_overview: record.plain_overview,
    parties_and_dates: record.parties_and_dates,
    key_takeaways: record.key_takeaways,
    not_found_items: record.not_found_items,
    suggested_tasks: record.suggested_tasks,
    model_disclaimer: MODEL_DISCLAIMER,
  };

  if (existing?.id) {
    const { data, error } = await supabaseAdmin
      .from("document_analyses")
      .update(rowValues)
      .eq("id", existing.id)
      .select("*")
      .single();
    if (error) throw new Error(`Failed updating analysis: ${error.message}`);
    return data;
  }

  const { data, error } = await supabaseAdmin
    .from("document_analyses")
    .insert(rowValues)
    .select("*")
    .single();
  if (error) throw new Error(`Failed inserting analysis: ${error.message}`);
  return data;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed. Use POST." }, 405);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")?.trim();
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")?.trim();

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: "Supabase service environment is not configured." }, 500);
  }

  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  if (!token) {
    return jsonResponse({ error: "Missing Authorization Bearer token." }, 401);
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData?.user) {
    return jsonResponse({ error: "Invalid or expired authentication token." }, 401);
  }
  const caller = userData.user;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: "Invalid JSON request body." }, 400);
  }

  const documentId = asNonEmptyString(body.document_id) ?? asNonEmptyString(body.documentId);
  if (!documentId) {
    return jsonResponse({ error: "Missing document_id in request body." }, 400);
  }

  const { data: doc, error: docError } = await supabaseAdmin
    .from("documents")
    .select("*")
    .eq("id", documentId)
    .maybeSingle();

  if (docError) {
    return jsonResponse({ error: `Could not query document: ${docError.message}` }, 500);
  }
  if (!doc) {
    return jsonResponse({ error: "Document not found." }, 404);
  }

  const { data: caseRow, error: caseError } = await supabaseAdmin
    .from("cases")
    .select("id, client_id, is_shared, shared_advocate_id")
    .eq("id", doc.case_id)
    .maybeSingle();

  if (caseError) {
    return jsonResponse({ error: `Could not query parent case: ${caseError.message}` }, 500);
  }
  if (!caseRow) {
    return jsonResponse({ error: "Parent case not found." }, 404);
  }

  const isClientOwner = caseRow.client_id === caller.id;
  const isSharedAdvocate = caseRow.is_shared === true && caseRow.shared_advocate_id === caller.id;

  if (!isClientOwner && !isSharedAdvocate) {
    return jsonResponse({ error: "Forbidden: you do not have access to this document." }, 403);
  }

  try {
    const { data: fileBlob, error: downloadError } = await supabaseAdmin.storage
      .from("case-documents")
      .download(doc.storage_path);

    if (downloadError || !fileBlob) {
      throw new Error(
        `Could not download private PDF from storage: ${downloadError?.message ?? "empty file"}`,
      );
    }

    const pdfBytes = new Uint8Array(await fileBlob.arrayBuffer());
    const pdfProxy = await getDocumentProxy(pdfBytes);

    let pages: string[] = [];
    try {
      const extracted = await extractText(pdfProxy, { mergePages: false });
      pages = Array.isArray(extracted.text) ? extracted.text : [String(extracted.text ?? "")];
    } finally {
      await pdfProxy.loadingTask.destroy();
    }

    const combinedText = pages.join("\n").trim();
    const meaningfulChars = combinedText.replace(/[\s\p{P}\p{S}]+/gu, "").length;

    if (!combinedText || meaningfulChars < MIN_MEANINGFUL_CHARS) {
      const analysis = await saveAnalysisRecord(supabaseAdmin, {
        document_id: doc.id,
        case_id: doc.case_id,
        status: "needs_ocr",
        plain_overview: NEEDS_OCR_OVERVIEW,
        parties_and_dates: [],
        key_takeaways: [],
        not_found_items: [],
        suggested_tasks: [],
      });

      return jsonResponse({ analysis }, 200);
    }

    let pageLabeledText = pages
      .map((pageText, index) => `[Page ${index + 1}]\n${pageText.trim()}`)
      .filter((section) => section.length > 0)
      .join("\n\n");

    if (pageLabeledText.length > MAX_TEXT_CHARS) {
      pageLabeledText = `${pageLabeledText.slice(0, MAX_TEXT_CHARS)}\n\n[Truncated beyond ${MAX_TEXT_CHARS} characters]`;
    }

    const prompt = buildGroundingPrompt(pageLabeledText, doc.file_name);
    const summary = await callGroundedLlm(prompt);

    const analysis = await saveAnalysisRecord(supabaseAdmin, {
      document_id: doc.id,
      case_id: doc.case_id,
      status: "ready",
      plain_overview: summary.plain_overview,
      parties_and_dates: summary.parties_and_dates,
      key_takeaways: summary.key_takeaways,
      not_found_items: summary.not_found_items,
      suggested_tasks: summary.suggested_tasks,
    });

    return jsonResponse({ analysis }, 200);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unexpected analysis error.";
    console.error("[analyze-document] error:", message);

    try {
      const failedAnalysis = await saveAnalysisRecord(supabaseAdmin, {
        document_id: doc.id,
        case_id: doc.case_id,
        status: "failed",
        plain_overview: `Analysis failed: ${message}`,
        parties_and_dates: [],
        key_takeaways: [],
        not_found_items: [],
        suggested_tasks: [],
      });

      return jsonResponse({ error: message, analysis: failedAnalysis }, 500);
    } catch (saveErr) {
      const saveMsg = saveErr instanceof Error ? saveErr.message : String(saveErr);
      return jsonResponse(
        { error: `${message} (could not persist failed state: ${saveMsg})` },
        500,
      );
    }
  }
});
