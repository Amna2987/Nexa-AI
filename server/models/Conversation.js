const mongoose = require("mongoose");

const MessageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true,
    },

    content: {
      type: String,
      required: true,
    },

    sources: [
      {
        documentId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Document",
        },
        name: String,
        marker: String,
        chunkIndexes: [Number],
      },
    ],

    status: {
      type: String,
      enum: ["complete", "streaming", "failed", "stopped"],
      default: "complete",
    },
  },
  { timestamps: true }
);

const ConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    title: {
      type: String,
      default: "New chat",
      trim: true,
      maxlength: 100,
    },

    documentIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Document",
      },
    ],

    messages: [MessageSchema],

    // Summary of older messages in THIS conversation only.
    memorySummary: {
      type: String,
      default: "",
    },
    memoryMessageCount: {
  type: Number,
  default: 0,
},

    lastMessageAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

ConversationSchema.index({
  userId: 1,
  lastMessageAt: -1,
});

module.exports = mongoose.model(
  "Conversation",
  ConversationSchema
);