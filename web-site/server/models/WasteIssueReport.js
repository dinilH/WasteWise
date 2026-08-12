import mongoose from "mongoose";

const WasteIssueReportSchema = new mongoose.Schema(
  {
    // Reporter identity
    fullName: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 1, max: 120 },
    permanentAddress: { type: String, required: true, trim: true },
    idNumber: { type: String, required: true, trim: true },

    // Location details
    location: { type: String, required: true, trim: true },
    homeIdentifyingNumber: { type: String, required: true, trim: true },

    // Issue classification
    category: {
      type: String,
      required: true,
      enum: [
        "uncollected_waste",
        "illegal_dumping",
        "overflowing_bin",
        "waste_burning",
        "other",
      ],
    },

    // Processing status
    status: {
      type: String,
      enum: ["submitted", "under_review", "resolved", "dismissed"],
      default: "submitted",
    },
  },
  { timestamps: true }
);

WasteIssueReportSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model("WasteIssueReport", WasteIssueReportSchema);
