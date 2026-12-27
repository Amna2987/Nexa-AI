const multer = require("multer");
const path = require("path");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("../config/cloudinary");

const storage = new CloudinaryStorage({
  cloudinary,

  params: async (req, file) => {
    const originalName = path
      .parse(file.originalname)
      .name.toLowerCase()
      .replace(/\s+/g, "-");

    const extension = path
      .extname(file.originalname)
      .toLowerCase();

    const uniqueSuffix =
      Date.now() + "-" + Math.round(Math.random() * 1e9);

    return {
      folder: "nexa_documents",
      public_id: `${originalName}-${uniqueSuffix}${extension}`,
      resource_type: "raw",
    };
  },
});


const upload = multer({
  storage,

  limits: {
    fileSize: 10 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      "application/pdf",
      "text/plain",
    ];

    if (!allowedTypes.includes(file.mimetype)) {
      return cb(new Error("Only PDF and TXT files are allowed."));
    }

    cb(null, true);
  },
});

module.exports = upload;
