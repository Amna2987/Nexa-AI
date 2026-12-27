
import { useEffect, useState } from "react";
import {
  Search,
  FolderOpen,
  RefreshCw,
  Trash2,
} from "lucide-react";

import {
  FileIcon,
  StatusBadge,
  UploadArea,
} from "@/components/auth/ui";

import { useUser } from "../../context/UserContext";

function formatFileSize(bytes) {
  if (typeof bytes !== "number") return "";

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function Documents() {
  const [q, setQ] = useState("");

  const {
    documents,
    documentsStatus,
    uploadStatus,
    uploadDocument,
    getDocuments,
    deleteDocument,
    deleteStatus,
    searchDocuments,
    searchResults,
    searchStatus,
  } = useUser();

  // SEARCH WITH DEBOUNCE
  useEffect(() => {
    const query = q.trim();

    if (!query) {
      searchDocuments("").catch(() => {});
      return;
    }

    const timer = setTimeout(() => {
      searchDocuments(query).catch(() => {});
    }, 300);

    return () => clearTimeout(timer);
  }, [q, searchDocuments]);

  // Show normal documents or filtered search results.
  const displayedDocuments = q.trim()
    ? searchResults
    : documents;

  // UPLOAD DOCUMENT
  const add = async (files) => {
    const file = files[0];

    if (!file) return;

    const formData = new FormData();
    formData.append("document", file);

    try {
      const result = await uploadDocument(formData);
      console.log("Document uploaded:", result);
    } catch (error) {
      console.error(
        "Error uploading document:",
        error.response?.data || error.message
      );
    }
  };

  // DELETE DOCUMENT
  const handleDelete = async (documentId) => {
    if (!documentId) return;

    try {
      await deleteDocument(documentId);
    } catch (error) {
      console.error(
        "Error deleting document:",
        error.response?.data || error.message
      );
    }
  };

  const isLoading =
    documentsStatus === "loading" ||
    (q.trim() && searchStatus === "searching");

  return (
    <div className="mx-auto max-w-5xl p-6 md:p-10">
      <h1 className="text-2xl font-semibold tracking-tight">
        Documents
      </h1>

      <p className="mt-1 text-sm text-muted-foreground">
        Upload PDFs and text files to make them searchable.
      </p>

      <div className="mt-6">
        <UploadArea onFiles={add} />
      </div>

      {uploadStatus === "loading" && (
        <p className="mt-2 text-xs text-muted-foreground">
          Uploading your document...
        </p>
      )}

      <div className="mt-6 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 transition-shadow focus-within:shadow-glow">
        <Search className="size-4 text-muted-foreground" />

        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search documents"
          aria-label="Search documents"
          className="flex-1 bg-transparent text-sm outline-hidden placeholder:text-muted-foreground"
        />
      </div>

      <ul className="mt-4 divide-y divide-border rounded-xl border border-border bg-card">

        {/* INITIAL DOCUMENT LOADING / SEARCH LOADING */}
        {isLoading && (
          <li className="p-10 text-center text-sm text-muted-foreground">
            {q.trim()
              ? "Searching documents..."
              : "Loading documents..."}
          </li>
        )}

        {/* DOCUMENT FETCH ERROR */}
        {!q.trim() &&
          documentsStatus === "error" &&
          documents.length === 0 && (
            <li className="flex flex-col items-center gap-3 p-10 text-center">
              <p className="text-sm text-destructive">
                Could not load your documents.
              </p>

              <button
                type="button"
                onClick={() => getDocuments().catch(() => {})}
                className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-secondary"
              >
                <RefreshCw className="size-4" />
                Try again
              </button>
            </li>
          )}

        {/* SEARCH ERROR */}
        {q.trim() && searchStatus === "error" && (
          <li className="p-10 text-center text-sm text-destructive">
            Could not search documents. Please try again.
          </li>
        )}

        {/* DOCUMENT LIST */}
        {!isLoading &&
          searchStatus !== "error" &&
          displayedDocuments.map((d, i) => (
            <li
              key={d._id || d.publicId}
              style={{ animationDelay: `${i * 50}ms` }}
              className="group grid animate-fade-up grid-cols-[auto_minmax(0,1fr)_auto_auto] items-center gap-3 p-3 transition-colors hover:bg-secondary/60"
            >
              <FileIcon type={d.mimetype} />

              <div className="min-w-0">
                <p className="truncate text-sm">
                  {d.originalname}
                </p>

                <p className="text-xs text-muted-foreground">
                  {d.mimetype === "application/pdf" ? "PDF" : "TXT"}
                  {" · "}
                  {formatFileSize(d.size)}
                </p>
              </div>

              <StatusBadge status={d.status || "Uploaded"} />

              <button
                type="button"
                aria-label={`Delete ${d.originalname}`}
                title="Delete document"
                disabled={deleteStatus === "loading"}
                onClick={() => handleDelete(d._id)}
                className="rounded-md p-2 text-muted-foreground transition-all hover:bg-destructive/15 hover:text-destructive active:scale-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}

        {/* EMPTY STATE */}
        {!isLoading &&
          searchStatus !== "error" &&
          documentsStatus !== "error" &&
          displayedDocuments.length === 0 && (
            <li className="flex flex-col items-center gap-2 p-10 text-center animate-fade-up">
              <FolderOpen className="size-8 text-muted-foreground" />

              <p className="text-sm font-medium">
                {q.trim()
                  ? "No documents match your search"
                  : "No documents yet"}
              </p>

              <p className="text-xs text-muted-foreground">
                {q.trim()
                  ? "Try a different name."
                  : "Upload a PDF or TXT file to get started."}
              </p>
            </li>
          )}
      </ul>
    </div>
  );
}

export default Documents;
