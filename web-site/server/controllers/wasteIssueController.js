import WasteIssueReport from "../models/WasteIssueReport.js";

const VALID_CATEGORIES = [
  "uncollected_waste",
  "illegal_dumping",
  "overflowing_bin",
  "waste_burning",
  "other",
];

// ✅ SUBMIT A WASTE ISSUE REPORT (public — no auth required)
export const submitWasteIssueReport = async (req, res) => {
  try {
    const {
      fullName,
      age,
      permanentAddress,
      idNumber,
      location,
      homeIdentifyingNumber,
      category,
    } = req.body;

    // --- Basic validation ---
    if (
      !fullName ||
      !age ||
      !permanentAddress ||
      !idNumber ||
      !location ||
      !homeIdentifyingNumber ||
      !category
    ) {
      return res.status(400).json({
        success: false,
        error: "All fields are required.",
      });
    }

    const parsedAge = Number(age);
    if (isNaN(parsedAge) || parsedAge < 1 || parsedAge > 120) {
      return res.status(400).json({
        success: false,
        error: "Age must be a valid number between 1 and 120.",
      });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        error: "Invalid issue category.",
      });
    }

    const report = await WasteIssueReport.create({
      fullName,
      age: parsedAge,
      permanentAddress,
      idNumber,
      location,
      homeIdentifyingNumber,
      category,
    });

    return res.status(201).json({
      success: true,
      message: "Your report has been submitted successfully.",
      reportId: report._id,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err.message || "Internal server error.",
    });
  }
};

// ✅ GET ALL REPORTS (admin use)
export const getWasteIssueReports = async (req, res) => {
  try {
    const { status, category } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (category) filter.category = category;

    const reports = await WasteIssueReport.find(filter).sort({ createdAt: -1 });
    return res.status(200).json({ success: true, reports });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: err.message || "Internal server error.",
    });
  }
};
