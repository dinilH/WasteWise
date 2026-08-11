/**
 * seed.mjs — Fuel & Cost Savings Dashboard seed data
 *
 * Inserts realistic historical CollectionRoute documents (with baseline fields)
 * and a VehicleConfig document so the dashboard has data to display immediately.
 *
 * Run from: WasteWise/web-site/server/
 *   node seed.mjs
 */

import "dotenv/config";
import mongoose from "mongoose";

// ─── Connect ──────────────────────────────────────────────────────────────────
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ MongoDB connected");

// ─── Inline models (avoid import ordering issues) ─────────────────────────────
const userSchema = new mongoose.Schema({
  name: String, email: String, password: String,
  role: String, zone: String, address: String,
  location: {
    type: { type: String, default: "Point" },
    coordinates: [Number],
  },
}, { timestamps: true });

const StopSchema = new mongoose.Schema({
  order: Number,
  userId: mongoose.Schema.Types.ObjectId,
  coordinates: [Number],
  address: String,
  estimatedArrival: String,
  wasteEntryIds: [mongoose.Schema.Types.ObjectId],
}, { _id: false });

const routeSchema = new mongoose.Schema({
  zone: String,
  collectionDate: Date,
  generatedAt: Date,
  assignedDriverId: mongoose.Schema.Types.ObjectId,
  stops: [StopSchema],
  totalDistanceKm: Number,
  unoptimizedDistanceKm: Number,
  baselineDistanceKm: Number,
  startingFuelLiters: Number,
  endingFuelLiters: Number,
  status: { type: String, default: "completed" },
  optimizedPolyline: [[Number]],
  skippedUserIds: [mongoose.Schema.Types.ObjectId],
}, { timestamps: true });

routeSchema.index({ zone: 1, collectionDate: 1 }, { unique: true });

const vcSchema = new mongoose.Schema({
  vehicleId: { type: String, unique: true },
  vehicleName: String,
  fuelType: String,
  fuelEfficiencyKmPerLiter: Number,
  fuelPricePerLiter: Number,
}, { timestamps: true });

const User          = mongoose.models.User          || mongoose.model("User",            userSchema);
const CollectionRoute = mongoose.models.CollectionRoute || mongoose.model("CollectionRoute", routeSchema);
const VehicleConfig = mongoose.models.VehicleConfig || mongoose.model("VehicleConfig",   vcSchema);

// ─── 1. Ensure VehicleConfig singleton ───────────────────────────────────────
await VehicleConfig.findOneAndUpdate(
  { vehicleId: "default" },
  {
    vehicleName: "Isuzu Forward Collection Truck",
    fuelType: "diesel",
    fuelEfficiencyKmPerLiter: 8,
    fuelPricePerLiter: 330,
  },
  { upsert: true, new: true }
);
console.log("✅ VehicleConfig upserted (8 km/L, LKR 330/L)");

// ─── 2. Find or create a driver user ─────────────────────────────────────────
let driver = await User.findOne({ role: "driver" });
if (!driver) {
  driver = await User.create({
    name: "Seed Driver",
    email: "seed.driver@wastewise.lk",
    password: "seeded",
    role: "driver",
    zone: "NW",
    address: "CMC Depot, Colombo",
    location: { type: "Point", coordinates: [79.8638, 6.9158] },
  });
  console.log("✅ Created seed driver:", driver.name);
} else {
  console.log("✅ Using existing driver:", driver.name);
}

// ─── 3. Find or create a resident user (for stops) ───────────────────────────
let resident = await User.findOne({ role: "user" });
if (!resident) {
  resident = await User.create({
    name: "Seed Resident",
    email: "seed.resident@wastewise.lk",
    password: "seeded",
    role: "user",
    zone: "NW",
    address: "No. 45, Baseline Road, Colombo 09",
    location: { type: "Point", coordinates: [79.8700, 6.9200] },
  });
  console.log("✅ Created seed resident:", resident.name);
} else {
  console.log("✅ Using existing resident:", resident.name);
}

// ─── 4. Seed data definition ──────────────────────────────────────────────────
// Each entry: zone, daysAgo, stops, optimizedKm, baselineKm, unoptimizedKm, fuelStart, fuelEnd
// baselineKm is intentionally larger than optimizedKm to show meaningful savings.
// All distances based on realistic Colombo-area route sizes.
const SEED_ROUTES = [
  // ── NW Zone ──────────────────────────────────────────────────────────────
  { zone:"NW", daysAgo:1,   stops:5,  optimizedKm:18.72, baselineKm:23.40, unoptimizedKm:19.50, fuelStart:null, fuelEnd:null  },
  { zone:"NW", daysAgo:8,   stops:4,  optimizedKm:16.30, baselineKm:20.80, unoptimizedKm:17.33, fuelStart:80,   fuelEnd:77.9  },
  { zone:"NW", daysAgo:15,  stops:6,  optimizedKm:22.14, baselineKm:28.50, unoptimizedKm:23.75, fuelStart:null, fuelEnd:null  },
  { zone:"NW", daysAgo:22,  stops:5,  optimizedKm:19.88, baselineKm:25.70, unoptimizedKm:21.42, fuelStart:75,   fuelEnd:72.6  },
  { zone:"NW", daysAgo:30,  stops:4,  optimizedKm:15.60, baselineKm:19.90, unoptimizedKm:16.58, fuelStart:null, fuelEnd:null  },
  { zone:"NW", daysAgo:37,  stops:7,  optimizedKm:26.46, baselineKm:34.00, unoptimizedKm:28.33, fuelStart:80,   fuelEnd:76.7  },
  { zone:"NW", daysAgo:44,  stops:5,  optimizedKm:20.10, baselineKm:26.10, unoptimizedKm:21.75, fuelStart:null, fuelEnd:null  },
  { zone:"NW", daysAgo:52,  stops:6,  optimizedKm:23.55, baselineKm:30.20, unoptimizedKm:25.17, fuelStart:78,   fuelEnd:75.1  },
  { zone:"NW", daysAgo:60,  stops:4,  optimizedKm:17.90, baselineKm:22.80, unoptimizedKm:19.00, fuelStart:null, fuelEnd:null  },
  { zone:"NW", daysAgo:67,  stops:5,  optimizedKm:21.33, baselineKm:27.40, unoptimizedKm:22.83, fuelStart:76,   fuelEnd:73.7  },

  // ── NE Zone ──────────────────────────────────────────────────────────────
  { zone:"NE", daysAgo:2,   stops:4,  optimizedKm:19.45, baselineKm:25.20, unoptimizedKm:21.00, fuelStart:null, fuelEnd:null  },
  { zone:"NE", daysAgo:9,   stops:5,  optimizedKm:22.80, baselineKm:29.30, unoptimizedKm:24.42, fuelStart:80,   fuelEnd:77.1  },
  { zone:"NE", daysAgo:16,  stops:3,  optimizedKm:13.60, baselineKm:17.50, unoptimizedKm:14.58, fuelStart:null, fuelEnd:null  },
  { zone:"NE", daysAgo:23,  stops:6,  optimizedKm:24.75, baselineKm:31.80, unoptimizedKm:26.50, fuelStart:75,   fuelEnd:71.9  },
  { zone:"NE", daysAgo:31,  stops:4,  optimizedKm:18.20, baselineKm:23.50, unoptimizedKm:19.58, fuelStart:null, fuelEnd:null  },
  { zone:"NE", daysAgo:38,  stops:5,  optimizedKm:21.90, baselineKm:28.10, unoptimizedKm:23.42, fuelStart:78,   fuelEnd:75.3  },
  { zone:"NE", daysAgo:46,  stops:4,  optimizedKm:17.35, baselineKm:22.30, unoptimizedKm:18.58, fuelStart:null, fuelEnd:null  },
  { zone:"NE", daysAgo:54,  stops:6,  optimizedKm:25.60, baselineKm:33.00, unoptimizedKm:27.50, fuelStart:80,   fuelEnd:76.8  },

  // ── SW Zone ──────────────────────────────────────────────────────────────
  { zone:"SW", daysAgo:3,   stops:5,  optimizedKm:20.30, baselineKm:26.00, unoptimizedKm:21.67, fuelStart:null, fuelEnd:null  },
  { zone:"SW", daysAgo:10,  stops:4,  optimizedKm:16.80, baselineKm:21.50, unoptimizedKm:17.92, fuelStart:76,   fuelEnd:74.0  },
  { zone:"SW", daysAgo:17,  stops:6,  optimizedKm:23.40, baselineKm:30.10, unoptimizedKm:25.08, fuelStart:null, fuelEnd:null  },
  { zone:"SW", daysAgo:24,  stops:5,  optimizedKm:19.55, baselineKm:25.20, unoptimizedKm:21.00, fuelStart:74,   fuelEnd:72.1  },
  { zone:"SW", daysAgo:32,  stops:4,  optimizedKm:15.80, baselineKm:20.20, unoptimizedKm:16.83, fuelStart:null, fuelEnd:null  },
  { zone:"SW", daysAgo:39,  stops:7,  optimizedKm:27.10, baselineKm:34.80, unoptimizedKm:29.00, fuelStart:80,   fuelEnd:76.6  },
  { zone:"SW", daysAgo:47,  stops:5,  optimizedKm:21.70, baselineKm:27.80, unoptimizedKm:23.17, fuelStart:null, fuelEnd:null  },

  // ── SE Zone ──────────────────────────────────────────────────────────────
  { zone:"SE", daysAgo:4,   stops:4,  optimizedKm:17.60, baselineKm:22.70, unoptimizedKm:18.92, fuelStart:null, fuelEnd:null  },
  { zone:"SE", daysAgo:11,  stops:5,  optimizedKm:21.40, baselineKm:27.50, unoptimizedKm:22.92, fuelStart:77,   fuelEnd:74.7  },
  { zone:"SE", daysAgo:18,  stops:6,  optimizedKm:24.80, baselineKm:31.90, unoptimizedKm:26.58, fuelStart:null, fuelEnd:null  },
  { zone:"SE", daysAgo:25,  stops:4,  optimizedKm:16.50, baselineKm:21.10, unoptimizedKm:17.58, fuelStart:75,   fuelEnd:73.1  },
  { zone:"SE", daysAgo:33,  stops:5,  optimizedKm:20.70, baselineKm:26.60, unoptimizedKm:22.17, fuelStart:null, fuelEnd:null  },
  { zone:"SE", daysAgo:40,  stops:3,  optimizedKm:12.90, baselineKm:16.60, unoptimizedKm:13.83, fuelStart:null, fuelEnd:null  },
  { zone:"SE", daysAgo:48,  stops:6,  optimizedKm:23.90, baselineKm:30.70, unoptimizedKm:25.58, fuelStart:80,   fuelEnd:77.0  },
  { zone:"SE", daysAgo:55,  stops:5,  optimizedKm:19.20, baselineKm:24.70, unoptimizedKm:20.58, fuelStart:null, fuelEnd:null  },
];

// Depot coordinates (CMC) used in minimal polyline
const CMC = [79.8638, 6.9158];

// ─── 5. Insert routes ─────────────────────────────────────────────────────────
let inserted = 0;
let skipped  = 0;

for (const r of SEED_ROUTES) {
  const date = new Date();
  date.setDate(date.getDate() - r.daysAgo);
  date.setHours(0, 0, 0, 0);

  // Build minimal stops (reuse resident userId for seed purposes)
  const stops = Array.from({ length: r.stops }, (_, i) => ({
    order: i + 1,
    userId: resident._id,
    coordinates: [
      parseFloat((CMC[0] + (Math.random() - 0.5) * 0.05).toFixed(4)),
      parseFloat((CMC[1] + (Math.random() - 0.5) * 0.05).toFixed(4)),
    ],
    address: `Seed Address ${i + 1}, ${r.zone} Zone, Colombo`,
    estimatedArrival: `${8 + i + 1}:00 AM`,
    wasteEntryIds: [],
  }));

  // Minimal polyline: depot → stops → depot
  const polyline = [CMC, ...stops.map(s => s.coordinates), CMC];

  const doc = {
    zone:                  r.zone,
    collectionDate:        date,
    generatedAt:           date,
    assignedDriverId:      driver._id,
    stops,
    totalDistanceKm:       r.optimizedKm,
    unoptimizedDistanceKm: r.unoptimizedKm,
    baselineDistanceKm:    r.baselineKm,
    optimizedPolyline:     polyline,
    skippedUserIds:        [],
    status:                "completed",
  };

  if (r.fuelStart != null) doc.startingFuelLiters = r.fuelStart;
  if (r.fuelEnd   != null) doc.endingFuelLiters   = r.fuelEnd;

  try {
    await CollectionRoute.findOneAndUpdate(
      { zone: r.zone, collectionDate: date },
      doc,
      { upsert: true, new: true }
    );
    inserted++;
  } catch (err) {
    if (err.code === 11000) { skipped++; }
    else throw err;
  }
}

console.log(`\n✅ Seeding complete!`);
console.log(`   Routes inserted/upserted : ${inserted}`);
console.log(`   Routes skipped (duplicate): ${skipped}`);
console.log(`   Total seed routes defined : ${SEED_ROUTES.length}`);
console.log(`\n👉 Open http://localhost:5173/admin and click "⛽ Fuel & Cost Savings"\n`);

await mongoose.disconnect();
