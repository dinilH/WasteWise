import express from "express";
import { protect, requireRole } from "../middleware/authMiddleware.js";
import {
  submitWasteIssueReport,
  getWasteIssueReports,
} from "../controllers/wasteIssueController.js";

const router = express.Router();

// ✅ SUBMIT REPORT (public — any citizen can report)
router.post("/", submitWasteIssueReport);

// ✅ GET ALL REPORTS (admin only)
router.get("/", protect, requireRole("admin"), getWasteIssueReports);

export default router;
