const express = require("express");
const router = express.Router();

const { authenticate, authorize } = require("../middlewares/auth");
const asyncHandler = require("../middlewares/async.handler");
const upload = require("../middlewares/upload");

const conversationControllers = require("../controllers/conversation.controllers");

const { getDocumentsController, uploadDocumentController,delDocumentController, searchDocumentsController, researchController,   researchStreamController, } = require("../controllers/user.controllers");

router.get("/documents", authenticate, authorize("user"), asyncHandler(getDocumentsController));
router.post("/upload-document", authenticate, authorize("user"), upload.single("document"), asyncHandler(uploadDocumentController));
router.delete("/delete-document/:id", authenticate, authorize("user"), asyncHandler(delDocumentController));
router.get("/search-documents", authenticate, authorize("user"), asyncHandler(searchDocumentsController));
router.post("/research", authenticate, authorize("user"), asyncHandler(researchController));
router.post(
  "/research/stream",
  authenticate,
  authorize("user"),
  asyncHandler(researchStreamController)
);

// Conversation history
router.post(
  "/conversations",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.create)
);

router.get(
  "/conversations",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.list)
);

router.get(
  "/conversations/:id",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.get)
);

router.patch(
  "/conversations/:id",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.rename)
);

router.delete(
  "/conversations/:id",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.remove)
);

// Conversation-based AI streaming
router.post(
  "/conversations/:id/research/stream",
  authenticate,
  authorize("user"),
  asyncHandler(conversationControllers.researchStream)
);

module.exports = router;
