const { CanvasFactory } = require("pdf-parse/worker");
const { PDFParse } = require("pdf-parse");

const { AppError } = require("../utils/errors");

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const DOWNLOAD_TIMEOUT = 30000;
const MAX_RETRIES = 2;

async function downloadDocument(url) {
  let parsedUrl;

  try {
    parsedUrl = new URL(url);
  } catch {
    throw new AppError("Invalid document URL.");
  }

  if (
    parsedUrl.protocol !== "https:" ||
    parsedUrl.hostname !== "res.cloudinary.com"
  ) {
    throw new AppError("Invalid document URL.");
  }

  let response;

  for (let attempt = 1; attempt <= MAX_RETRIES + 1; attempt++) {
    try {
      response = await fetch(url, {
        signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT),
      });

      break;
    } catch (error) {
      console.error("Document download attempt failed:", {
        attempt,
        message: error.message,
        cause: error.cause?.message,
        code: error.cause?.code,
        name: error.name,
      });

      if (attempt === MAX_RETRIES + 1) {
        throw new AppError(
          "Unable to download document. Please try again."
        );
      }
    }
  }

  if (!response.ok) {
    console.error("Cloudinary response error:", {
      status: response.status,
      statusText: response.statusText,
    });

    throw new AppError("Unable to download document.");
  }

  const contentLength = Number(
    response.headers.get("content-length")
  );

  if (
    Number.isFinite(contentLength) &&
    contentLength > MAX_FILE_SIZE
  ) {
    throw new AppError("Document is too large.");
  }

  const arrayBuffer = await response.arrayBuffer();

  if (arrayBuffer.byteLength > MAX_FILE_SIZE) {
    throw new AppError("Document is too large.");
  }

  return Buffer.from(arrayBuffer);
}

async function extractDocumentText(url, mimetype) {
  const buffer = await downloadDocument(url);

  if (mimetype === "text/plain") {
    const text = buffer.toString("utf-8").trim();

    if (!text) {
      throw new AppError("The text file is empty.");
    }

    return text;
  }

  if (mimetype === "application/pdf") {
  const parser = new PDFParse({
    data: buffer,
    CanvasFactory,
  });

  try {
    const result = await parser.getText();
    const text = result.text?.trim();

    if (!text) {
      throw new AppError(
        "No readable text found in this PDF."
      );
    }

    return text;
  } finally {
    await parser.destroy();
  }
}

  throw new AppError("Unsupported document format.");
}

module.exports = { extractDocumentText };
