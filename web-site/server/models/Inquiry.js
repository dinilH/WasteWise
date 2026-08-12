import mongoose from "mongoose";

const InquirySchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    department: {
      type: String,
      required: true,
      enum: [
        "General Administration",
        "Urban Infrastructure",
        "Waste Management",
        "Emergency Services",
      ],
      default: "General Administration",
    },
    caseDescription: {
      type: String,
      required: true,
    },
  },
  {
    timestamps: true, // Automatically adds and manages createdAt and updatedAt fields
  }
);

export default mongoose.model("Inquiry", InquirySchema);