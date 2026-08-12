import express from "express";
import Inquiry from "../models/Inquiry.js";

const router = express.Router();

// POST /api/inquiries - Create a new inquiry
router.post("/", async (req, res, next) => {
  try {
    const { fullName, email, department, caseDescription } = req.body;

    // Validate required fields
    if (!fullName || !email || !department || !caseDescription) {
      return res.status(400).json({ message: "All fields are required." });
    }

    // Save to database
    const newInquiry = new Inquiry({
      fullName,
      email,
      department,
      caseDescription,
    });

    await newInquiry.save();

    res.status(201).json({
      success: true,
      message: "Inquiry dispatched successfully!",
      data: newInquiry,
    });
  } catch (error) {
    console.error("Error saving inquiry:", error);
    next(error); // Passes the error to global error handler in server.js
  }
});

// ESM default export to match server.js import
export default router;