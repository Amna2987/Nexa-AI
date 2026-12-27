
const mongoose = require("mongoose");

const knowledgeChunkSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    documentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Document",
      required: true,
      index: true,
    },

    source: {
      type: String,
      required: true,
    },

    chunkIndex: {
      type: Number,
      required: true,
    },

    text: {
      type: String,
      required: true,
    },

    startWord: {
      type: Number,
      required: true,
    },

    endWord: {
      type: Number,
      required: true,
    },

    wordCount: {
      type: Number,
      required: true,
    },

    embedding: {
      type: [Number],
      required: true,
    },
  },
  { timestamps: true }
);

knowledgeChunkSchema.index(
  { documentId: 1, chunkIndex: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "KnowledgeChunk",
  knowledgeChunkSchema
);
