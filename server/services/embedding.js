const { GoogleGenAI } = require("@google/genai");
const { AppError } = require("../utils/errors");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

const MODEL = process.env.GEMINI_EMBEDDING_MODEL;

const DIMENSIONS = Number(
  process.env.GEMINI_EMBEDDING_DIMENSIONS || 768
);

async function createEmbedding(
  text,
  taskType = "RETRIEVAL_DOCUMENT"
) {
  if (!process.env.GEMINI_API_KEY || !MODEL) {
    throw new AppError("Gemini embedding configuration is missing.");
  }

  if (typeof text !== "string" || !text.trim()) {
    throw new AppError("Cannot create an embedding from empty text.");
  }

  try {
    const response = await ai.models.embedContent({
      model: MODEL,
      contents: text,
      config: {
        taskType,
        outputDimensionality: DIMENSIONS,
      },
    });

    const values = response.embeddings?.[0]?.values;

    if (!Array.isArray(values) || values.length !== DIMENSIONS) {
      throw new Error("Invalid embedding dimensions returned by Gemini.");
    }

    return values;
  } catch (error) {
    console.error("Embedding error:", {
      message: error.message,
      status: error.status,
    });

    if (error instanceof AppError) {
      throw error;
    }

    if (error.status === 429) {
      throw new AppError("Embedding request limit reached. Try again later.");
    }

    throw new AppError("Unable to create document embeddings.");
  }
}

module.exports = createEmbedding;