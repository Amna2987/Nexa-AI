const mongoose = require("mongoose");

const Document = require("../models/document.model");
const KnowledgeChunk = require("../models/KnowledgeChunk");

const chunkText = require("./chunkText");
const createEmbedding = require("./embedding");

async function indexDocument(documentId) {

 if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new Error("Invalid document ID.");
  }

  const document = await Document.findById(documentId)
    .select("+extractedText");

  if (!document) {
    throw new Error("Document not found.");
  }

  const extractedText = document.extractedText?.trim();

  console.log("Starting document indexing:", {
    name: document.originalname,
    textLength: extractedText?.length || 0,
  });

  if (!extractedText) {
    throw new Error(
      "Document contains no readable text. Text extraction may have failed."
    );
  }

  await Document.updateOne(
    { _id: document._id },
    { $set: { status: "Processing" } }
  );

  try {
    const chunks = chunkText(extractedText, 400, 60);

    if (!chunks.length) {
      throw new Error("No document chunks were created.");
    }

    const operations = [];

    // Process sequentially to avoid excessive embedding requests.
    for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i];

const embedding = await createEmbedding(
  chunk.text,
  "RETRIEVAL_DOCUMENT"
);
      operations.push({
        updateOne: {
          filter: {
            documentId: document._id,
            chunkIndex: i,
          },
          update: {
            $set: {
              userId: document.user,
              documentId: document._id,
              source: document.originalname,
              chunkIndex: i,
              text: chunk.text,
startWord: chunk.startWord,
endWord: chunk.endWord,
wordCount: chunk.wordCount,
embedding,
            },
          },
          upsert: true,
        },
      });
    }

    await KnowledgeChunk.bulkWrite(operations);

    // Remove obsolete chunks if the document was reprocessed.
    await KnowledgeChunk.deleteMany({
      documentId: document._id,
      chunkIndex: { $gte: chunks.length },
    });

    await Document.updateOne(
      { _id: document._id },
      { $set: { status: "Ready" } }
    );

    console.log(
      `Document indexed: ${document.originalname} (${chunks.length} chunks)`
    );

    return {
      documentId: document._id,
      chunks: chunks.length,
    };
  } catch (error) {
    await Document.updateOne(
      { _id: document._id },
      { $set: { status: "Failed" } }
    );

    console.error("Document indexing failed:", error.message);

    throw error;
  }
}

module.exports = indexDocument;