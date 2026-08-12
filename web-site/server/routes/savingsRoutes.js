import express from "express";
import { protect, requireRole } from "../middleware/authMiddleware.js";
import {
  getVehicleConfig,
  updateVehicleConfig,
  getSavingsSummary,
  getSavingsRoutes,
  getMonthlySavings,
} from "../controllers/savingsController.js";

const router = express.Router();

// Vehicle config (admin only for write)
router.get("/config", protect, getVehicleConfig);
router.put("/config", protect, requireRole("admin"), updateVehicleConfig);

// Savings data (any authenticated user)
router.get("/summary", protect, getSavingsSummary);
router.get("/routes",  protect, getSavingsRoutes);
router.get("/monthly", protect, getMonthlySavings);

export default router;
