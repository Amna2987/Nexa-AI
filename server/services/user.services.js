
const User = require("../models/User.model");
const Document = require("../models/document.model");
const KnowledgeChunk = require("../models/KnowledgeChunk");
const cloudinary = require("../config/cloudinary");

const { AppError } = require("../utils/errors");

const {
  extractDocumentText,
} = require("./document-processing.service");

const indexDocument = require("./indexDocument");
const researchServices = require("./research.service");

// GET ALL DOCUMENTS OF THE USER
exports.getDocumentsService = async (userId) => {
  return await Document.find({ user: userId }).sort({
    createdAt: -1,
  });
};

// UPLOAD NEW DOCUMENT
exports.uploadDocumentService = async (file, userId) => {
  if (!file) {
    throw new AppError("No document uploaded.");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("User not found. Please log in again.");
  }

  const newDocument = await Document.create({
    user: userId,
    originalname: file.originalname,
    publicId: file.filename,
    url: file.path,
    mimetype: file.mimetype,
    size: file.size,
    status: "Processing",
  });

  try {
    // STEP 1: Extract document text.
    const extractedText = await extractDocumentText(
      newDocument.url,
      newDocument.mimetype
    );

    if (
      typeof extractedText !== "string" ||
      !extractedText.trim()
    ) {
      throw new AppError(
        "No readable text was found in this document."
      );
    }

    // STEP 2: Save extracted text to MongoDB FIRST.
    newDocument.extractedText = extractedText;
    newDocument.status = "Processing";

    await newDocument.save();

    // STEP 3: Generate chunks and embeddings.
    // indexDocument reads extractedText from MongoDB.
    await indexDocument(newDocument._id);

    // STEP 4: Reload the updated document.
    const readyDocument = await Document.findById(
      newDocument._id
    ).populate({
      path: "user",
      select: "username email role",
    });

    if (!readyDocument || readyDocument.status !== "Ready") {
      throw new AppError(
        "Document indexing did not complete successfully."
      );
    }

    // STEP 5: Hide extracted text from the response.
    const documentResponse = readyDocument.toObject();

    delete documentResponse.extractedText;

    return documentResponse;

  } catch (error) {
    // Mark document as failed.
    await Document.updateOne(
      { _id: newDocument._id },
      { $set: { status: "Failed" } }
    );

    // Remove incomplete vector chunks.
    await KnowledgeChunk.deleteMany({
      documentId: newDocument._id,
    });

    console.error("Document processing failed:", {
      document: newDocument.originalname,
      message: error.message,
    });

    throw error instanceof AppError
      ? error
      : new AppError(
          "Document processing failed. Please try again."
        );
  }
};

// DELETE DOCUMENT
// DELETE DOCUMENT
exports.delDocumentService = async (documentId, userId) => {
  const document = await Document.findOne({
    _id: documentId,
    user: userId,
  });

  if (!document) {
    throw new AppError(
      "Document not found or you do not have permission to delete it."
    );
  }

  try {
    // STEP 1: Delete the original file from Cloudinary.
    const cloudinaryResult = await cloudinary.uploader.destroy(
      document.publicId,
      {
        resource_type: "raw",
      }
    );

    // If Cloudinary reports an unexpected result, preserve DB records.
    if (
      !["ok", "not found"].includes(cloudinaryResult.result)
    ) {
      throw new Error(
        `Cloudinary deletion failed: ${cloudinaryResult.result}`
      );
    }

    // STEP 2: Delete associated vector chunks.
    await KnowledgeChunk.deleteMany({
      documentId: document._id,
      userId,
    });

    // STEP 3: Delete document record from MongoDB.
    await Document.deleteOne({
      _id: document._id,
      user: userId,
    });

    return {
      message: "Document deleted successfully.",
    };

  } catch (error) {
    console.error("Document deletion failed:", {
      document: document.originalname,
      publicId: document.publicId,
      message: error.message,
    });

    throw error instanceof AppError
      ? error
      : new AppError(
          "Unable to delete the document completely. Please try again."
        );
  }
};

// SEARCH DOCUMENTS
exports.searchDocumentsService = async (query, userId) => {
  if (typeof query !== "string" || !query.trim()) {
    throw new AppError("Search query cannot be empty.");
  }

  const user = await User.findById(userId);

  if (!user) {
    throw new AppError("User not found. Please log in again.");
  }

  return await Document.find({
    user: userId,
    originalname: {
      $regex: query.trim(),
      $options: "i",
    },
  }).sort({
    createdAt: -1,
  });
};

// RESEARCH SERVICES
exports.researchService = researchServices.researchService;

exports.researchStreamService =
  researchServices.researchStreamService;
