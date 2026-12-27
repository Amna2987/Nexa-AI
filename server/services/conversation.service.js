const mongoose = require("mongoose");

const Conversation = require("../models/Conversation");
const { AppError } = require("../utils/errors");
const {
  generateConversationMemory,
} = require("./gemini.service");

const RECENT_MESSAGES = 10;
const MEMORY_THRESHOLD = 14;



function validateId(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError("Invalid conversation ID.");
  }
}

async function getOwnedConversation(conversationId, userId) {
  validateId(conversationId);

  const conversation = await Conversation.findOne({
    _id: conversationId,
    userId,
  });

  if (!conversation) {
    throw new AppError("Conversation not found.");
  }

  return conversation;
}

exports.createConversation = async (userId, documentIds = []) => {
  const conversation = await Conversation.create({
    userId,
    documentIds,
    title: "New chat",
    messages: [],
  });

  return conversation;
};

exports.getConversations = async (userId) => {
  return Conversation.find({
    userId,
    "messages.0": { $exists: true },
  })
    .select("title documentIds lastMessageAt createdAt updatedAt")
    .sort({ lastMessageAt: -1 })
    .lean();
};

exports.getConversation = async (conversationId, userId) => {
  return getOwnedConversation(conversationId, userId);
};

exports.renameConversation = async (
  conversationId,
  userId,
  title
) => {
  if (typeof title !== "string" || !title.trim()) {
    throw new AppError("Please enter a conversation title.");
  }

  const cleanTitle = title.trim().slice(0, 100);

  const conversation = await getOwnedConversation(
    conversationId,
    userId
  );

  conversation.title = cleanTitle;
  await conversation.save();

  return conversation;
};

exports.deleteConversation = async (conversationId, userId) => {
  const conversation = await getOwnedConversation(
    conversationId,
    userId
  );

  await conversation.deleteOne();

  return { message: "Conversation deleted successfully." };
};

exports.getOwnedConversation = getOwnedConversation;
exports.RECENT_MESSAGES = RECENT_MESSAGES;
exports.MEMORY_THRESHOLD = MEMORY_THRESHOLD;

exports.updateConversationMemory = async (conversation) => {
  const messages = conversation.messages || [];

  const start = conversation.memoryMessageCount || 0;
  const end = Math.max(0, messages.length - RECENT_MESSAGES);

  // Summarize only when at least 4 new older messages are available.
  if (end - start < 4) return;

  const olderMessages = messages.slice(start, end);

  const summary = await generateConversationMemory(
    conversation.memorySummary,
    olderMessages
  );

  if (summary) {
    conversation.memorySummary = summary;
    conversation.memoryMessageCount = end;
    await conversation.save();
  }
};