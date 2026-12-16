import { useEffect, useRef, useState } from "react";
import { supabase } from "../lib/supabase";
import type {
  CaseDocument,
  CaseTask,
  DocumentAnalysis,
  LegalCase,
  SuggestedTaskItem,
} from "../lib/types";
import { Badge, Icon, Label, PanelHeading, field, formatDate, panel, secondary } from "./ui";

const MAX_PDF_BYTES = 10 * 1024 * 1024;

function sanitizePdfFilename(fileName: string): string {
  const baseName = fileName.replace(/\.pdf$/i, "");
  const cleaned = baseName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `${cleaned || "document"}.pdf`;
}

function formatBytes(bytes: number | null): string {
  if (!bytes || bytes <= 0) return "Size unknown";
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`;
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`;
}

function analysisStatusTone(status: DocumentAnalysis["status"]): "green" | "amber" | "red" {
  if (status === "ready") return "green";
  if (status === "needs_ocr") return "amber";
  return "red";
}

export function LiveDocumentsPanel({
  userId,
  selectedCase,
  documents,
  analyses,
  caseTasks,
  onDocumentAdded,
  onDocumentDeleted,
  onAnalysisSaved,
  onTaskAdded,
  onNotice,
}: {
  userId: string;
  selectedCase: LegalCase;
  documents: CaseDocument[];
  analyses: DocumentAnalysis[];
  caseTasks: CaseTask[];
  onDocumentAdded: (doc: CaseDocument) => void;
  onDocumentDeleted: (docId: string) => void;
  onAnalysisSaved: (analysis: DocumentAnalysis) => void;
  onTaskAdded: (task: CaseTask) => void;
  onNotice: (message: string) => void;
}) {
  const [selectedDocId, setSelectedDocId] = useState<string>(documents[0]?.id ?? "");
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [analyzingDocId, setAnalyzingDocId] = useState<string | null>(null);
  const [openingSignedUrl, setOpeningSignedUrl] = useState(false);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);
  const [addingTaskKey, setAddingTaskKey] = useState<string | null>(null);
  const [signedLink, setSignedLink] = useState<{ docId: string; url: string } | null>(null);
  const [docError, setDocError] = useState<string | null>(null);
  const pickerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSelectedDocId((prev) =>
      prev && documents.some((doc) => doc.id === prev) ? prev : (documents[0]?.id ?? ""),
    );
    setDocError(null);
    setSignedLink(null);
  }, [selectedCase.id, documents]);

  const selectedDoc = documents.find((doc) => doc.id === selectedDocId) ?? documents[0] ?? null;
  const latestAnalysis = selectedDoc
    ? (analyses.find((item) => item.document_id === selectedDoc.id) ?? null)
    : null;

  const isAnalyzing = Boolean(selectedDoc && analyzingDocId === selectedDoc.id);
  const isDeleting = Boolean(selectedDoc && deletingDocId === selectedDoc.id);

  const runAnalysis = async (documentId: string) => {
    setDocError(null);
    setAnalyzingDocId(documentId);

    try {
      const { data, error } = await supabase.functions.invoke<{
        analysis?: DocumentAnalysis;
        error?: string;
      }>("analyze-document", {
        body: { document_id: documentId },
      });

      if (data?.analysis) {
        onAnalysisSaved(data.analysis);
        if (data.analysis.status === "ready") {
          onNotice("Grounded PDF summary ready.");
        } else if (data.analysis.status === "needs_ocr") {
          onNotice("PDF appears scanned (needs_ocr). Review guidance below.");
        }
      } else {
        // Re-fetch in case the Edge Function persisted a `failed` row alongside an HTTP error.
        const { data: persisted } = await supabase
          .from("document_analyses")
          .select("*")
          .eq("document_id", documentId)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (persisted) {
          onAnalysisSaved(persisted);
        }
      }

      if (error) {
        setDocError(data?.error || error.message || "Could not analyze this PDF.");
      }
    } catch (err) {
      setDocError(err instanceof Error ? err.message : "Could not analyze this PDF.");
    } finally {
      setAnalyzingDocId(null);
    }
  };

  const handleUploadFile = async (file?: File) => {
    if (!file) return;
    setDocError(null);
    setSignedLink(null);

    if (
      !/\.pdf$/i.test(file.name) ||
      (file.type && file.type !== "application/pdf") ||
      file.size <= 0
    ) {
      setDocError("Choose a non-empty PDF file (.pdf).");
      return;
    }

    if (file.size > MAX_PDF_BYTES) {
      setDocError("PDF exceeds the 10 MB private storage limit.");
      return;
    }

    const storagePath = `${userId}/${selectedCase.id}/${Date.now()}-${sanitizePdfFilename(file.name)}`;
    setUploading(true);

    try {
      const { error: uploadError } = await supabase.storage
        .from("case-documents")
        .upload(storagePath, file, {
          contentType: "application/pdf",
          upsert: false,
        });

      if (uploadError) {
        setDocError(`Upload failed: ${uploadError.message}`);
        return;
      }

      const { data: createdDoc, error: insertError } = await supabase
        .from("documents")
        .insert({
          case_id: selectedCase.id,
          uploaded_by: userId,
          file_name: file.name,
          storage_path: storagePath,
          mime_type: "application/pdf",
          file_size_bytes: file.size,
        })
        .select("*")
        .single();

      if (insertError || !createdDoc) {
        await supabase.storage.from("case-documents").remove([storagePath]);
        setDocError(`Could not save document metadata: ${insertError?.message ?? "unknown error"}`);
        return;
      }

      onDocumentAdded(createdDoc);
      setSelectedDocId(createdDoc.id);
      onNotice(`Uploaded ${createdDoc.file_name}. Running grounded analysis…`);
      setUploading(false);

      await runAnalysis(createdDoc.id);
    } finally {
      setUploading(false);
    }
  };

  const handleViewPdf = async (doc: CaseDocument) => {
    setDocError(null);
    setOpeningSignedUrl(true);
    try {
      const { data, error } = await supabase.storage
        .from("case-documents")
        .createSignedUrl(doc.storage_path, 300);

      if (error || !data?.signedUrl) {
        setDocError(`Could not generate signed link: ${error?.message ?? "unavailable"}`);
        return;
      }

      setSignedLink({ docId: doc.id, url: data.signedUrl });
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    } finally {
      setOpeningSignedUrl(false);
    }
  };

  const handleDeleteDoc = async (doc: CaseDocument) => {
    setDocError(null);
    setDeletingDocId(doc.id);
    try {
      const { error: storageError } = await supabase.storage
        .from("case-documents")
        .remove([doc.storage_path]);

      if (storageError) {
        setDocError(`Could not remove PDF from storage: ${storageError.message}`);
        return;
      }

      const { error: deleteError } = await supabase.from("documents").delete().eq("id", doc.id);

      if (deleteError) {
        setDocError(`Could not delete document record: ${deleteError.message}`);
        return;
      }

      if (signedLink?.docId === doc.id) {
        setSignedLink(null);
      }
      onDocumentDeleted(doc.id);
      onNotice(`Deleted ${doc.file_name}.`);
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleAddSuggestedTask = async (suggestion: SuggestedTaskItem, key: string) => {
    const title = suggestion.title.trim();
    if (!title) return;

    const alreadyExists = caseTasks.some(
      (task) => task.title.trim().toLowerCase() === title.toLowerCase(),
    );
    if (alreadyExists) return;

    setDocError(null);
    setAddingTaskKey(key);
    try {
      const { data: created, error } = await supabase
        .from("case_tasks")
        .insert({
          case_id: selectedCase.id,
          created_by: userId,
          title,
          due_date: suggestion.suggested_due_date ?? null,
          is_completed: false,
        })
        .select("*")
        .single();

      if (error || !created) {
        setDocError(`Could not add checklist item: ${error?.message ?? "unknown error"}`);
        return;
      }

      onTaskAdded(created);
      onNotice("Checklist item added from document suggestion.");
    } finally {
      setAddingTaskKey(null);
    }
  };

  return (
    <section className={`${panel} min-w-0 border-t-4 border-t-ink p-4 sm:p-5`}>
      <PanelHeading
        icon="file"
        title="Grounded PDF intelligence"
        extra={
          <Badge>
            {documents.length} {documents.length === 1 ? "PDF" : "PDFs"}
          </Badge>
        }
      />

      <div
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          void handleUploadFile(event.dataTransfer.files[0]);
        }}
        className={`mt-4 flex flex-wrap items-center gap-3 rounded-xl border-[1.5px] border-dashed p-3.5 ${
          dragging ? "border-bronze-dark bg-gold-wash" : "border-control bg-wash"
        }`}
      >
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-primary">
          <Icon name="upload" size={19} />
        </span>
        <div className="min-w-[115px] flex-1">
          <p className="text-sm font-bold">Upload a private PDF</p>
          <p className="text-sm text-muted">PDF only · max 10 MB · encrypted private bucket</p>
        </div>
        <button
          type="button"
          disabled={uploading}
          onClick={() => pickerRef.current?.click()}
          className={`${secondary} px-3`}
        >
          {uploading ? "Uploading…" : "Choose PDF"}
        </button>
        <input
          ref={pickerRef}
          type="file"
          accept=".pdf,application/pdf"
          hidden
          onChange={(event) => {
            void handleUploadFile(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
      </div>

      {docError && (
        <p
          role="alert"
          className="mt-3 rounded-md border-l-2 border-bronze bg-wash p-2.5 text-sm font-bold text-ink"
        >
          {docError}
        </p>
      )}

      {documents.length > 0 && (
        <div className="mt-3 grid gap-2">
          {documents.length > 1 && (
            <Label label="Selected PDF">
              <select
                value={selectedDoc?.id ?? ""}
                onChange={(event) => {
                  setSelectedDocId(event.target.value);
                  setSignedLink(null);
                  setDocError(null);
                }}
                className={field}
              >
                {documents.map((doc) => {
                  const analysis = analyses.find((a) => a.document_id === doc.id);
                  return (
                    <option key={doc.id} value={doc.id}>
                      {doc.file_name}
                      {analysis ? ` (${analysis.status})` : ""}
                    </option>
                  );
                })}
              </select>
            </Label>
          )}

          {selectedDoc && (
            <div className="rounded-lg border border-line bg-paper/60 p-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <Icon name="file" size={16} className="shrink-0 text-primary" />
                    <strong className="[overflow-wrap:anywhere]">{selectedDoc.file_name}</strong>
                    <span className="text-muted">{formatBytes(selectedDoc.file_size_bytes)}</span>
                  </p>
                  <p className="mt-1 font-mono text-xs text-muted">
                    Uploaded {formatDate(selectedDoc.created_at)}
                  </p>
                </div>
                {latestAnalysis && (
                  <Badge tone={analysisStatusTone(latestAnalysis.status)}>
                    {latestAnalysis.status}
                  </Badge>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={openingSignedUrl || isDeleting}
                  onClick={() => void handleViewPdf(selectedDoc)}
                  className={`${secondary} px-3`}
                >
                  <Icon name="eye" size={16} />
                  {openingSignedUrl ? "Creating link…" : "View / Download PDF"}
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing || isDeleting || uploading}
                  onClick={() => void runAnalysis(selectedDoc.id)}
                  className={`${secondary} px-3`}
                >
                  <Icon name="spark" size={16} />
                  {isAnalyzing ? "Analyzing…" : latestAnalysis ? "Re-analyze" : "Analyze PDF"}
                </button>
                <button
                  type="button"
                  disabled={isDeleting || isAnalyzing}
                  onClick={() => void handleDeleteDoc(selectedDoc)}
                  aria-label={`Delete ${selectedDoc.file_name}`}
                  className={`${secondary} px-3 text-muted hover:text-ink`}
                >
                  <Icon name="trash" size={16} />
                  {isDeleting ? "Deleting…" : "Delete"}
                </button>
              </div>

              {signedLink && signedLink.docId === selectedDoc.id && (
                <p className="mt-2 text-xs text-muted">
                  Temporary signed link ready (expires in 5 minutes):{" "}
                  <a
                    href={signedLink.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-primary underline"
                  >
                    Open PDF in new tab
                  </a>
                </p>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-3 border-t border-line pt-3">
        <h3 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="spark" size={17} className="text-ember" />
          Grounded AI summary
        </h3>
        {isAnalyzing && <Badge tone="amber">Processing…</Badge>}
      </div>

      {!selectedDoc ? (
        <p className="mt-3 rounded-lg bg-paper p-3 text-sm leading-6 text-muted">
          No PDFs uploaded for this case yet. Upload a text-based PDF above to store it privately
          and generate a grounded summary.
        </p>
      ) : isAnalyzing && !latestAnalysis ? (
        <div role="status" className="mt-3 rounded-lg border border-line bg-wash p-4 text-sm">
          <p className="font-bold text-ink">Extracting text and generating grounded summary…</p>
          <p className="mt-1 text-muted">
            Checking selectable text in your private PDF and citing only explicit facts.
          </p>
        </div>
      ) : !latestAnalysis ? (
        <p className="mt-3 rounded-lg bg-paper p-3 text-sm leading-6 text-muted">
          No analysis stored yet for this PDF. Click <strong>Analyze PDF</strong> above to extract
          and summarise its text.
        </p>
      ) : latestAnalysis.status === "needs_ocr" ? (
        <div
          role="status"
          className="mt-3 flex gap-2.5 rounded-lg border border-marigold bg-honey p-3.5 text-sm leading-5 text-ink"
        >
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-ember" />
          <div>
            <Badge tone="amber">needs_ocr</Badge>
            <p className="mt-2 leading-6">
              {latestAnalysis.plain_overview ||
                "This PDF appears to be a scanned image or contains no selectable text. Upload a text-selectable PDF or run OCR before summarising."}
            </p>
          </div>
        </div>
      ) : latestAnalysis.status === "failed" ? (
        <div
          role="alert"
          className="mt-3 flex gap-2.5 rounded-lg border border-control bg-wash p-3.5 text-sm leading-5 text-ink"
        >
          <Icon name="info" size={18} className="mt-0.5 shrink-0 text-ember" />
          <div>
            <Badge tone="red">failed</Badge>
            <p className="mt-2 leading-6 text-muted">
              {latestAnalysis.plain_overview ||
                "Document analysis could not be completed. Click Re-analyze to try again."}
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-3 grid gap-4">
          <div className="rounded-lg border border-line bg-wash p-3">
            <h4 className="font-display text-lg font-semibold">Plain-Language Overview</h4>
            <p className="mt-1 text-sm leading-6 text-muted">
              {latestAnalysis.plain_overview || "No overview provided."}
            </p>
          </div>

          {latestAnalysis.parties_and_dates.length > 0 && (
            <div>
              <h4 className="mb-1 font-display text-lg font-semibold">
                Parties &amp; Dates Mentioned
              </h4>
              <div className="divide-y divide-line">
                {latestAnalysis.parties_and_dates.map((fact, idx) => (
                  <details key={`${fact.label}-${idx}`} className="text-sm">
                    <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-sm py-1.5">
                      <span>
                        <span className="font-bold">{fact.label}:</span>{" "}
                        <span className="text-muted">{fact.value}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-md bg-sand px-1.5 py-0.5 font-mono text-xs font-semibold text-ink">
                        {fact.source_reference}
                        <Icon name="chevron" size={14} />
                      </span>
                    </summary>
                    {fact.source_quote && (
                      <blockquote className="mb-2 border-l-2 border-teal-civic pl-2 text-muted">
                        {fact.source_quote}
                      </blockquote>
                    )}
                  </details>
                ))}
              </div>
            </div>
          )}

          {latestAnalysis.key_takeaways.length > 0 && (
            <div>
              <h4 className="text-sm font-bold">Key Takeaways</h4>
              <ul className="mt-1.5 grid gap-2 text-sm leading-6 text-muted">
                {latestAnalysis.key_takeaways.map((item, idx) => (
                  <li key={`${item.text}-${idx}`} className="rounded-lg bg-paper p-2.5">
                    <p className="text-ink">{item.text}</p>
                    {item.source_reference && (
                      <p className="mt-1 font-mono text-xs text-muted">
                        Citation: {item.source_reference}
                        {item.source_quote ? ` — “${item.source_quote}”` : ""}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {latestAnalysis.suggested_tasks.length > 0 && (
            <div>
              <h4 className="text-sm font-bold">Suggested Checklist Items</h4>
              <ul className="mt-2 grid gap-1.5">
                {latestAnalysis.suggested_tasks.map((item, index) => {
                  const key = `${latestAnalysis.id}-${index}`;
                  const added = caseTasks.some(
                    (task) => task.title.trim().toLowerCase() === item.title.trim().toLowerCase(),
                  );
                  const busy = addingTaskKey === key;
                  return (
                    <li
                      key={key}
                      className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5 rounded-lg bg-paper px-3 py-2 text-sm"
                    >
                      <div className="min-w-0 flex-1 basis-44">
                        <p className="font-medium text-ink">{item.title}</p>
                        {(item.rationale || item.source_reference) && (
                          <p className="mt-0.5 text-xs text-muted">
                            {item.rationale}
                            {item.rationale && item.source_reference ? " · " : ""}
                            {item.source_reference && (
                              <span className="font-mono">{item.source_reference}</span>
                            )}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={added || busy}
                        onClick={() => void handleAddSuggestedTask(item, key)}
                        className={`${secondary} px-2.5 disabled:bg-paper disabled:text-muted`}
                      >
                        <Icon name={added ? "check" : "plus"} size={15} />
                        {added ? "Added" : busy ? "Adding…" : "+ Add to checklist"}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {latestAnalysis.not_found_items.length > 0 && (
            <div className="flex gap-2 rounded-lg border-[1.5px] border-dashed border-marigold bg-honey p-3 text-sm leading-5 text-ink">
              <Icon name="info" size={17} className="mt-0.5 shrink-0 text-ember" />
              <div>
                <h4 className="font-display text-lg font-semibold">Not Found / Missing Details</h4>
                <ul className="mt-1 list-disc pl-5">
                  {latestAnalysis.not_found_items.map((missing, idx) => (
                    <li key={`${missing}-${idx}`}>{missing}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <p className="border-t border-line pt-2 text-xs text-muted">
            {latestAnalysis.model_disclaimer}
          </p>
        </div>
      )}
    </section>
  );
}
