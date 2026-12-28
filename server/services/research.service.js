
const mongoose = require("mongoose");

const Document = require("../models/Document.model");
const { AppError } = require("../utils/errors");

const retrieveKnowledge = require("./retrieveKnowledge");

const {
  generateResearchAnswer,
  generateResearchAnswerStream,
} = require("./gemini.service");

const NO_EVIDENCE_ANSWER =
  "I couldn't find enough relevant information in the selected documents to answer this question. Try rephrasing your question or selecting another document.";

/**
 * Keep only sources whose markers are cited in the generated answer.
 *
 * Also removes invalid citation markers that do not exist
 * in the sources prepared by the backend.
 */
function validateCitations(answer, sources) {
  const validMarkers = new Set(
    sources.map((source) => `[${source.marker}]`)
  );

  const citedMarkers = new Set(
    [...answer.matchAll(/\[S\d+\]/g)].map(
      (match) => match[0]
    )
  );

  const usedSources = sources.filter((source) =>
    citedMarkers.has(`[${source.marker}]`)
  );

  const cleanedAnswer = answer.replace(
    /\[S\d+\]/g,
    (marker) => (validMarkers.has(marker) ? marker : "")
  );

  return {
    answer: cleanedAnswer.trim(),
    sources: usedSources,
  };
}

/**
 * Prepare document evidence and source references.
 */
async function prepareResearch(question, documentIds, userId) {
  if (typeof question !== "string" || !question.trim()) {
    throw new AppError("Please enter a research question.");
  }

  const trimmedQuestion = question.trim();

  if (trimmedQuestion.length > 2000) {
    throw new AppError("Question cannot exceed 2000 characters.");
  }

  if (!Array.isArray(documentIds) || documentIds.length === 0) {
    throw new AppError("Please select at least one document.");
  }

  const uniqueIds = [...new Set(documentIds)];

  if (uniqueIds.length > 5) {
    throw new AppError("You can select a maximum of 5 documents.");
  }

  if (
    uniqueIds.some(
      (id) =>
        typeof id !== "string" ||
        !mongoose.Types.ObjectId.isValid(id)
    )
  ) {
    throw new AppError("One or more document IDs are invalid.");
  }

  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError("Invalid user.");
  }

  // Verify ownership and processing status.
  const documents = await Document.find({
    _id: { $in: uniqueIds },
    user: userId,
    status: "Ready",
  }).select("_id originalname status");

  if (documents.length !== uniqueIds.length) {
    throw new AppError(
      "Some selected documents are unavailable or not ready."
    );
  }

  // Retrieve relevant document chunks.
  const chunks = await retrieveKnowledge(
    trimmedQuestion,
    userId,
    uniqueIds,
    8
  );

  // No relevant evidence found.
  if (!chunks.length) {
    return {
      question: trimmedQuestion,
      context: "",
      sources: [],
    };
  }

  const sourceMap = new Map();

  // Build document context and assign source markers.
  const context = chunks
    .map((chunk) => {
      const documentId = chunk.documentId.toString();

      if (!sourceMap.has(documentId)) {
        const document = documents.find(
          (item) => item._id.toString() === documentId
        );

        if (!document) {
          return "";
        }

        sourceMap.set(documentId, {
          id: document._id,
          name: document.originalname,
          marker: `S${sourceMap.size + 1}`,
          chunkIndexes: [],
        });
      }

      const source = sourceMap.get(documentId);

      source.chunkIndexes.push(chunk.chunkIndex);

      return `
[SOURCE ${source.marker}]
DOCUMENT: ${chunk.source}
CHUNK: ${chunk.chunkIndex + 1}
WORD RANGE: ${chunk.startWord ?? "N/A"} - ${chunk.endWord ?? "N/A"}
CONTENT:
${chunk.text}
`;
    })
    .filter(Boolean)
    .join("\n\n");

  if (!context.trim()) {
    throw new AppError(
      "Unable to prepare document content for research."
    );
  }

  const sources = [...sourceMap.values()].map((source) => ({
    id: source.id,
    name: source.name,
    marker: source.marker,
    chunkIndexes: [...new Set(source.chunkIndexes)].sort(
      (a, b) => a - b
    ),
  }));

  return {
    question: trimmedQuestion,
    context,
    sources,
  };
}

/**
 * Non-streaming research.
 */
exports.researchService = async (
  question,
  documentIds,
  userId,
  conversationContext = "",
  sourceMode = "documents"
) => {
  // Conversation-only mode.
  if (sourceMode === "conversation") {
    const answer = await generateResearchAnswer(
      question,
      "",
      conversationContext,
      "conversation"
    );

    return {
      answer,
      sources: [],
    };
  }

  // Document research mode.
  const research = await prepareResearch(
    question,
    documentIds,
    userId
  );

  // Return a deterministic answer when retrieval finds no evidence.
  if (!research.context) {
    return {
      answer: NO_EVIDENCE_ANSWER,
      sources: [],
    };
  }

  const generatedAnswer = await generateResearchAnswer(
    research.question,
    research.context,
    conversationContext,
    "documents"
  );

  // Validate citations and return only cited sources.
  const validated = validateCitations(
    generatedAnswer,
    research.sources
  );

  return {
    answer: validated.answer,
    sources: validated.sources,
  };
};

/**
 * Streaming research.
 */
exports.researchStreamService = async (
  question,
  documentIds,
  userId,
  onChunk,
  conversationContext = "",
  sourceMode = "documents"
) => {
  console.log("RESEARCH SERVICE SOURCE MODE:", sourceMode);
  console.log("RESEARCH SERVICE DOCUMENT IDS:", documentIds);

  // Conversation-only mode.
  if (sourceMode === "conversation") {
    console.log("RUNNING CONVERSATION-ONLY RESEARCH");

    const answer = await generateResearchAnswerStream(
      question,
      "",
      onChunk,
      conversationContext,
      "conversation"
    );

    return {
      answer,
      sources: [],
    };
  }

  // Document research mode.
  const research = await prepareResearch(
    question,
    documentIds,
    userId
  );

  // No evidence found: send deterministic response.
  if (!research.context) {
    await onChunk(NO_EVIDENCE_ANSWER);

    return {
      answer: NO_EVIDENCE_ANSWER,
      sources: [],
    };
  }

  const generatedAnswer = await generateResearchAnswerStream(
    research.question,
    research.context,
    onChunk,
    conversationContext,
    "documents"
  );

  // Validate the completed answer before returning sources.
  const validated = validateCitations(
    generatedAnswer,
    research.sources
  );

  return {
    answer: validated.answer,
    sources: validated.sources,
  };
};
