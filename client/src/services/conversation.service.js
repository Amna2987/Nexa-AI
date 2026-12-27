import api, {
  API_BASE_URL,
  getAccessToken,
} from "../api/axios";

function unwrapResponse(response) {
  const body = response.data;
  return body?.data ?? body;
}

export const ConversationServices = {
  getAll: () =>
    api.get("user/conversations").then(unwrapResponse),

  getById: (id) =>
    api.get(`user/conversations/${id}`).then(unwrapResponse),

  create: (documentIds = []) =>
    api
      .post("user/conversations", { documentIds })
      .then(unwrapResponse),

  rename: (id, title) =>
    api
      .patch(`user/conversations/${id}`, { title })
      .then(unwrapResponse),

  delete: (id) =>
    api.delete(`user/conversations/${id}`).then(unwrapResponse),

  askStream: async (
    conversationId,
    question,
    documentIds,
    onChunk,
    onSources,
    signal
  ) => {
    const token = getAccessToken();

    const response = await fetch(
      `${API_BASE_URL.replace(/\/+$/, "")}/user/conversations/${conversationId}/research/stream`,
      {
        method: "POST",
        credentials: "include",
        signal,
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
          "X-Requested-With": "XMLHttpRequest",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          q: question,
          documentIds,
        }),
      }
    );

    if (!response.ok) {
      let message = "AI research request failed.";

      try {
        const body = await response.json();
        message = body.message || message;
      } catch {}

      throw new Error(message);
    }

    if (!response.body) {
      throw new Error("Streaming is not supported by this browser.");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    let buffer = "";
    let completed = false;

    const processEvent = (rawEvent) => {
      if (!rawEvent.trim()) return;

      let eventName = "message";
      const dataLines = [];

      for (const line of rawEvent.split(/\r?\n/)) {
        if (line.startsWith("event:")) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith("data:")) {
          dataLines.push(line.slice(5).trimStart());
        }
      }

      if (!dataLines.length) return;

      const payload = JSON.parse(dataLines.join("\n"));

      switch (eventName) {
        case "chunk":
          if (typeof payload.text === "string") {
            onChunk(payload.text);
          }
          break;

        case "sources":
          onSources(
            Array.isArray(payload.sources) ? payload.sources : []
          );
          break;

        case "done":
          completed = true;
          break;

        case "error":
          throw new Error(payload.message || "Research failed.");

        default:
          break;
      }
    };

    try {
      while (true) {
        const { value, done } = await reader.read();

        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";

        for (const event of events) {
          processEvent(event);
        }
      }

      buffer += decoder.decode();

      if (buffer.trim()) {
        processEvent(buffer);
      }

      if (!completed) {
        throw new Error(
          "Research ended before completion. Please try again."
        );
      }
    } finally {
      reader.releaseLock();
    }
  },
};