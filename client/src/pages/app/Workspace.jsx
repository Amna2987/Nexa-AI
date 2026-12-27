
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Sparkles,
  FileText,
  Quote,
  Loader2,
  Menu,
  PanelRight,
  X,
  Plus,
  MessageSquare,
   Pencil,
  Trash2,
  Check,
  Square
} from "lucide-react";

import { FileIcon, StatusBadge } from "@/components/auth/ui";
import { cn } from "@/lib/utils";
import { useUser } from "../../context/UserContext";
import { toast } from "react-toastify";

// Convert MongoDB messages into the format used by the Workspace UI.
function normalizeMessages(messages = []) {
  if (!Array.isArray(messages)) return [];

  return messages.map((message, index) => ({
    id: message._id?.toString() || `message-${index}`,
    role: message.role === "user" ? "user" : "ai",
    text: message.content || "",
    sources: (message.sources || []).map((source, sourceIndex) => ({
      id:
        source.documentId?.toString() ||
        source.id ||
        `source-${sourceIndex}`,
      name: source.name || "Document source",
      marker: source.marker || `S${sourceIndex + 1}`,
      chunkIndexes: source.chunkIndexes || [],
    })),
    streaming: message.status === "streaming",
    error: message.status === "failed",
  }));
}

function normalizeSources(sources = []) {
  if (!Array.isArray(sources)) return [];

  return sources.map((source, index) => ({
    id:
      source.id ||
      source.documentId?.toString() ||
      `source-${index}`,
    name: source.name || "Document source",
    marker: source.marker || `S${index + 1}`,
    chunkIndexes: source.chunkIndexes || [],
  }));
}

function Workspace() {
  const [msgs, setMsgs] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [active, setActive] = useState(null);
  const [mobilePanel, setMobilePanel] = useState(null);
  const [editingConversationId, setEditingConversationId] = useState(null);
const [renameTitle, setRenameTitle] = useState("");

  const endRef = useRef(null);
  const requestRef = useRef(false);
  const controllerRef = useRef(null);

  const {
    documents = [],
    askAiStream,
    conversations = [],
    activeConversation,
    conversationStatus,
    getConversations,
    createConversation,
    openConversation,
    setActiveConversation,
      renameConversation,
  deleteConversation,
  } = useUser();

  const activeConversationId = activeConversation?._id?.toString();

  const handleStop = () => {
  controllerRef.current?.abort();
};

  // Only use documents that have finished processing.
  const readyDocuments = Array.isArray(documents)
    ? documents.filter((doc) => doc.status === "Ready")
    : [];

  // Keep selected document IDs valid.
  useEffect(() => {
    const readyIds = readyDocuments.map((doc) => doc._id);

    setSelectedIds((previous) =>
      previous.filter((id) => readyIds.includes(id))
    );
  }, [documents]);

  // Load saved conversations when Workspace opens.
  useEffect(() => {
    getConversations?.().catch((error) => {
      console.error("Could not load conversation history:", error);
    });
  }, [getConversations]);

  // Automatically scroll to the latest message.
  useEffect(() => {
    endRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [msgs, loading]);

  // Abort a running request if Workspace unmounts.
  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
    };
  }, []);

  // Toggle document selection.
  const toggleDocument = useCallback((documentId) => {
    setSelectedIds((previous) => {
      if (previous.includes(documentId)) {
        return previous.filter((id) => id !== documentId);
      }

      if (previous.length >= 5) {
        return previous;
      }

      return [...previous, documentId];
    });
  }, []);

  // Update a single message by ID.
  const updateMessage = useCallback((messageId, updates) => {
    setMsgs((previous) =>
      previous.map((message) =>
        message.id === messageId
          ? { ...message, ...updates }
          : message
      )
    );
  }, []);

  // Start a completely new conversation.
  const startNewChat = useCallback(() => {
    if (requestRef.current) return;

    setActiveConversation?.(null);
    setMsgs([]);
    setInput("");
    setActive(null);
    setMobilePanel(null);
  }, [setActiveConversation]);

  // Open a previously saved conversation.
  const handleOpenConversation = useCallback(
    async (conversationId) => {
      if (requestRef.current || !conversationId) return;

      try {
        controllerRef.current?.abort();

        const conversation = await openConversation(conversationId);

        if (!conversation) {
          throw new Error("Conversation could not be loaded.");
        }

        setMsgs(normalizeMessages(conversation.messages));

        const savedDocumentIds = (
          conversation.documentIds || []
        ).map((id) => id?._id?.toString() || id?.toString());

        const availableIds = readyDocuments.map((doc) => doc._id);

        setSelectedIds(
          savedDocumentIds.filter((id) => availableIds.includes(id))
        );

        setActive(null);
        setMobilePanel(null);
      } catch (error) {
        console.error("Open conversation error:", error);
      }
    },
    [openConversation, readyDocuments]
  );

  // Ask Nexa AI using the conversation streaming API.
  const ask = async (question) => {
    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || requestRef.current) return;

    const validSelectedIds = selectedIds.filter((id) =>
      readyDocuments.some((doc) => doc._id === id)
    );

    // if (validSelectedIds.length === 0) return;

    requestRef.current = true;

    const userMessageId = crypto.randomUUID();
    const assistantMessageId = crypto.randomUUID();

    const controller = new AbortController();
    controllerRef.current = controller;

    setInput("");
    setLoading(true);
    setActive(null);

    // Add temporary messages immediately for a responsive UI.
    setMsgs((previous) => [
      ...previous,
      {
        id: userMessageId,
        role: "user",
        text: trimmedQuestion,
      },
      {
        id: assistantMessageId,
        role: "ai",
        text: "",
        sources: [],
        streaming: true,
        error: false,
      },
    ]);

    try {
      // Create a MongoDB conversation for the first question.
      let conversation = activeConversation;

      if (!conversation?._id) {
        conversation = await createConversation(validSelectedIds);
      }

      const conversationId = conversation?._id?.toString();

      if (!conversationId) {
        throw new Error("Could not create or find a conversation.");
      }

      // IMPORTANT:
      // The first argument must be the conversation ID.
      await askAiStream(
        conversationId,
        trimmedQuestion,
        validSelectedIds,

        // Receive streamed answer chunks.
        (chunk) => {
          setMsgs((previous) =>
            previous.map((message) =>
              message.id === assistantMessageId
                ? {
                    ...message,
                    text: message.text + chunk,
                  }
                : message
            )
          );
        },

        // Receive source citations.
        (receivedSources) => {
          updateMessage(assistantMessageId, {
            sources: normalizeSources(receivedSources),
          });
        },

        controller.signal
      );

      updateMessage(assistantMessageId, {
        streaming: false,
      });

      // Refresh saved conversation so the UI uses MongoDB message IDs
      // and the exact persisted messages and citations.
      try {
        const savedConversation = await openConversation(conversationId);

        if (savedConversation) {
          setMsgs(normalizeMessages(savedConversation.messages));
        }

        await getConversations();
      } catch (refreshError) {
        console.error(
          "Conversation refresh error:",
          refreshError
        );
      }
    } catch (error) {
      if (error.name === "AbortError") {
  updateMessage(assistantMessageId, {
    streaming: false,
    stopped: true,
  });

  return;
}

      console.error("Nexa AI research error:", error);

      updateMessage(assistantMessageId, {
        text:
          error.message ||
          "Research failed. Please try again.",
        error: true,
        streaming: false,
      });
    } finally {
      requestRef.current = false;
      controllerRef.current = null;
      setLoading(false);
    }
  };

  // Get sources from the latest AI response.
  const latestAiMessage = [...msgs]
    .reverse()
    .find((message) => message.role === "ai");

  const sources = latestAiMessage?.sources || [];

  const handleRename = async (conversation) => {
  const title = renameTitle.trim();

  if (!title) {
    toast.error("Conversation title cannot be empty.");
    return;
  }

  try {
    await renameConversation(conversation._id.toString(), title);

    setEditingConversationId(null);
    setRenameTitle("");

    toast.success("Conversation renamed.");
  } catch (error) {
    toast.error(
      error.response?.data?.message || "Could not rename conversation."
    );
  }
};

const handleDeleteConversation = async (conversation) => {
  const confirmed = window.confirm(
    `Delete "${conversation.title || "New chat"}"? This cannot be undone.`
  );

  if (!confirmed) return;

  try {
    await deleteConversation(conversation._id.toString());

   if (activeConversationId === conversation._id.toString()) {
  setMsgs([]);
  setSelectedIds([]);
  setActive(null);
  setActiveConversation?.(null);
}

    toast.success("Conversation deleted.");
  } catch (error) {
    toast.error(
      error.response?.data?.message || "Could not delete conversation."
    );
  }
};

  return (
    <div className="grid h-[calc(100vh-57px)] md:h-screen lg:grid-cols-[240px_minmax(0,1fr)_300px]">

      {/* DOCUMENT AND CONVERSATION SIDEBAR */}
      <aside className="hidden overflow-y-auto border-r border-border p-4 lg:block">

        <button
          type="button"
          onClick={startNewChat}
          disabled={loading}
          className="mb-5 flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-sm font-medium text-primary-foreground transition hover:brightness-110 disabled:opacity-50"
        >
          <Plus className="size-4" />
          New conversation
        </button>

        {/* CONVERSATION HISTORY */}
        <div className="mb-6">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Recent conversations
          </p>

          {conversationStatus === "loading" && conversations.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Loading conversations...
            </p>
          ) : conversations.length > 0 ? (
            <ul className="space-y-1">
              {conversations.map((conversation) => {
                const id = conversation._id?.toString();

                return (
                  <li
  key={id}
  className={cn(
    "group rounded-lg transition-colors",
    activeConversationId === id && "bg-accent/10"
  )}
>
  {editingConversationId === id ? (
    <div className="space-y-2 p-2">
      <input
        autoFocus
        value={renameTitle}
        onChange={(event) => setRenameTitle(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            handleRename(conversation);
          }

          if (event.key === "Escape") {
            setEditingConversationId(null);
          }
        }}
        className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-xs outline-none focus:border-accent"
      />

      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => setEditingConversationId(null)}
          className="rounded p-1 hover:bg-secondary"
          aria-label="Cancel rename"
        >
          <X className="size-3.5" />
        </button>

        <button
          type="button"
          onClick={() => handleRename(conversation)}
          className="rounded p-1 text-accent hover:bg-secondary"
          aria-label="Save conversation name"
        >
          <Check className="size-3.5" />
        </button>
      </div>
    </div>
  ) : (
    <div className="flex items-center gap-1">
      <button
        type="button"
        disabled={loading}
        onClick={() => handleOpenConversation(id)}
        className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-2 text-left text-xs hover:bg-secondary"
      >
        <MessageSquare className="size-4 shrink-0" />
        <span className="truncate">
          {conversation.title || "New chat"}
        </span>
      </button>

      <button
        type="button"
        disabled={loading}
        title="Rename conversation"
        onClick={() => {
          setEditingConversationId(id);
          setRenameTitle(conversation.title || "");
        }}
        className="rounded p-1.5 opacity-0 hover:bg-secondary group-hover:opacity-100 focus:opacity-100"
      >
        <Pencil className="size-3.5" />
      </button>

      <button
        type="button"
        disabled={loading}
        title="Delete conversation"
        onClick={() => handleDeleteConversation(conversation)}
        className="rounded p-1.5 text-destructive opacity-0 hover:bg-secondary group-hover:opacity-100 focus:opacity-100"
      >
        <Trash2 className="size-3.5" />
      </button>
    </div>
  )}
</li>
                );
              })}
            </ul>
          ) : (
            <p className="text-xs text-muted-foreground">
              Your saved conversations will appear here.
            </p>
          )}
        </div>

        <div className="mb-4 border-t border-border pt-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Select documents
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            Choose up to 5 documents for research.
          </p>

          <p className="mt-2 text-xs font-medium text-accent">
            {selectedIds.length}/5 selected
          </p>
        </div>

        {documents.length === 0 ? (
          <p className="text-xs text-muted-foreground">
            Upload documents to get started.
          </p>
        ) : (
          <ul className="space-y-2">
            {documents.map((doc) => {
              const isReady = doc.status === "Ready";
              const isSelected = selectedIds.includes(doc._id);

              return (
                <li
                  key={doc._id}
                  className={cn(
                    "rounded-lg border p-2 transition-colors",
                    isSelected
                      ? "border-accent bg-accent/10"
                      : "border-transparent hover:bg-secondary",
                    !isReady && "opacity-60"
                  )}
                >
                  <label
                    className={cn(
                      "flex items-start gap-2",
                      isReady
                        ? "cursor-pointer"
                        : "cursor-not-allowed"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={isSelected}
                      disabled={
                        !isReady ||
                        (!isSelected && selectedIds.length >= 5)
                      }
                      onChange={() => toggleDocument(doc._id)}
                      className="mt-1 accent-current"
                    />

                    <FileIcon type={doc.mimetype} />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs">
                        {doc.originalname}
                      </p>

                      <StatusBadge status={doc.status} />
                    </div>
                  </label>
                </li>
              );
            })}
          </ul>
        )}

        {readyDocuments.length === 0 && documents.length > 0 && (
          <p className="mt-4 text-xs text-muted-foreground">
            No processed documents are ready for research yet.
          </p>
        )}
      </aside>

      {/* MAIN CHAT */}
      <section className="flex min-h-0 flex-col">

        {/* MOBILE TOOLBAR */}
        <div className="flex items-center justify-between border-b border-border p-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobilePanel("documents")}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs"
          >
            <Menu className="size-4" />
            Documents ({selectedIds.length})
          </button>

          <button
            type="button"
            onClick={() => setMobilePanel("sources")}
            className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs"
          >
            <PanelRight className="size-4" />
            Sources
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-4 md:p-6">

          {/* EMPTY STATE */}
          {msgs.length === 0 && (
            <div className="mx-auto mt-16 max-w-md animate-fade-up text-center">
              <span className="mx-auto grid size-12 place-items-center rounded-xl bg-accent/15 text-accent animate-float">
                <Sparkles className="size-5" />
              </span>

              <h1 className="mt-4 text-lg font-semibold">
                Ask your documents anything
              </h1>

              <p className="mt-1 text-sm text-muted-foreground">
                Select your documents and ask questions about their content.
              </p>

              <div className="mt-5 rounded-lg border border-border bg-card p-4 text-left text-sm">
                <p className="font-medium">
                  Getting started
                </p>

                <p className="mt-2 text-muted-foreground">
                  1. Select one or more ready documents.
                </p>

                <p className="mt-1 text-muted-foreground">
                  2. Enter your research question below.
                </p>

                <p className="mt-1 text-muted-foreground">
                  3. Nexa AI will analyze the selected documents.
                </p>
              </div>
            </div>
          )}

          {/* CHAT MESSAGES */}
          {msgs.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex animate-fade-up",
                message.role === "user" && "justify-end"
              )}
            >
              <div
                className={cn(
                  "max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
                  message.role === "user"
                    ? "bg-primary text-primary-foreground"
                    : message.error
                    ? "border border-destructive/40 bg-destructive/10"
                    : "border border-border bg-card"
                )}
              >
                {message.role === "ai" && (
                  <div className="mb-2 flex items-center gap-2 text-xs font-medium text-accent">
                    <Sparkles className="size-3" />
                    Nexa AI
                  </div>
                )}

                <p className="whitespace-pre-wrap">
                  {message.text}
                </p>

                {message.role === "ai" &&
                  message.streaming &&
                  !message.text && (
                    <span className="text-muted-foreground">
                      Thinking...
                    </span>
                  )}

                {message.role === "ai" &&
                  message.streaming &&
                  message.text && (
                    <span className="ml-1 inline-block size-2 animate-pulse rounded-full bg-accent" />
                  )}

                {message.role === "ai" &&
                  message.sources?.length > 0 && (
                    <div className="mt-3 border-t border-border pt-3">
                      <p className="mb-2 text-xs font-medium text-muted-foreground">
                        Sources used
                      </p>

                      <div className="flex flex-wrap gap-2">
                        {message.sources.map((source) => (
                          <span
                            key={source.id}
                            className="rounded-md bg-accent/10 px-2 py-1 text-xs text-accent"
                          >
                            {source.marker
                              ? `[${source.marker}] `
                              : ""}
                            {source.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            </div>
          ))}

          {/* LOADING INDICATOR */}
          {loading && (
            <div className="flex w-fit animate-fade-up items-center gap-2 rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-accent" />
              Researching your documents...
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* CHAT INPUT */}
        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask(input);
          }}
          className="border-t border-border p-4"
        >
         {selectedIds.length === 0 && (
  <p className="mb-2 text-xs text-muted-foreground">
    Select a document for document research, or ask a question about this conversation.
  </p>
)}

          <div className="flex items-center gap-2 rounded-xl border border-border bg-card p-2 transition-shadow focus-within:shadow-glow">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Ask a question about your documents..."
              aria-label="Your question"
              disabled={loading}
              className="flex-1 bg-transparent px-2 text-sm outline-hidden placeholder:text-muted-foreground disabled:opacity-60"
            />

           {loading ? (
  <button
    type="button"
    onClick={handleStop}
    aria-label="Stop generation"
    title="Stop generation"
    className="grid size-8 place-items-center rounded-lg border border-destructive text-destructive transition hover:bg-destructive/10"
  >
    <Square className="size-3.5 fill-current" />
  </button>
) : (
  <button
    type="submit"
    aria-label="Send"
    disabled={!input.trim()}
    className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground transition-all hover:brightness-110 active:scale-90 disabled:opacity-40"
  >
    <ArrowUp className="size-4" />
  </button>
)}
          </div>
        </form>
      </section>

      {/* SOURCES SIDEBAR */}
      <aside className="hidden overflow-y-auto border-l border-border p-4 lg:block">
        <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Sources
        </p>

        {sources.length > 0 ? (
          <div className="space-y-2">
            {sources.map((source) => (
              <SourceCard
                key={source.id}
                source={source}
                open={active === source.id}
                onClick={() =>
                  setActive(
                    active === source.id ? null : source.id
                  )
                }
              />
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Sources will appear here after you ask a question.
          </p>
        )}
      </aside>

      {/* MOBILE SIDE PANEL */}
      {mobilePanel && (
        <div className="fixed inset-0 z-50 bg-black/50 lg:hidden">
          <div className="absolute inset-y-0 right-0 flex w-[85%] max-w-sm flex-col border-l border-border bg-background shadow-xl">
            <div className="flex items-center justify-between border-b border-border p-4">
              <h2 className="text-sm font-semibold">
                {mobilePanel === "documents"
                  ? "Select documents"
                  : "Research sources"}
              </h2>

              <button
                type="button"
                onClick={() => setMobilePanel(null)}
                aria-label="Close panel"
                className="rounded-lg p-2 hover:bg-secondary"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {mobilePanel === "documents" ? (
                <>
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground"
                  >
                    <Plus className="size-4" />
                    New conversation
                  </button>

                  <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Recent conversations
                  </p>

                  
{conversations.map((conversation) => {
  const id = conversation._id?.toString();
  const isEditing = editingConversationId === id;

  return (
    <div
      key={id}
      className={cn(
        "rounded-lg border border-border p-2",
        activeConversationId === id && "border-accent bg-accent/10"
      )}
    >
      {isEditing ? (
        <div className="space-y-2">
          <input
            autoFocus
            value={renameTitle}
            onChange={(event) => setRenameTitle(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleRename(conversation);
              }

              if (event.key === "Escape") {
                setEditingConversationId(null);
                setRenameTitle("");
              }
            }}
            placeholder="Conversation name"
            aria-label="Conversation name"
            className="w-full rounded-md border border-border bg-background px-2 py-2 text-sm outline-none focus:border-accent"
          />

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setEditingConversationId(null);
                setRenameTitle("");
              }}
              className="rounded p-2 hover:bg-secondary"
              aria-label="Cancel rename"
            >
              <X className="size-4" />
            </button>

            <button
              type="button"
              disabled={!renameTitle.trim()}
              onClick={() => handleRename(conversation)}
              className="rounded p-2 text-accent hover:bg-secondary disabled:opacity-40"
              aria-label="Save conversation name"
            >
              <Check className="size-4" />
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1">
          <button
            type="button"
            disabled={loading}
            onClick={() => handleOpenConversation(id)}
            className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs"
          >
            <MessageSquare className="size-4 shrink-0" />
            <span className="truncate">
              {conversation.title || "New chat"}
            </span>
          </button>

          <button
            type="button"
            disabled={loading}
            title="Rename conversation"
            aria-label="Rename conversation"
            onClick={() => {
              setEditingConversationId(id);
              setRenameTitle(conversation.title || "");
            }}
            className="rounded p-2 hover:bg-secondary disabled:opacity-40"
          >
            <Pencil className="size-4" />
          </button>

          <button
            type="button"
            disabled={loading}
            title="Delete conversation"
            aria-label="Delete conversation"
            onClick={() => handleDeleteConversation(conversation)}
            className="rounded p-2 text-destructive hover:bg-secondary disabled:opacity-40"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      )}
    </div>
  );
})}


                  <div className="border-t border-border pt-3">
                    <p className="text-xs text-muted-foreground">
                      Choose up to five ready documents.
                      {` ${selectedIds.length}/5 selected.`}
                    </p>
                  </div>

                  {documents.map((doc) => {
                    const ready = doc.status === "Ready";
                    const selected = selectedIds.includes(doc._id);

                    return (
                      <label
                        key={doc._id}
                        className="flex items-center gap-3 rounded-lg border border-border p-3"
                      >
                        <input
                          type="checkbox"
                          checked={selected}
                          disabled={
                            !ready ||
                            (!selected && selectedIds.length >= 5)
                          }
                          onChange={() => toggleDocument(doc._id)}
                        />

                        <FileIcon type={doc.mimetype} />

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-xs">
                            {doc.originalname}
                          </p>
                          <StatusBadge status={doc.status} />
                        </div>
                      </label>
                    );
                  })}
                </>
              ) : sources.length > 0 ? (
                sources.map((source) => (
                  <SourceCard
                    key={source.id}
                    source={source}
                    open={active === source.id}
                    onClick={() =>
                      setActive(
                        active === source.id ? null : source.id
                      )
                    }
                  />
                ))
              ) : (
                <p className="text-sm text-muted-foreground">
                  Sources will appear after your first research question.
                </p>
              )}
            </div>
          </div>

          <button
            type="button"
            aria-label="Close panel"
            onClick={() => setMobilePanel(null)}
            className="absolute inset-0 -z-10 size-full cursor-default"
          />
        </div>
      )}
    </div>
  );
}

function SourceCard({ source, open, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "w-full rounded-lg border bg-card p-3 text-left transition-all duration-300",
        open
          ? "border-accent/60 shadow-glow"
          : "border-border hover:border-accent/40"
      )}
    >
      <p className="flex items-center gap-2 text-xs">
        <FileText className="size-4 shrink-0 text-accent" />
        <span className="truncate">
          [{source.marker}] {source.name}
        </span>
      </p>

      <div
        className={cn(
          "grid transition-all duration-300",
          open
            ? "mt-2 grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        )}
      >
        <p className="overflow-hidden text-xs leading-relaxed text-muted-foreground">
          <Quote className="mr-1 inline size-3 text-accent" />
          This document was included as a source for the research response.
        </p>
      </div>
    </button>
  );
}

export default Workspace;
