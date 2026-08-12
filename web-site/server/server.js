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

// 🔹 ML Prediction Proxy Endpoint
// Proxies incoming /api/predict requests to the FastAPI ML service running on port 5000
app.get("/api/predict", async (req, res) => {
  try {
    const week = req.query.week || "";
    const response = await fetch(`http://127.0.0.1:5000/api/predict?week=${week}`);
    if (!response.ok) {
      throw new Error(`FastAPI responded with status ${response.status}`);
    }
    const data = await response.json();
    return res.status(200).json(data);
  } catch (error) {
    console.error("FastAPI Connection Error:", error.message);
    return res.status(500).json({
      error: "Failed to connect to ML prediction service",
      details: error.message,
    });
  }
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

// 🔹 Start Server (Port 5001 avoids collision with FastAPI running on 5000)
const PORT = process.env.PORT || 5001;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
});