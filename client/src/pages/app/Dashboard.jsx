
import { Link } from "react-router-dom";
import {
  FileText,
  CheckCircle2,
  Upload,
  MessagesSquare,
} from "lucide-react";

import { Card, FileIcon, StatusBadge } from "@/components/auth/ui";
import { useUser } from "../../context/UserContext";
import { useAuth } from "../../context/AuthContext";

export default function Dashboard() {
  const { documents = [] } = useUser();
  const { user } = useAuth();

  const readyDocuments = documents.filter(
    (doc) => doc.status?.toLowerCase() === "ready"
  ).length;

  const displayName =
    user?.username || user?.name || user?.email?.split("@")[0] || "User";

  const stats = [
    {
      label: "Total documents",
      value: documents.length,
      icon: FileText,
    },
    {
      label: "Ready to query",
      value: readyDocuments,
      icon: CheckCircle2,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl p-6 md:p-10">
      {/* HEADER */}
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">
            Welcome back, {displayName}
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            Here's what's happening across your research.
          </p>
        </div>

        <Link
          to="/documents"
          className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-all hover:shadow-glow active:scale-[0.97]"
        >
          <Upload className="size-4" />
          <span className="hidden sm:inline">Upload document</span>
        </Link>
      </div>

      {/* STATISTICS */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <Card key={stat.label} className="lift">
              <div className="flex items-center justify-between">
                <Icon className="size-5 text-accent" />

                <span className="text-3xl font-semibold">
                  {stat.value}
                </span>
              </div>

              <p className="mt-3 text-sm text-muted-foreground">
                {stat.label}
              </p>
            </Card>
          );
        })}
      </div>

      {/* RECENT DOCUMENTS */}
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-medium">Recent documents</h2>

            <Link
              to="/documents"
              className="text-xs text-muted-foreground hover:text-foreground"
            >
              View all
            </Link>
          </div>

          {documents.length === 0 ? (
            <div className="py-8 text-center">
              <FileText className="mx-auto size-8 text-muted-foreground" />

              <p className="mt-3 text-sm text-muted-foreground">
                No documents uploaded yet.
              </p>

              <Link
                to="/documents"
                className="mt-3 inline-block text-sm text-primary hover:underline"
              >
                Upload your first document
              </Link>
            </div>
          ) : (
            <ul className="space-y-1">
              {documents.slice(0, 4).map((doc) => (
                <li
                  key={doc._id || doc.publicId}
                  className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-lg p-2 transition-colors hover:bg-secondary"
                >
                  <FileIcon type={doc.mimetype} />

                  <div className="min-w-0">
                    <p className="truncate text-sm">
                      {doc.originalname}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {doc.size
                        ? `${(doc.size / (1024 * 1024)).toFixed(2)} MB`
                        : "Size unavailable"}
                    </p>
                  </div>

                  <StatusBadge status={doc.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* QUICK ACTION */}
        <Card>
          <h2 className="mb-4 font-medium">Start researching</h2>

          <div className="space-y-3">
            <Link
              to="/workspace"
              className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary"
            >
              <MessagesSquare className="size-5 text-accent" />

              <div>
                <p className="text-sm font-medium">New conversation</p>
                <p className="text-xs text-muted-foreground">
                  Ask questions about your documents.
                </p>
              </div>
            </Link>

            <Link
              to="/documents"
              className="flex items-center gap-3 rounded-lg border border-border p-3 transition-colors hover:bg-secondary"
            >
              <Upload className="size-5 text-accent" />

              <div>
                <p className="text-sm font-medium">Upload documents</p>
                <p className="text-xs text-muted-foreground">
                  Add PDFs and text files.
                </p>
              </div>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
