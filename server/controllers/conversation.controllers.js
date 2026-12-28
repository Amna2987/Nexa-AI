const mongoose = require("mongoose");

const Document = require("../models/Document.model");
const { AppError } = require("../utils/errors");

const {
  createConversation,
  getConversations,
  getOwnedConversation,
  renameConversation,
  deleteConversation,
  RECENT_MESSAGES,
  updateConversationMemory,
} = require("../services/conversation.service");

const { researchStreamService } = require("../services/research.service");

// Send a Server-Sent Event.
function sendEvent(res, event, data) {
  if (res.destroyed || res.writableEnded) {
    return;
  }

  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

// Detect questions or messages that should use conversation context,
// rather than requiring uploaded documents.
function isConversationOnlyQuestion(question) {
  const patterns = [
    // Questions about the user's conversation history.
    /only.*(discussed|mentioned|said|shared).*(conversation|chat|history)/i,
    /(conversation|chat|history).*(only|exclusively)/i,
    /based on our earlier conversation/i,
    /based only on this conversation/i,
    /what did we discuss/i,
    /what did i tell you/i,
    /what have i mentioned/i,
    /from this chat only/i,
    /without using.*(document|resume|pdf)/i,

    // Questions about the user.
    /do you know (anything )?about me/i,
    /what do you know about me/i,
    /tell me about myself/i,
    /what do you remember about me/i,
    /what have you learned about me/i,
    /^(what is|what's)\s+(my\s+)?name\b/i,

    // Personal information shared by the user.
    /^(my name is|i am |i'm |i have |i've |i work |i studied |my degree is|remember that)/i,
  ];

  return patterns.some((pattern) => pattern.test(question.trim()));
}

// Validate selected documents and check ownership.
async function validateDocuments(documentIds, userId) {
  if (!Array.isArray(documentIds) || documentIds.length === 0) {
    throw new AppError("Please select at least one document.");
  }

  const uniqueIds = [...new Set(documentIds)];

  if (
    uniqueIds.length > 5 ||
    uniqueIds.some(
      (id) =>
        typeof id !== "string" ||
        !mongoose.Types.ObjectId.isValid(id)
    )
  ) {
    throw new AppError("Please select between 1 and 5 valid documents.");
  }

  const documents = await Document.find({
    _id: { $in: uniqueIds },
    user: userId,
    status: "Ready",
  }).select("_id");

  if (documents.length !== uniqueIds.length) {
    throw new AppError(
      "Some selected documents are unavailable or not ready."
    );
  }

  return uniqueIds;
}

// Build context from this conversation's previous messages.
function buildConversationContext(conversation) {
  const messages = conversation.messages || [];

  const recentMessages = messages
    .filter((message) => message.content?.trim())
    .slice(-RECENT_MESSAGES);

  const history = recentMessages
    .map((message) => {
      const role = message.role === "user" ? "User" : "Assistant";

      return `${role}: ${message.content}`;
    })
    .join("\n\n");

  return [
    conversation.memorySummary
      ? `OLDER CONVERSATION MEMORY:\n${conversation.memorySummary}`
      : "",

    history ? `RECENT CONVERSATION:\n${history}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");
}

// POST /api/user/conversations

exports.create = async (req, res) => {
  const requestedIds = req.body.documentIds;

  // Validate documents only when at least one ID is provided.
  const documentIds =
    Array.isArray(requestedIds) && requestedIds.length > 0
      ? await validateDocuments(requestedIds, req.user.id)
      : [];

  const conversation = await createConversation(
    req.user.id,
    documentIds
  );

  res.status(201).json({
    success: true,
    data: conversation,
  });
};

// GET /api/user/conversations
exports.list = async (req, res) => {
  const conversations = await getConversations(req.user.id);

  res.status(200).json({
    success: true,
    data: conversations,
  });
};

// GET /api/user/conversations/:id
exports.get = async (req, res) => {
  const conversation = await getOwnedConversation(
    req.params.id,
    req.user.id
  );

  res.status(200).json({
    success: true,
    data: conversation,
  });
};

// PATCH /api/user/conversations/:id
exports.rename = async (req, res) => {
  const conversation = await renameConversation(
    req.params.id,
    req.user.id,
    req.body.title
  );

  res.status(200).json({
    success: true,
    data: conversation,
  });
};

// DELETE /api/user/conversations/:id
exports.remove = async (req, res) => {
  const result = await deleteConversation(
    req.params.id,
    req.user.id
  );

  res.status(200).json({
    success: true,
    data: result,
  });
};

// POST /api/user/conversations/:id/research/stream
exports.researchStream = async (req, res) => {
  const { q, documentIds } = req.body;

  if (typeof q !== "string" || !q.trim()) {
    throw new AppError("Please enter a research question.");
  }

  const question = q.trim();

  if (question.length > 2000) {
    throw new AppError("Question cannot exceed 2000 characters.");
  }

  const conversation = await getOwnedConversation(
    req.params.id,
    req.user.id
  );



// Determine which documents are available for this request.
//
// If the frontend sends an array, trust that selection.
// An empty array means the user selected no documents.
// If documentIds is omitted, use the conversation's saved documents.
const requestedIds = Array.isArray(documentIds)
  ? documentIds
  : (conversation.documentIds || []).map((id) => id.toString());

const hasSelectedDocuments = requestedIds.length > 0;

// Automatically use conversation mode when no documents are selected.
// Also respect questions explicitly asking about conversation history.
const conversationOnly =
  !hasSelectedDocuments || isConversationOnlyQuestion(question);

let selectedIds = [];

if (!conversationOnly) {
  selectedIds = await validateDocuments(
    requestedIds,
    req.user.id
  );
}

console.log("QUESTION:", question);
console.log("DOCUMENT IDS RECEIVED:", documentIds);
console.log("SELECTED IDS:", selectedIds);
console.log(
  "SOURCE MODE:",
  conversationOnly ? "conversation" : "documents"
);

//   let selectedIds = [];

  if (!conversationOnly) {
    // Keep the conversation's saved document selection in sync.
// Explicitly selecting no documents clears the previous selection.
if (Array.isArray(documentIds) && documentIds.length === 0) {
  conversation.documentIds = [];
} else if (!conversationOnly) {
  conversation.documentIds = selectedIds;
}
  }

  // Build context before adding the current question.
  const conversationContext = buildConversationContext(conversation);

  // Save the user's current question.
  conversation.messages.push({
    role: "user",
    content: question,
    status: "complete",
  });

  // Only update selected documents for document research.
  if (!conversationOnly) {
    conversation.documentIds = selectedIds;
  }

  // Set the conversation title from its first message.
  if (
    conversation.title === "New chat" &&
    conversation.messages.length === 1
  ) {
    conversation.title =
      question.length > 60
        ? `${question.slice(0, 57)}...`
        : question;
  }

  const assistantMessage = conversation.messages.create({
    role: "assistant",
    content: "Thinking...",
    status: "streaming",
  });

  const assistantMessageId = assistantMessage._id;

  conversation.messages.push(assistantMessage);
  conversation.lastMessageAt = new Date();

  await conversation.save();

  res.set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });

  res.flushHeaders();

  let streamedText = "";
  let clientDisconnected = false;

  const handleDisconnect = () => {
    if (!res.writableEnded) {
      clientDisconnected = true;
    }
  };

  res.on("close", handleDisconnect);

  try {
    sendEvent(res, "start", {
      conversationId: conversation._id,
      messageId: assistantMessageId,
    });

    console.log("SELECTED IDS:", selectedIds);
console.log(
  "SOURCE MODE:",
  conversationOnly ? "conversation" : "documents"
);

    // Run conversation-only or document research.
    const result = await researchStreamService(
      question,
      selectedIds,
      req.user.id,
      async (text) => {
        if (clientDisconnected || res.destroyed) {
          return;
        }

        streamedText += text;

        sendEvent(res, "chunk", { text });
      },
      conversationContext,
      conversationOnly ? "conversation" : "documents"
    );

    // Reload the conversation before saving the final answer.
    const currentConversation = await getOwnedConversation(
      conversation._id,
      req.user.id
    );

    const savedAssistantMessage =
      currentConversation.messages.id(assistantMessageId);

    if (savedAssistantMessage) {
      savedAssistantMessage.content = result.answer;

      savedAssistantMessage.sources = result.sources.map((source) => ({
        documentId: source.id,
        name: source.name,
        marker: source.marker,
        chunkIndexes: source.chunkIndexes,
      }));

      savedAssistantMessage.status = "complete";
    }

    currentConversation.lastMessageAt = new Date();

    await currentConversation.save();

    // Update memory for this conversation.
    try {
      await updateConversationMemory(currentConversation);
    } catch (memoryError) {
      console.error(
        "Conversation memory update failed:",
        memoryError.message
      );
    }

    if (!clientDisconnected && !res.destroyed) {
      sendEvent(res, "sources", {
        sources: result.sources,
      });

      sendEvent(res, "done", {
        conversationId: conversation._id,
        messageId: assistantMessageId,
      });

      res.end();
    }
  } catch (error) {
    console.error("Conversation research failed:", error.message);

    try {
      const currentConversation = await getOwnedConversation(
        conversation._id,
        req.user.id
      );

      const failedMessage = currentConversation.messages.id(
        assistantMessageId
      );

      if (failedMessage) {
        failedMessage.content =
          streamedText || "The response could not be generated.";

        failedMessage.status = "failed";
      }

      await currentConversation.save();
    } catch (saveError) {
      console.error(
        "Could not save failed conversation message:",
        saveError.message
      );
    }

    if (!clientDisconnected && !res.destroyed && !res.writableEnded) {
      sendEvent(res, "error", {
        message: error.message || "Research failed. Please try again.",
      });

      res.end();
    }
  } finally {
    res.removeListener("close", handleDisconnect);
  }
};