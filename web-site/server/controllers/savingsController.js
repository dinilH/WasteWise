import CollectionRoute from "../models/CollectionRoute.js";
import VehicleConfig from "../models/VehicleConfig.js";

// ─── Helper: get-or-create the singleton vehicle config ──────────────────────
async function getOrCreateConfig() {
  let cfg = await VehicleConfig.findOne({ vehicleId: "default" });
  if (!cfg) {
    cfg = await VehicleConfig.create({ vehicleId: "default" });
  }
  return cfg;
}

// ─── Helper: calculate savings for one route ─────────────────────────────────
function calcRouteSavings(route, efficiency, price) {
  const optimizedKm    = route.totalDistanceKm   ?? null;
  const baselineKm     = route.baselineDistanceKm ?? null;

  if (optimizedKm === null || baselineKm === null || baselineKm === 0) {
    return null; // insufficient data — route predates the baseline feature
  }

  const originalFuel   = baselineKm   / efficiency;
  const optimizedFuel  = optimizedKm  / efficiency;
  const fuelSaved      = originalFuel - optimizedFuel;

  const originalCost   = originalFuel  * price;
  const optimizedCost  = optimizedFuel * price;
  const moneySaved     = originalCost  - optimizedCost;
  const distanceSaved  = baselineKm    - optimizedKm;

  const savingPct      = baselineKm > 0
    ? ((distanceSaved / baselineKm) * 100)
    : 0;

  // Actual fuel used (driver-entered) — optional
  let actualFuelUsed = null;
  if (route.startingFuelLiters != null && route.endingFuelLiters != null) {
    actualFuelUsed = parseFloat(
      (route.startingFuelLiters - route.endingFuelLiters).toFixed(2)
    );
  }

  return {
    distanceSaved:  parseFloat(distanceSaved.toFixed(2)),
    originalFuel:   parseFloat(originalFuel.toFixed(2)),
    optimizedFuel:  parseFloat(optimizedFuel.toFixed(2)),
    fuelSaved:      parseFloat(fuelSaved.toFixed(2)),
    originalCost:   parseFloat(originalCost.toFixed(2)),
    optimizedCost:  parseFloat(optimizedCost.toFixed(2)),
    moneySaved:     parseFloat(moneySaved.toFixed(2)),
    savingPct:      parseFloat(savingPct.toFixed(1)),
    actualFuelUsed,
  };
}

// ─── GET /api/savings/config ──────────────────────────────────────────────────
export const getVehicleConfig = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    return res.status(200).json({ success: true, config: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─── PUT /api/savings/config ──────────────────────────────────────────────────
export const updateVehicleConfig = async (req, res) => {
  try {
    const { vehicleName, fuelType, fuelEfficiencyKmPerLiter, fuelPricePerLiter } = req.body;

    if (fuelEfficiencyKmPerLiter != null && fuelEfficiencyKmPerLiter <= 0) {
      return res.status(400).json({ success: false, error: "Fuel efficiency must be > 0." });
    }
    if (fuelPricePerLiter != null && fuelPricePerLiter <= 0) {
      return res.status(400).json({ success: false, error: "Fuel price must be > 0." });
    }

    const cfg = await VehicleConfig.findOneAndUpdate(
      { vehicleId: "default" },
      { vehicleName, fuelType, fuelEfficiencyKmPerLiter, fuelPricePerLiter },
      { upsert: true, new: true, runValidators: true }
    );
    return res.status(200).json({ success: true, config: cfg });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET /api/savings/summary ─────────────────────────────────────────────────
// Aggregated KPIs across all routes matching optional zone / date filters.
export const getSavingsSummary = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const { efficiency, price } = {
      efficiency: cfg.fuelEfficiencyKmPerLiter,
      price:      cfg.fuelPricePerLiter,
    };

    const filter = buildFilter(req.query);
    const routes = await CollectionRoute.find(filter).lean();

    let totalRoutes = routes.length;
    let routesWithBaseline = 0;
    let totalDistanceSaved = 0;
    let totalFuelSaved     = 0;
    let totalMoneySaved    = 0;
    let totalOptimizedKm   = 0;
    let totalBaselineKm    = 0;

    for (const r of routes) {
      const s = calcRouteSavings(r, efficiency, price);
      if (!s) continue;
      routesWithBaseline++;
      totalDistanceSaved += s.distanceSaved;
      totalFuelSaved     += s.fuelSaved;
      totalMoneySaved    += s.moneySaved;
      totalOptimizedKm   += r.totalDistanceKm;
      totalBaselineKm    += r.baselineDistanceKm;
    }

    const overallSavingPct = totalBaselineKm > 0
      ? parseFloat(((totalDistanceSaved / totalBaselineKm) * 100).toFixed(1))
      : 0;

    return res.status(200).json({
      success: true,
      config: {
        fuelEfficiencyKmPerLiter: efficiency,
        fuelPricePerLiter: price,
        vehicleName: cfg.vehicleName,
        fuelType: cfg.fuelType,
      },
      summary: {
        totalRoutes,
        routesWithBaseline,
        totalDistanceSaved:  parseFloat(totalDistanceSaved.toFixed(2)),
        totalFuelSaved:      parseFloat(totalFuelSaved.toFixed(2)),
        totalMoneySaved:     parseFloat(totalMoneySaved.toFixed(2)),
        totalOptimizedKm:    parseFloat(totalOptimizedKm.toFixed(2)),
        totalBaselineKm:     parseFloat(totalBaselineKm.toFixed(2)),
        overallSavingPct,
        avgFuelEfficiency:   efficiency,
      },
    });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET /api/savings/routes ──────────────────────────────────────────────────
// Per-route savings table data.
export const getSavingsRoutes = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const { efficiency, price } = {
      efficiency: cfg.fuelEfficiencyKmPerLiter,
      price:      cfg.fuelPricePerLiter,
    };

    const filter = buildFilter(req.query);
    const routes = await CollectionRoute.find(filter)
      .sort({ collectionDate: -1 })
      .lean();

    const rows = routes.map((r) => {
      const s = calcRouteSavings(r, efficiency, price);
      return {
        _id:                  r._id,
        zone:                 r.zone,
        collectionDate:       r.collectionDate,
        stopsCount:           r.stops?.length ?? 0,
        status:               r.status,
        optimizedDistanceKm:  r.totalDistanceKm,
        baselineDistanceKm:   r.baselineDistanceKm ?? null,
        unoptimizedDistanceKm: r.unoptimizedDistanceKm ?? null,
        startingFuelLiters:   r.startingFuelLiters ?? null,
        endingFuelLiters:     r.endingFuelLiters   ?? null,
        savings:              s, // null if no baseline data
      };
    });

    return res.status(200).json({ success: true, routes: rows });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─── GET /api/savings/monthly ─────────────────────────────────────────────────
// Monthly aggregation for trend charts.
export const getMonthlySavings = async (req, res) => {
  try {
    const cfg = await getOrCreateConfig();
    const { efficiency, price } = {
      efficiency: cfg.fuelEfficiencyKmPerLiter,
      price:      cfg.fuelPricePerLiter,
    };

    // Only consider routes that have baseline data
    const routes = await CollectionRoute.find({
      baselineDistanceKm: { $exists: true, $ne: null },
    })
      .sort({ collectionDate: 1 })
      .lean();

    // Group by YYYY-MM
    const byMonth = {};
    for (const r of routes) {
      const s = calcRouteSavings(r, efficiency, price);
      if (!s) continue;
      const d   = new Date(r.collectionDate);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      if (!byMonth[key]) {
        byMonth[key] = {
          month:         key,
          distanceSaved: 0,
          fuelSaved:     0,
          moneySaved:    0,
          routeCount:    0,
        };
      }
      byMonth[key].distanceSaved += s.distanceSaved;
      byMonth[key].fuelSaved     += s.fuelSaved;
      byMonth[key].moneySaved    += s.moneySaved;
      byMonth[key].routeCount++;
    }

    const monthly = Object.values(byMonth).map((m) => ({
      ...m,
      distanceSaved: parseFloat(m.distanceSaved.toFixed(2)),
      fuelSaved:     parseFloat(m.fuelSaved.toFixed(2)),
      moneySaved:    parseFloat(m.moneySaved.toFixed(2)),
    }));

    return res.status(200).json({ success: true, monthly });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
};

// ─── Internal: build Mongoose filter from query params ───────────────────────
function buildFilter({ zone, dateFrom, dateTo }) {
  const filter = {};
  if (zone && ["NW", "NE", "SW", "SE"].includes(zone)) filter.zone = zone;
  if (dateFrom || dateTo) {
    filter.collectionDate = {};
    if (dateFrom) {
      const d = new Date(dateFrom); d.setHours(0, 0, 0, 0);
      filter.collectionDate.$gte = d;
    }
    if (dateTo) {
      const d = new Date(dateTo); d.setHours(23, 59, 59, 999);
      filter.collectionDate.$lte = d;
    }
  }
  return filter;
}
