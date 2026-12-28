const mongoose = require("mongoose");

const DocumentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    originalname: {
      type: String,
      required: true,
    },

    publicId: {
      type: String,
      required: true,
    },

    url: {
      type: String,
      required: true,
    },

    mimetype: {
      type: String,
      required: true,
    },

    size: {
      type: Number,
      required: true,
    },
    extractedText: {
      type: String,
      default: "",
      select: false,
    },
    status: {
      type: String,
      enum: ["Uploaded", "Processing", "Ready", "Failed"],
      default: "Uploaded",
    },
  },
  {
    timestamps: true,
  },
);

module.exports =
  mongoose.models.Document ||
  mongoose.model("Document", DocumentSchema);
