import dotenv from "dotenv";
dotenv.config();

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import fileUpload from "express-fileupload";

// 🔹 Import Routes
import authRoutes from "./routes/authRoutes.js";
import documentRoutes from "./routes/documentRoutes.js";
import uploadRoutes from "./routes/uploadRoutes.js";
import wasteRoutes from "./routes/wasteRoutes.js";
import routeRoutes from "./routes/routeRoutes.js";
import inquiryRoutes from "./routes/inquiryRoutes.js"; // Added inquiry routes

// 🔹 Background Jobs
import "./jobs/routeOptimizer.job.js";

// 🔹 Initialize App
const app = express();

// 🔹 Middlewares
app.use(fileUpload());
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 🔹 Root Route
app.get("/", (req, res) => {
  res.send("🚀 Waste Wise API is running...");
});

// 🔹 API Routes
app.use("/api/auth", authRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/documents", documentRoutes);
app.use("/api/waste", wasteRoutes);
app.use("/api/routes", routeRoutes);
app.use("/api/inquiries", inquiryRoutes); // Added inquiry endpoint

// 🔹 404 Handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// 🔹 Global Error Handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    message: err.message || "Server Error",
  });
});

// 🔹 MongoDB Connection
const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB Connected");
  } catch (error) {
    console.error("❌ MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

// 🔹 Start Server
const PORT = process.env.PORT || 5000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
});