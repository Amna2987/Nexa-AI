
const userServices = require("../services/user.services");
const { AppError } = require("../utils/errors");
const { success } = require("../utils/response.utils");

// get Documents
exports.getDocumentsController = async (req, res) => {

    console.log("req.user", req.user);
  const documents = await userServices.getDocumentsService(req.user.id);
console.log("Documents retrieved CONTROLLER:", documents);

  return success(
    res,
    "Documents retrieved successfully.",
    documents,
    {},
    200
  );
};

// Upload Document
exports.uploadDocumentController = async (req, res) => {

    // console.log("req.file", req.file);
    // console.log("req.user", req.user);
  const document = await userServices.uploadDocumentService(req.file, req.user.id);
// console.log("Document uploaded CONTROLLER:", document);

const message =
  document.status === "Ready"
    ? "Document uploaded and processed successfully."
    : "Document uploaded, but text processing failed.";

return success(
  res,
  message,
  document,
  {},
  201
);

};

// Delete Document
exports.delDocumentController = async (req, res) => {
  const { id } = req.params;

  const result = await userServices.delDocumentService(id, req.user.id);

  return success(
    res,
    "Document deleted successfully.",
    result,
    {},
    200
  );
};


// Search Document
exports.searchDocumentsController = async (req, res) => {
  console.log("Search query:", req.query);
  const { q } = req.query;

  const documents = await userServices.searchDocumentsService(q, req.user.id);

  return success(
    res,
    "Documents searched successfully.",
    documents,
    {},
    200
  );
};


// Research
exports.researchController = async (req, res) => {
  const { q, documentIds } = req.body;

  const result = await userServices.researchService(
    q,
    documentIds,
    req.user.id
  );

  return success(
    res,
    "Research answer generated successfully.",
    result,
    {},
    200
  );
};

/// Research with streaming
exports.researchStreamController = async (req, res) => {
  const { q, documentIds } = req.body;

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  res.flushHeaders();

  const sendEvent = (event, data) => {
    if (res.writableEnded || res.destroyed) return;

    res.write(`event: ${event}\n`);
    res.write(`data: ${JSON.stringify(data)}\n\n`);
  };

  try {
    sendEvent("start", {
      message: "Research started",
    });

    const result = await userServices.researchStreamService(
      q,
      documentIds,
      req.user.id,
      async (text) => {
        sendEvent("chunk", { text });
      }
    );

    sendEvent("sources", {
      sources: result.sources,
    });

    sendEvent("done", {
      message: "Research completed",
    });

    res.end();
  } catch (error) {
    console.error("Research stream controller error:", {
      message: error.message,
      status: error.status,
    });

    sendEvent("error", {
      message:
        error.message ||
        "AI research failed. Please try again.",
    });

    res.end();
  }
};
