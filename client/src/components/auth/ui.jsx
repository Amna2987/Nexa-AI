
import {
  FileText,
  FileType2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  UploadCloud,
  Sparkles,
} from "lucide-react";

import { cn } from "@/lib/utils";

// LOGO
export function Logo({ className }) {
  return (
    <span
      className={cn(
        "flex items-center gap-2 font-semibold tracking-tight",
        className
      )}
    >
      <span className="grid size-7 place-items-center rounded-lg bg-primary text-primary-foreground shadow-glow">
        <Sparkles className="size-4" />
      </span>
      Nexa AI
    </span>
  );
}

// CARD
export function Card({ children, className, delay = 0 }) {
  return (
    <div
      className={cn(
        "animate-fade-up rounded-xl border border-border bg-card p-5",
        className
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      {children}
    </div>
  );
}

// FILE ICON
export function FileIcon({ type }) {
  const isPdf =
    type === "PDF" ||
    type === "application/pdf" ||
    type?.toLowerCase().includes("pdf");

  const Icon = isPdf ? FileText : FileType2;

  return (
    <span
      className={cn(
        "grid size-9 shrink-0 place-items-center rounded-lg",
        isPdf
          ? "bg-primary/15 text-primary"
          : "bg-accent/15 text-accent"
      )}
    >
      <Icon className="size-4" />
    </span>
  );
}

// DOCUMENT STATUS
const statusStyle = {
  Uploading: "bg-primary/15 text-primary",
  Uploaded: "bg-muted text-muted-foreground",
  Processing: "bg-warning/15 text-warning",
  Ready: "bg-success/15 text-success",
  Failed: "bg-destructive/15 text-destructive",
};

const statusIcons = {
  Uploading: Loader2,
  Uploaded: CheckCircle2,
  Processing: Loader2,
  Ready: CheckCircle2,
  Failed: AlertCircle,
};

export function StatusBadge({ status }) {
  const Icon = statusIcons[status] || AlertCircle;

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium",
        statusStyle[status] || "bg-muted text-muted-foreground"
      )}
    >
      <Icon
        className={cn(
          "size-3",
          (status === "Uploading" || status === "Processing") &&
            "animate-spin"
        )}
      />
      {status || "Unknown"}
    </span>
  );
}

// BUTTON
export function Button({
  children,
  variant = "primary",
  className,
  ...props
}) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.97] disabled:opacity-50",
        variant === "primary"
          ? "bg-primary text-primary-foreground hover:shadow-glow hover:brightness-110"
          : "border border-border bg-transparent text-foreground hover:bg-secondary",
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
}

// UPLOAD AREA
export function UploadArea({ onFiles }) {
  const handleChange = (e) => {
    const selectedFiles = Array.from(e.target.files || []);

    if (selectedFiles.length) {
      onFiles(selectedFiles);
    }

    // Allows selecting the same file again.
    e.target.value = "";
  };

  return (
    <label className="group flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-card/50 p-8 text-center transition-colors hover:border-primary/60 hover:bg-primary/5">
      <UploadCloud className="size-8 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-1 group-hover:text-primary" />

      <span className="text-sm font-medium">
        Upload a PDF or TXT file, or click to browse
      </span>

      <span className="text-xs text-muted-foreground">
        Up to 10 MB per file
      </span>

      <input
        type="file"
        accept=".pdf,.txt,application/pdf,text/plain"
        className="sr-only"
        onChange={handleChange}
      />
    </label>
  );
}
