
const mongoose = require("mongoose");

const KnowledgeChunk = require("../models/KnowledgeChunk");
const createEmbedding = require("./embedding");

async function retrieveKnowledge(
  question,
  userId,
  documentIds,
  limit = 8
) {
  if (!Array.isArray(documentIds) || documentIds.length === 0) {
    return [];
  }

  const userObjectId = new mongoose.Types.ObjectId(userId);

  const documentObjectIds = documentIds.map(
    (id) => new mongoose.Types.ObjectId(id)
  );

  const queryEmbedding = await createEmbedding(
    question,
    "RETRIEVAL_QUERY"
  );

  const safeLimit = Math.min(
    20,
    Math.max(1, Number(limit) || 8)
  );

  const numCandidates = Math.max(100, safeLimit * 20);

  const results = await KnowledgeChunk.aggregate([
    {
      $vectorSearch: {
        index:
          process.env.MONGODB_VECTOR_INDEX ||
          "knowledge_vector_index",

        path: "embedding",

        queryVector: queryEmbedding,

        numCandidates,

        limit: safeLimit,

        filter: {
          userId: { $eq: userObjectId },
          documentId: { $in: documentObjectIds },
        },
      },
    },
    {
      $project: {
        _id: 1,
        userId: 1,
        documentId: 1,
        source: 1,
        chunkIndex: 1,
        text: 1,
        startWord: 1,
        endWord: 1,
        wordCount: 1,

        score: {
          $meta: "vectorSearchScore",
        },
      },
    },
  ]);

  // Optional minimum score. Keep at zero until we calibrate
  // a suitable threshold using actual evaluation results.
  const configuredMinScore = Number(
    process.env.RAG_MIN_SCORE || 0
  );

 const minScore =
  Number.isFinite(configuredMinScore) &&
  configuredMinScore >= 0 &&
  configuredMinScore <= 1
    ? configuredMinScore
    : 0;

  const filteredResults = results.filter(
    (chunk) => chunk.score >= minScore
  );

  console.log(
    "RAG RETRIEVAL:",
    filteredResults.map((chunk) => ({
      source: chunk.source,
      chunkIndex: chunk.chunkIndex,
      score: Number(chunk.score.toFixed(4)),
    }))
  );

  return filteredResults;
}

module.exports = retrieveKnowledge;
