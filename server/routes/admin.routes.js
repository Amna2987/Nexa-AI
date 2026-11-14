const express = require("express");

const router = express.Router();

const { authenticate, authorize } = require("../middlewares/auth");
const { success } = require("../utils/response.utils");

// Temporary authorization check.
// Keep it as a useful admin health endpoint if desired.
router.get(
  "/check",
  authenticate,
  authorize("admin"),
  (req, res) => {
    return success(
      res,
      "Administrator authorization successful",
      {
        user: req.user,
      },
      {},
      200
    );
  }
);

module.exports = router;