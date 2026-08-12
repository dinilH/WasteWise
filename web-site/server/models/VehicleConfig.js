import mongoose from "mongoose";

// Singleton vehicle configuration used for all fuel/cost calculations.
// There is only one document in this collection (vehicleId: "default").
const VehicleConfigSchema = new mongoose.Schema(
  {
    vehicleId: { type: String, default: "default", unique: true },
    vehicleName: { type: String, default: "Collection Truck" },
    fuelType: { type: String, default: "diesel" },
    // km a vehicle travels per litre of fuel
    fuelEfficiencyKmPerLiter: { type: Number, default: 8 },
    // LKR per litre of fuel
    fuelPricePerLiter: { type: Number, default: 330 },
  },
  { timestamps: true }
);

export default mongoose.model("VehicleConfig", VehicleConfigSchema);
