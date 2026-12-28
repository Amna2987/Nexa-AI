import api from "../api/axios";
import { getAccessToken } from "../api/axios";
import { API_BASE_URL } from "../api/axios";

function unwrapResponse(response) {
  const body = response.data;
  return body?.data ?? body;
}

const getDocuments = () => api.get("user/documents").then(unwrapResponse);
const uploadDocument = (data) => api.post("user/upload-document", data, {
  timeout: 120000,
}).then(unwrapResponse);
const delDocument = (documentId) => api.delete(`user/delete-document/${documentId}`).then(unwrapResponse);
const searchDocuments = (query) => api.get(`user/search-documents?q=${query}`).then(unwrapResponse);
const askAi = (question, documentIds) =>
  api
    .post(
      "user/research",
      {
        q: question,
        documentIds,
      },
      {
        timeout: 90000, // 90 seconds
      }
    )
    .then(unwrapResponse);


const askAiStream = async (
  question,
  documentIds,
  onChunk,
  onSources,
  signal
) => {
  const token = getAccessToken();

  let response;

  try {
    response = await fetch(
      `${API_BASE_URL.replace(/\/+$/, "")}/user/research/stream`,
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
  } catch (error) {
    if (error.name === "AbortError") throw error;

    console.error("Research connection failed:", error);

    throw new Error(
      "Could not connect to Nexa AI. Check your server connection."
    );
  }

  if (!response.ok) {
    let message = "AI research request failed.";

    try {
      const body = await response.json();
      message = body.message || message;
    } catch {
      // Response was not JSON.
    }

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
        throw new Error(
          payload.message || "AI research failed."
        );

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
        "Research connection ended before completion. Please try again."
      );
    }
  } catch (error) {
    if (error.name === "AbortError") throw error;

    throw error;
  } finally {
    reader.releaseLock();
  }
};



export const UserServices = {
  getDocuments,
  uploadDocument,
  delDocument,
  searchDocuments,
  askAi,
  askAiStream,
};

export default UserServices;
