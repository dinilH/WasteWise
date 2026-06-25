cat > /home/claude/wastewise_route_spec_v2.md << 'SPECEOF'
# MACHINE-READABLE IMPLEMENTATION SPECIFICATION
# DOCUMENT_ID: WASTEWISE-ROUTE-GEN-v2.0
# TARGET_AGENT: Google Antigravity
# EXECUTION_MODE: SEQUENTIAL_STRICT
# ASSUMPTIONS_ALLOWED: FALSE
# HUMAN_CLARIFICATION_REQUIRED: FALSE

---

## AGENT_PREAMBLE

```
READ THIS ENTIRE PREAMBLE BEFORE TAKING ANY ACTION.

OPERATING_CONTRACT:
  1. You are executing a strictly ordered 18-step implementation pipeline.
  2. You must complete each step fully before starting the next.
  3. After completing each step, you must output a CHECKPOINT_REPORT (format defined below).
  4. You must NOT proceed past a step until its COMPLETION_SIGNAL conditions are all TRUE.
  5. If any step marked BLOCKING: TRUE fails, you must HALT and report the failure. Do not attempt to recover by skipping the step.
  6. You must not make assumptions. If a file path, field, or method is not defined in this spec, do not invent it.
  7. All new files in web-site/server/ must use ES Module syntax (import/export). No CommonJS.
  8. Do not modify anything inside backend-api/ or mobile-app/backend-api/.
  9. After all 18 steps, run RULE_19 verification checklist from SECTION_11.

CHECKPOINT_REPORT FORMAT (output after every step):
  ---CHECKPOINT---
  STEP: [step number and ID]
  STATUS: [COMPLETE | FAILED | BLOCKED]
  FILES_MODIFIED: [list of files changed]
  FILES_CREATED: [list of files created]
  COMPLETION_SIGNAL_MET: [YES | NO — list which signals passed/failed]
  NEXT_ACTION: [PROCEED TO STEP_XX | HALT — reason]
  ----------------

PIPELINE_OVERVIEW (18 steps):
  STEP_01: Apply 4 prerequisite bug fixes
  STEP_02: Install node-cron dependency
  STEP_03: Update User schema
  STEP_04: Update WasteEntry schema
  STEP_05: Create CollectionSchedule model
  STEP_06: Create CollectionRoute model
  STEP_07: Create tsp.js utility
  STEP_08: Create zones.js utility
  STEP_09: Create timeHelpers.js utility
  STEP_10: Create routeOptimizer.service.js
  STEP_11: Create routeOptimizer.job.js
  STEP_12: Create routeController.js
  STEP_13: Create routeRoutes.js
  STEP_14: Register routes and job in server.js
  STEP_15: Add ready toggle to mobile DashboardScreen
  STEP_16: Create DriverDashboard.jsx
  STEP_17: Add Route Preview tab to AdminDashboard
  STEP_18: Register /driver route in App.jsx
```

---

## SECTION_1: FEATURE_SUMMARY

```
FEATURE_NAME: WasteWise Optimized Garbage Collection Route Generator
FEATURE_PURPOSE: On the calendar day before a scheduled garbage collection event,
  automatically generate a TSP-optimized pickup route from all resident-submitted
  ready-for-collection locations within a zone, persist the route to the database,
  assign it to the pre-configured zone driver, and expose it for rendering on the
  driver's Leaflet map interface.
FEATURE_TYPE: BACKEND_JOB + REST_API + FRONTEND_VIEW
```

---

## SECTION_2: SYSTEM_SCOPE

### 2.1 AFFECTED_MODULES
```
MODULE_1: web-site/server               ACTION: MODIFY
MODULE_2: web-site/waste-wise-dashboard ACTION: MODIFY
MODULE_3: mobile-app/WasteWise_app      ACTION: MODIFY
MODULE_4: web-site/server/models        ACTION: MODIFY
```

### 2.2 PREREQUISITE_FIXES
```
FIX_1:
  FILES:
    - web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
    - web-site/waste-wise-dashboard/src/pages/Login.jsx
    - web-site/waste-wise-dashboard/src/pages/Register.jsx
  ACTION: REPLACE all occurrences of "http://localhost:5000" with "http://localhost:5001"

FIX_2:
  FILE: web-site/server/models/User.js
  ACTION: CHANGE role field enum from ["user","admin"] TO ["user","admin","driver"]

FIX_3:
  FILE: web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
  ACTION: CHANGE filter condition from user.role === "resident" TO user.role === "user"

FIX_4:
  FILE: web-site/server/middleware/authMiddleware.js
  ACTION: REPLACE entire file content with the following (file is currently 0 bytes):
  ---FILE_CONTENT_START---
  import jwt from "jsonwebtoken"

  export function protect(req, res, next) {
    const authHeader = req.headers.authorization
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized: no token" })
    }
    const token = authHeader.split(" ")[1]
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET)
      req.user = decoded
      next()
    } catch (err) {
      return res.status(401).json({ error: "Unauthorized: invalid token" })
    }
  }

  export function requireRole(...roles) {
    return (req, res, next) => {
      if (!roles.includes(req.user.role)) {
        return res.status(403).json({ error: "Forbidden: insufficient role" })
      }
      next()
    }
  }
  ---FILE_CONTENT_END---
```

### 2.3 NEW_FILES_TO_CREATE
```
1.  web-site/server/models/CollectionSchedule.js
2.  web-site/server/models/CollectionRoute.js
3.  web-site/server/utils/tsp.js
4.  web-site/server/utils/zones.js
5.  web-site/server/utils/timeHelpers.js
6.  web-site/server/services/routeOptimizer.service.js
7.  web-site/server/jobs/routeOptimizer.job.js
8.  web-site/server/controllers/routeController.js
9.  web-site/server/routes/routeRoutes.js
10. web-site/waste-wise-dashboard/src/pages/DriverDashboard.jsx
```

---

## SECTION_3: STEP_BY_STEP_EXECUTION_PIPELINE

```
PIPELINE_ID: WASTEWISE-ROUTE-PIPELINE
EXECUTION_ORDER: STRICT_SEQUENTIAL
ROLLBACK_ON_FAILURE: TRUE

═══════════════════════════════════════════════════
STEP_01
  ID: PREREQ_FIXES
  BLOCKING: TRUE
  DEPENDS_ON: none

  ACTION_1: Open web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
    - Find every occurrence of the string "http://localhost:5000"
    - Replace each with "http://localhost:5001"
    - Also change filter condition user.role === "resident" to user.role === "user"
    - Save file

  ACTION_2: Open web-site/waste-wise-dashboard/src/pages/Login.jsx
    - Find every occurrence of "http://localhost:5000"
    - Replace each with "http://localhost:5001"
    - Save file

  ACTION_3: Open web-site/waste-wise-dashboard/src/pages/Register.jsx
    - Find every occurrence of "http://localhost:5000"
    - Replace each with "http://localhost:5001"
    - Save file

  ACTION_4: Open web-site/server/models/User.js
    - Find the role field definition
    - Change enum array to ["user","admin","driver"]
    - Save file

  ACTION_5: Open web-site/server/middleware/authMiddleware.js
    - Replace entire file content with the protect() and requireRole() implementation
      defined in SECTION_2.2 FIX_4
    - Save file

  COMPLETION_SIGNAL:
    [1] String "localhost:5000" does NOT appear anywhere in AdminDashboard.jsx
    [2] String "localhost:5000" does NOT appear anywhere in Login.jsx
    [3] String "localhost:5000" does NOT appear anywhere in Register.jsx
    [4] User.js role enum array contains exactly: ["user","admin","driver"]
    [5] authMiddleware.js file size > 0 bytes and exports both protect and requireRole
    [6] AdminDashboard.jsx filter uses user.role === "user" (not "resident")

  NEXT_STEP_ON_SUCCESS: STEP_02
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_02
  ID: INSTALL_DEPENDENCIES
  BLOCKING: TRUE
  DEPENDS_ON: STEP_01

  ACTION: Run the following command in the terminal:
    cd web-site/server && npm install node-cron

  COMPLETION_SIGNAL:
    [1] Command exits with code 0
    [2] "node-cron" appears in web-site/server/package.json under dependencies
    [3] node_modules/node-cron directory exists inside web-site/server/

  NEXT_STEP_ON_SUCCESS: STEP_03
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_03
  ID: SCHEMA_USER_UPDATE
  BLOCKING: TRUE
  DEPENDS_ON: STEP_02

  ACTION: Open web-site/server/models/User.js and apply ALL of the following changes:

    CHANGE_1: role field enum — already done in STEP_01, verify it is ["user","admin","driver"]

    CHANGE_2: Add location field to the schema object:
      location: {
        type: {
          type: String,
          enum: ["Point"],
          default: "Point"
        },
        coordinates: {
          type: [Number]
        }
      }

    CHANGE_3: Add zone field to the schema object:
      zone: {
        type: String,
        enum: ["NW", "NE", "SW", "SE"]
      }

    CHANGE_4: Add address field to the schema object:
      address: {
        type: String
      }

    CHANGE_5: After the schema definition (before module.exports or export default),
      add a 2dsphere index:
      UserSchema.index({ location: "2dsphere" })
      NOTE: Replace "UserSchema" with whatever variable name holds the schema in this file.

    Save file.

  COMPLETION_SIGNAL:
    [1] User.js contains a location field with nested type and coordinates sub-fields
    [2] User.js contains a zone field with enum ["NW","NE","SW","SE"]
    [3] User.js contains an address field of type String
    [4] User.js contains a .index({ location: "2dsphere" }) call on the schema
    [5] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_04
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_04
  ID: SCHEMA_WASTEENTRY_UPDATE
  BLOCKING: TRUE
  DEPENDS_ON: STEP_03

  ACTION: Open web-site/server/models/WasteEntry.js and apply ALL of the following changes:

    CHANGE_1: Add readyForCollection field:
      readyForCollection: {
        type: Boolean,
        default: false
      }

    CHANGE_2: Add scheduledDate field:
      scheduledDate: {
        type: Date
      }

    CHANGE_3: Add collectionStatus field (required by RULE_16 for stop completion):
      collectionStatus: {
        type: String,
        enum: ["pending", "collected"],
        default: "pending"
      }

    CHANGE_4: After schema definition, add compound index:
      WasteEntrySchema.index({ readyForCollection: 1, scheduledDate: 1 })
      NOTE: Replace "WasteEntrySchema" with whatever variable name holds the schema.

    Save file.

  COMPLETION_SIGNAL:
    [1] WasteEntry.js contains readyForCollection Boolean field with default false
    [2] WasteEntry.js contains scheduledDate Date field
    [3] WasteEntry.js contains collectionStatus field with enum ["pending","collected"]
    [4] WasteEntry.js contains compound index on readyForCollection + scheduledDate
    [5] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_05
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_05
  ID: CREATE_COLLECTIONSCHEDULE_MODEL
  BLOCKING: TRUE
  DEPENDS_ON: STEP_04

  ACTION: Create new file at web-site/server/models/CollectionSchedule.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import mongoose from "mongoose"

  const CollectionScheduleSchema = new mongoose.Schema(
    {
      zone: {
        type: String,
        enum: ["NW", "NE", "SW", "SE"],
        required: true
      },
      collectionDayOfWeek: {
        type: Number,
        min: 0,
        max: 6,
        required: true
      },
      assignedDriverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      }
    },
    { timestamps: true }
  )

  CollectionScheduleSchema.index({ zone: 1 })
  CollectionScheduleSchema.index({ collectionDayOfWeek: 1 })

  export default mongoose.model("CollectionSchedule", CollectionScheduleSchema)
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/models/CollectionSchedule.js
    [2] File exports a Mongoose model named "CollectionSchedule"
    [3] Schema contains fields: zone, collectionDayOfWeek, assignedDriverId
    [4] File uses ES Module syntax (import/export, not require/module.exports)
    [5] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_06
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_06
  ID: CREATE_COLLECTIONROUTE_MODEL
  BLOCKING: TRUE
  DEPENDS_ON: STEP_05

  ACTION: Create new file at web-site/server/models/CollectionRoute.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import mongoose from "mongoose"

  const StopSchema = new mongoose.Schema(
    {
      order: { type: Number, required: true },
      userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      },
      coordinates: { type: [Number], required: true },
      address: { type: String, required: true },
      estimatedArrival: { type: String, required: true },
      wasteEntryIds: [
        { type: mongoose.Schema.Types.ObjectId, ref: "WasteEntry" }
      ]
    },
    { _id: false }
  )

  const CollectionRouteSchema = new mongoose.Schema(
    {
      zone: {
        type: String,
        enum: ["NW", "NE", "SW", "SE"],
        required: true
      },
      collectionDate: { type: Date, required: true },
      generatedAt: { type: Date, required: true },
      assignedDriverId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
      },
      stops: [StopSchema],
      totalDistanceKm: { type: Number, required: true },
      status: {
        type: String,
        enum: ["pending", "in_progress", "completed"],
        default: "pending"
      },
      optimizedPolyline: { type: [[Number]], required: true },
      skippedUserIds: [
        { type: mongoose.Schema.Types.ObjectId, ref: "User" }
      ]
    },
    { timestamps: true }
  )

  CollectionRouteSchema.index({ zone: 1, collectionDate: 1 }, { unique: true })
  CollectionRouteSchema.index({ assignedDriverId: 1, collectionDate: 1 })

  export default mongoose.model("CollectionRoute", CollectionRouteSchema)
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/models/CollectionRoute.js
    [2] File exports a Mongoose model named "CollectionRoute"
    [3] Schema contains unique compound index on { zone, collectionDate }
    [4] StopSchema has _id: false
    [5] File uses ES Module syntax
    [6] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_07
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_07
  ID: CREATE_TSP_UTILITY
  BLOCKING: TRUE
  DEPENDS_ON: STEP_06

  ACTION: Create new file at web-site/server/utils/tsp.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  export function haversine(coordA, coordB) {
    const R = 6371000
    const [lng1, lat1] = coordA
    const [lng2, lat2] = coordB
    const dLat = (lat2 - lat1) * Math.PI / 180
    const dLng = (lng2 - lng1) * Math.PI / 180
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(lat1 * Math.PI / 180) *
      Math.cos(lat2 * Math.PI / 180) *
      Math.sin(dLng / 2) ** 2
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  }

  function routeDistance(route, depot) {
    if (route.length === 0) return 0
    let dist = haversine(depot, route[0].coordinates)
    for (let i = 0; i < route.length - 1; i++) {
      dist += haversine(route[i].coordinates, route[i + 1].coordinates)
    }
    dist += haversine(route[route.length - 1].coordinates, depot)
    return dist
  }

  function twoOptImprove(route, depot) {
    if (route.length <= 2) return route
    let best = [...route]
    let improved = true
    const singlePassOnly = route.length > 100
    let passCount = 0

    while (improved) {
      improved = false
      passCount++
      for (let i = 1; i < best.length - 1; i++) {
        for (let j = i + 1; j < best.length; j++) {
          const newRoute = [
            ...best.slice(0, i),
            ...best.slice(i, j + 1).reverse(),
            ...best.slice(j + 1)
          ]
          if (routeDistance(newRoute, depot) < routeDistance(best, depot)) {
            best = newRoute
            improved = true
          }
        }
      }
      if (singlePassOnly && passCount >= 1) break
    }
    return best
  }

  export function nearestNeighborTSP(depot, stops) {
    if (!stops || stops.length === 0) {
      return { orderedStops: [], totalDistanceKm: 0 }
    }

    const visited = new Array(stops.length).fill(false)
    const route = []
    let current = depot
    let totalDist = 0

    for (let i = 0; i < stops.length; i++) {
      let nearest = -1
      let minDist = Infinity
      for (let j = 0; j < stops.length; j++) {
        if (visited[j]) continue
        const d = haversine(current, stops[j].coordinates)
        if (d < minDist) {
          minDist = d
          nearest = j
        }
      }
      visited[nearest] = true
      route.push(stops[nearest])
      totalDist += minDist
      current = stops[nearest].coordinates
    }

    totalDist += haversine(current, depot)

    const improved = twoOptImprove(route, depot)

    return {
      orderedStops: improved,
      totalDistanceKm: parseFloat((totalDist / 1000).toFixed(2))
    }
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/utils/tsp.js
    [2] File exports haversine function
    [3] File exports nearestNeighborTSP function
    [4] nearestNeighborTSP handles empty stops array without throwing
    [5] File uses ES Module syntax
    [6] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_08
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_08
  ID: CREATE_ZONES_UTILITY
  BLOCKING: TRUE
  DEPENDS_ON: STEP_07

  ACTION: Create new file at web-site/server/utils/zones.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  const ZONE_DEPOTS = {
    NW: [79.855, 6.935],
    NE: [79.875, 6.935],
    SW: [79.855, 6.895],
    SE: [79.875, 6.895]
  }

  export function getDepotCoordinates(zone) {
    if (!ZONE_DEPOTS[zone]) {
      throw new Error(`Unknown zone: ${zone}. Must be one of: NW, NE, SW, SE`)
    }
    return ZONE_DEPOTS[zone]
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/utils/zones.js
    [2] File exports getDepotCoordinates function
    [3] Function handles all four zones: NW, NE, SW, SE
    [4] Function throws Error for unknown zone
    [5] File uses ES Module syntax
    [6] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_09
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_09
  ID: CREATE_TIME_HELPERS_UTILITY
  BLOCKING: TRUE
  DEPENDS_ON: STEP_08

  ACTION: Create new file at web-site/server/utils/timeHelpers.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  export function minutesToTimeString(totalMinutes) {
    const hours24 = Math.floor(totalMinutes / 60)
    const mins = totalMinutes % 60
    const period = hours24 >= 12 ? "PM" : "AM"
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12
    const minStr = String(mins).padStart(2, "0")
    return `${hours12}:${minStr} ${period}`
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/utils/timeHelpers.js
    [2] File exports minutesToTimeString function
    [3] File uses ES Module syntax
    [4] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_10
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_10
  ID: CREATE_OPTIMIZER_SERVICE
  BLOCKING: TRUE
  DEPENDS_ON: STEP_09

  ACTION: Create new file at web-site/server/services/routeOptimizer.service.js
    NOTE: The directory web-site/server/services/ may not exist. Create it if needed.
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import User from "../models/User.js"
  import WasteEntry from "../models/WasteEntry.js"
  import CollectionRoute from "../models/CollectionRoute.js"
  import { nearestNeighborTSP } from "../utils/tsp.js"
  import { getDepotCoordinates } from "../utils/zones.js"
  import { minutesToTimeString } from "../utils/timeHelpers.js"

  export async function generateRouteForZone(zone, collectionDate, driverId) {
    const startOfDay = new Date(collectionDate)
    startOfDay.setHours(0, 0, 0, 0)
    const endOfDay = new Date(collectionDate)
    endOfDay.setHours(23, 59, 59, 999)

    const entries = await WasteEntry.find({
      readyForCollection: true,
      scheduledDate: { $gte: startOfDay, $lte: endOfDay }
    }).populate("userId")

    const zoneEntries = entries.filter(
      (e) =>
        e.userId &&
        e.userId.zone === zone &&
        Array.isArray(e.userId.location?.coordinates) &&
        e.userId.location.coordinates.length === 2
    )

    if (zoneEntries.length === 0) {
      console.log(
        `[RouteOptimizer] Zone ${zone}: no ready entries for ${collectionDate.toDateString()}`
      )
      return
    }

    const skippedUserIds = entries
      .filter(
        (e) =>
          e.userId &&
          e.userId.zone === zone &&
          (!e.userId.location?.coordinates ||
            e.userId.location.coordinates.length !== 2)
      )
      .map((e) => e.userId._id)

    const stops = zoneEntries.map((e) => ({
      userId: e.userId._id,
      coordinates: e.userId.location.coordinates,
      address: e.userId.address || "Address not set",
      wasteEntryIds: [e._id]
    }))

    const depot = getDepotCoordinates(zone)

    const { orderedStops, totalDistanceKm } = nearestNeighborTSP(depot, stops)

    const START_MINUTES = 480
    const MINUTES_PER_STOP = 5

    const stopsWithTime = orderedStops.map((s, i) => ({
      order: i + 1,
      userId: s.userId,
      coordinates: s.coordinates,
      address: s.address,
      estimatedArrival: minutesToTimeString(START_MINUTES + i * MINUTES_PER_STOP),
      wasteEntryIds: s.wasteEntryIds
    }))

    const optimizedPolyline = [
      depot,
      ...orderedStops.map((s) => s.coordinates),
      depot
    ]

    await CollectionRoute.findOneAndUpdate(
      { zone, collectionDate: startOfDay },
      {
        zone,
        collectionDate: startOfDay,
        generatedAt: new Date(),
        assignedDriverId: driverId,
        stops: stopsWithTime,
        totalDistanceKm,
        optimizedPolyline,
        skippedUserIds,
        status: "pending"
      },
      { upsert: true, new: true }
    )

    console.log(
      `[RouteOptimizer] Zone ${zone}: route generated — ${stopsWithTime.length} stops, ${totalDistanceKm} km`
    )
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/services/routeOptimizer.service.js
    [2] File exports generateRouteForZone async function
    [3] Function imports from User, WasteEntry, CollectionRoute models
    [4] Function imports from tsp.js, zones.js, timeHelpers.js
    [5] Function uses findOneAndUpdate with upsert:true (NOT insertOne or create)
    [6] Function checks zoneEntries.length === 0 before calling TSP
    [7] File uses ES Module syntax
    [8] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_11
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_11
  ID: CREATE_CRON_JOB
  BLOCKING: TRUE
  DEPENDS_ON: STEP_10

  ACTION: Create new file at web-site/server/jobs/routeOptimizer.job.js
    NOTE: The directory web-site/server/jobs/ may not exist. Create it if needed.
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import cron from "node-cron"
  import CollectionSchedule from "../models/CollectionSchedule.js"
  import { generateRouteForZone } from "../services/routeOptimizer.service.js"

  cron.schedule("0 22 * * *", async () => {
    console.log("[Cron] Route generation job triggered:", new Date().toISOString())

    try {
      const tomorrow = new Date()
      tomorrow.setDate(tomorrow.getDate() + 1)
      const dayOfWeek = tomorrow.getDay()

      const schedules = await CollectionSchedule.find({
        collectionDayOfWeek: dayOfWeek
      })

      console.log(
        `[Cron] Found ${schedules.length} zone(s) collecting on dayOfWeek=${dayOfWeek}`
      )

      for (const schedule of schedules) {
        try {
          await generateRouteForZone(
            schedule.zone,
            tomorrow,
            schedule.assignedDriverId
          )
        } catch (zoneErr) {
          console.error(
            `[Cron] Zone ${schedule.zone} failed:`,
            zoneErr.message
          )
        }
      }

      console.log("[Cron] Route generation job complete.")
    } catch (err) {
      console.error("[Cron] Route generation job failed:", err.message)
    }
  })
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/jobs/routeOptimizer.job.js
    [2] File imports node-cron
    [3] File imports CollectionSchedule model
    [4] File imports generateRouteForZone from service
    [5] cron.schedule is called with "0 22 * * *" pattern
    [6] Entire cron body is wrapped in try/catch
    [7] Individual zone errors are caught and logged WITHOUT halting the job
    [8] File uses ES Module syntax
    [9] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_12
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_12
  ID: CREATE_ROUTE_CONTROLLER
  BLOCKING: TRUE
  DEPENDS_ON: STEP_11

  ACTION: Create new file at web-site/server/controllers/routeController.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import mongoose from "mongoose"
  import CollectionRoute from "../models/CollectionRoute.js"
  import CollectionSchedule from "../models/CollectionSchedule.js"
  import WasteEntry from "../models/WasteEntry.js"
  import { generateRouteForZone } from "../services/routeOptimizer.service.js"

  export async function getTodayRoute(req, res) {
    try {
      const today = new Date()
      const startOfDay = new Date(today)
      startOfDay.setHours(0, 0, 0, 0)
      const endOfDay = new Date(today)
      endOfDay.setHours(23, 59, 59, 999)

      const route = await CollectionRoute.findOne({
        assignedDriverId: req.user._id,
        collectionDate: { $gte: startOfDay, $lte: endOfDay }
      }).populate("assignedDriverId", "name email")

      return res.status(200).json({ route: route || null })
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" })
    }
  }

  export async function updateRouteStatus(req, res) {
    try {
      const { routeId } = req.params
      const { status } = req.body

      if (!["in_progress", "completed"].includes(status)) {
        return res.status(400).json({ error: "Invalid status value" })
      }

      if (!mongoose.Types.ObjectId.isValid(routeId)) {
        return res.status(400).json({ error: "Invalid routeId" })
      }

      const route = await CollectionRoute.findById(routeId)
      if (!route) return res.status(404).json({ error: "Route not found" })

      if (route.assignedDriverId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: "Forbidden: not your route" })
      }

      route.status = status
      await route.save()

      return res.status(200).json({ updated: true, newStatus: status })
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" })
    }
  }

  export async function completeStop(req, res) {
    try {
      const { routeId, stopOrder } = req.params
      const orderNum = parseInt(stopOrder, 10)

      if (!mongoose.Types.ObjectId.isValid(routeId) || isNaN(orderNum) || orderNum < 1) {
        return res.status(400).json({ error: "Invalid routeId or stopOrder" })
      }

      const route = await CollectionRoute.findById(routeId)
      if (!route) return res.status(404).json({ error: "Route not found" })

      if (route.assignedDriverId.toString() !== req.user._id.toString()) {
        return res.status(403).json({ error: "Forbidden: not your route" })
      }

      const stop = route.stops.find((s) => s.order === orderNum)
      if (!stop) return res.status(404).json({ error: "Stop not found" })

      await WasteEntry.updateMany(
        { _id: { $in: stop.wasteEntryIds } },
        { collectionStatus: "collected" }
      )

      const nextStop = route.stops.find((s) => s.order === orderNum + 1) || null

      const allDone = route.stops.every(
        (s) => s.order <= orderNum || s.order === orderNum
      )
      if (!nextStop) {
        route.status = "completed"
        await route.save()
      }

      return res.status(200).json({
        completedStop: orderNum,
        nextStop: nextStop
          ? {
              order: nextStop.order,
              address: nextStop.address,
              estimatedArrival: nextStop.estimatedArrival
            }
          : null,
        routeCompleted: !nextStop
      })
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" })
    }
  }

  export async function getRoutes(req, res) {
    try {
      const { zone, date } = req.query
      const filter = {}

      if (zone) {
        if (!["NW", "NE", "SW", "SE"].includes(zone)) {
          return res.status(400).json({ error: "Invalid zone" })
        }
        filter.zone = zone
      }

      if (date) {
        const parsed = new Date(date)
        if (isNaN(parsed.getTime())) {
          return res.status(400).json({ error: "Invalid date format" })
        }
        const startOfDay = new Date(parsed)
        startOfDay.setHours(0, 0, 0, 0)
        const endOfDay = new Date(parsed)
        endOfDay.setHours(23, 59, 59, 999)
        filter.collectionDate = { $gte: startOfDay, $lte: endOfDay }
      }

      const routes = await CollectionRoute.find(filter).populate(
        "assignedDriverId",
        "name email"
      )

      return res.status(200).json({ routes })
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" })
    }
  }

  export async function manualGenerate(req, res) {
    try {
      const { zone, date, driverId } = req.body

      if (!["NW", "NE", "SW", "SE"].includes(zone)) {
        return res.status(400).json({ error: "zone is required and must be NW|NE|SW|SE" })
      }

      const parsedDate = new Date(date)
      if (!date || isNaN(parsedDate.getTime())) {
        return res.status(400).json({ error: "date is required and must be a valid date string" })
      }

      let resolvedDriverId = driverId

      if (!resolvedDriverId) {
        const schedule = await CollectionSchedule.findOne({ zone })
        if (!schedule) {
          return res.status(404).json({ error: "No schedule or driver found for this zone" })
        }
        resolvedDriverId = schedule.assignedDriverId
      }

      generateRouteForZone(zone, parsedDate, resolvedDriverId).catch((err) => {
        console.error(`[ManualGenerate] Zone ${zone} failed:`, err.message)
      })

      return res.status(202).json({
        message: "Route generation started",
        zone,
        date: parsedDate.toISOString()
      })
    } catch (err) {
      return res.status(500).json({ error: "Internal server error" })
    }
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/controllers/routeController.js
    [2] File exports: getTodayRoute, updateRouteStatus, completeStop, getRoutes, manualGenerate
    [3] manualGenerate calls generateRouteForZone without await (fires and returns 202)
    [4] All handlers have try/catch blocks returning 500 on unhandled error
    [5] File uses ES Module syntax
    [6] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_13
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_13
  ID: CREATE_ROUTE_ROUTES
  BLOCKING: TRUE
  DEPENDS_ON: STEP_12

  ACTION: Create new file at web-site/server/routes/routeRoutes.js
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import express from "express"
  import { protect, requireRole } from "../middleware/authMiddleware.js"
  import {
    getTodayRoute,
    updateRouteStatus,
    completeStop,
    getRoutes,
    manualGenerate
  } from "../controllers/routeController.js"

  const router = express.Router()

  router.get("/today", protect, requireRole("driver"), getTodayRoute)
  router.patch("/:routeId/status", protect, requireRole("driver"), updateRouteStatus)
  router.patch("/:routeId/stops/:stopOrder/complete", protect, requireRole("driver"), completeStop)
  router.get("/", protect, requireRole("admin"), getRoutes)
  router.post("/generate", protect, requireRole("admin"), manualGenerate)

  export default router
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/server/routes/routeRoutes.js
    [2] File defines 5 routes: GET /today, PATCH /:routeId/status,
        PATCH /:routeId/stops/:stopOrder/complete, GET /, POST /generate
    [3] All routes use protect middleware
    [4] Driver routes use requireRole("driver")
    [5] Admin routes use requireRole("admin")
    [6] File exports router as default export
    [7] File uses ES Module syntax
    [8] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_14
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_14
  ID: REGISTER_ROUTES_AND_JOB
  BLOCKING: TRUE
  DEPENDS_ON: STEP_13

  ACTION: Open web-site/server/server.js and apply ALL of the following changes:

    CHANGE_1: Add import for routeRoutes near the top of the file with other route imports:
      import routeRoutes from "./routes/routeRoutes.js"

    CHANGE_2: Add import for cron job (side-effect import) near the top of the file,
      after other imports:
      import "./jobs/routeOptimizer.job.js"

    CHANGE_3: Register the route with Express app, positioned AFTER all existing
      app.use() route registrations and BEFORE app.listen():
      app.use("/api/routes", routeRoutes)

    Save file.

  COMPLETION_SIGNAL:
    [1] server.js contains: import routeRoutes from "./routes/routeRoutes.js"
    [2] server.js contains: import "./jobs/routeOptimizer.job.js"
    [3] server.js contains: app.use("/api/routes", routeRoutes)
    [4] The app.use("/api/routes", routeRoutes) line appears BEFORE app.listen()
    [5] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_15
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_15
  ID: ADD_MOBILE_READY_TOGGLE
  BLOCKING: TRUE
  DEPENDS_ON: STEP_14

  ACTION: Open mobile-app/WasteWise_app/src/screens/DashboardScreen.js and apply
    ALL of the following changes:

    CHANGE_1: Add three new state variables inside the component function:
      const [isReady, setIsReady] = useState(false)
      const [toggleLoading, setToggleLoading] = useState(false)
      const [pickupScheduled, setPickupScheduled] = useState(false)

    CHANGE_2: Add the following handler function inside the component:
      const onPressReady = async () => {
        if (pickupScheduled || toggleLoading) return
        setToggleLoading(true)
        try {
          const scheduledDate = new Date()
          scheduledDate.setDate(scheduledDate.getDate() + 1)
          const response = await fetch(
            `${API_URL}/api/waste/${currentEntryId}/ready`,
            {
              method: "PATCH",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json"
              },
              body: JSON.stringify({ scheduledDate: scheduledDate.toISOString() })
            }
          )
          if (response.ok) {
            setPickupScheduled(true)
            setIsReady(true)
          }
        } catch (err) {
          console.error("Failed to mark ready:", err)
        } finally {
          setToggleLoading(false)
        }
      }
      NOTE: Replace API_URL, currentEntryId, and token with whatever variables
      already exist in this file for the API base URL, current waste entry ID,
      and auth token respectively. Do not invent new variables — use existing ones.

    CHANGE_3: Add the following UI element in the component's return JSX,
      placed after existing content:
      {pickupScheduled ? (
        <Text style={{ color: "green", marginTop: 12 }}>
          Pickup scheduled
        </Text>
      ) : (
        <TouchableOpacity
          onPress={onPressReady}
          disabled={toggleLoading}
          style={{ marginTop: 12, padding: 12, backgroundColor: "#1D9E75",
                   borderRadius: 8, opacity: toggleLoading ? 0.6 : 1 }}
        >
          <Text style={{ color: "white", textAlign: "center" }}>
            {toggleLoading ? "Registering..." : "I have garbage to hand over"}
          </Text>
        </TouchableOpacity>
      )}
      NOTE: Import TouchableOpacity and Text from "react-native" if not already imported.

    Save file.

  COMPLETION_SIGNAL:
    [1] DashboardScreen.js contains isReady, toggleLoading, pickupScheduled state
    [2] DashboardScreen.js contains onPressReady handler that calls PATCH /api/waste/:id/ready
    [3] DashboardScreen.js contains UI button "I have garbage to hand over"
    [4] Button is disabled when pickupScheduled is true
    [5] File is valid JavaScript with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_16
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_16
  ID: CREATE_DRIVER_DASHBOARD
  BLOCKING: TRUE
  DEPENDS_ON: STEP_15

  ACTION: Create new file at web-site/waste-wise-dashboard/src/pages/DriverDashboard.jsx
    Write the following complete file content:
  ---FILE_CONTENT_START---
  import { useState, useEffect } from "react"
  import { MapContainer, TileLayer, Polyline, Marker, Popup } from "react-leaflet"
  import "leaflet/dist/leaflet.css"

  export default function DriverDashboard() {
    const [route, setRoute] = useState(null)
    const [activeStop, setActiveStop] = useState(1)
    const [loading, setLoading] = useState(true)

    const token = localStorage.getItem("token")

    useEffect(() => {
      const todayKey = `wastewise_driver_route_${new Date().toISOString().split("T")[0]}`
      const cached = localStorage.getItem(todayKey)
      if (cached) {
        setRoute(JSON.parse(cached))
        setLoading(false)
        return
      }

      fetch("http://localhost:5001/api/routes/today", {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.route) {
            localStorage.setItem(todayKey, JSON.stringify(data.route))
          }
          setRoute(data.route)
        })
        .catch((err) => console.error("Failed to fetch route:", err))
        .finally(() => setLoading(false))
    }, [])

    const handleCompleteStop = async (stopOrder) => {
      if (!route) return
      try {
        const res = await fetch(
          `http://localhost:5001/api/routes/${route._id}/stops/${stopOrder}/complete`,
          { method: "PATCH", headers: { Authorization: `Bearer ${token}` } }
        )
        const data = await res.json()
        if (data.nextStop) setActiveStop(data.nextStop.order)
        if (data.routeCompleted) {
          setRoute((prev) => ({ ...prev, status: "completed" }))
        }
      } catch (err) {
        console.error("Failed to complete stop:", err)
      }
    }

    if (loading) return <p style={{ padding: 16 }}>Loading route...</p>

    if (!route) {
      return <p style={{ padding: 16 }}>No route assigned for today.</p>
    }

    const polylinePositions = route.optimizedPolyline.map(([lng, lat]) => [lat, lng])
    const centerPosition = polylinePositions[0] || [6.9271, 79.8612]

    return (
      <div style={{ display: "flex", height: "100vh", fontFamily: "sans-serif" }}>
        <aside
          style={{
            width: 300,
            overflowY: "auto",
            padding: 16,
            borderRight: "1px solid #eee",
            boxSizing: "border-box"
          }}
        >
          <h2 style={{ margin: "0 0 4px" }}>Zone {route.zone}</h2>
          <p style={{ margin: "0 0 16px", color: "#666", fontSize: 13 }}>
            {route.totalDistanceKm} km · {route.stops.length} stops ·{" "}
            <span
              style={{
                color:
                  route.status === "completed"
                    ? "green"
                    : route.status === "in_progress"
                    ? "orange"
                    : "#333"
              }}
            >
              {route.status}
            </span>
          </p>

          {route.stops.map((stop) => (
            <div
              key={stop.order}
              onClick={() => setActiveStop(stop.order)}
              style={{
                padding: 10,
                marginBottom: 8,
                borderRadius: 8,
                cursor: "pointer",
                background: stop.order === activeStop ? "#E1F5EE" : "#f9f9f9",
                border:
                  stop.order === activeStop
                    ? "1px solid #1D9E75"
                    : "1px solid #eee"
              }}
            >
              <strong style={{ fontSize: 13 }}>
                #{stop.order} · {stop.estimatedArrival}
              </strong>
              <div style={{ fontSize: 12, color: "#555", marginTop: 2 }}>
                {stop.address}
              </div>
              {stop.order === activeStop && (
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    handleCompleteStop(stop.order)
                  }}
                  style={{
                    marginTop: 8,
                    padding: "4px 10px",
                    background: "#1D9E75",
                    color: "white",
                    border: "none",
                    borderRadius: 4,
                    cursor: "pointer",
                    fontSize: 12
                  }}
                >
                  Mark complete
                </button>
              )}
            </div>
          ))}
        </aside>

        <div style={{ flex: 1 }}>
          <MapContainer
            center={centerPosition}
            zoom={14}
            style={{ height: "100%", width: "100%" }}
          >
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            />
            <Polyline positions={polylinePositions} color="#1D9E75" weight={4} />
            {route.stops.map((stop) => (
              <Marker
                key={stop.order}
                position={[stop.coordinates[1], stop.coordinates[0]]}
              >
                <Popup>
                  <strong>Stop #{stop.order}</strong>
                  <br />
                  {stop.address}
                  <br />
                  ETA: {stop.estimatedArrival}
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </div>
    )
  }
  ---FILE_CONTENT_END---

  COMPLETION_SIGNAL:
    [1] File exists at web-site/waste-wise-dashboard/src/pages/DriverDashboard.jsx
    [2] File imports MapContainer, TileLayer, Polyline, Marker, Popup from react-leaflet
    [3] Component renders empty state when route is null
    [4] polylinePositions maps [lng, lat] to [lat, lng] (MANDATORY — see RULE_15)
    [5] Each stop has a Marker with Popup showing order, address, ETA
    [6] Route JSON is cached in localStorage key wastewise_driver_route_{date}
    [7] File is valid JSX with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_17
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_17
  ID: ADD_ADMIN_ROUTE_PREVIEW_TAB
  BLOCKING: TRUE
  DEPENDS_ON: STEP_16

  ACTION: Open web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
    Apply ALL of the following changes:

    CHANGE_1: Add three new state variables:
      const [routePreviewZone, setRoutePreviewZone] = useState("NW")
      const [routePreviewDate, setRoutePreviewDate] = useState(
        new Date().toISOString().split("T")[0]
      )
      const [routePreviewData, setRoutePreviewData] = useState([])

    CHANGE_2: Add the following function inside the component:
      const fetchRoutePreview = async () => {
        try {
          const res = await fetch(
            `http://localhost:5001/api/routes?zone=${routePreviewZone}&date=${routePreviewDate}`,
            { headers: { Authorization: `Bearer ${token}` } }
          )
          const data = await res.json()
          setRoutePreviewData(data.routes || [])
        } catch (err) {
          console.error("Failed to fetch route preview:", err)
        }
      }
      NOTE: Replace token with whatever variable holds the auth token in this file.

    CHANGE_3: Add a "Route Preview" tab to the existing tab system.
      The tab panel content must include:
        - A dropdown (select) for zone: options NW, NE, SW, SE — bound to routePreviewZone
        - A date input bound to routePreviewDate
        - A button "Load Route" that calls fetchRoutePreview()
        - For each route in routePreviewData:
            - Display: Zone, totalDistanceKm, stop count, driver name
            - Render a Leaflet Polyline on the existing map using
              route.optimizedPolyline.map(([lng, lat]) => [lat, lng])
            - Render a Marker for each stop

    Save file.

  COMPLETION_SIGNAL:
    [1] AdminDashboard.jsx contains routePreviewZone, routePreviewDate, routePreviewData state
    [2] AdminDashboard.jsx contains fetchRoutePreview function
    [3] AdminDashboard.jsx contains a "Route Preview" tab with zone selector and date picker
    [4] Polyline coordinate conversion [lng,lat] → [lat,lng] is present
    [5] File is valid JSX with no syntax errors

  NEXT_STEP_ON_SUCCESS: STEP_18
  NEXT_STEP_ON_FAILURE: HALT

═══════════════════════════════════════════════════
STEP_18
  ID: REGISTER_DRIVER_ROUTE
  BLOCKING: TRUE
  DEPENDS_ON: STEP_17

  ACTION: Open web-site/waste-wise-dashboard/src/App.jsx
    (or the equivalent top-level router file — whichever file contains the
    React Router <Route> definitions for the dashboard)
    Apply ALL of the following changes:

    CHANGE_1: Add import:
      import DriverDashboard from "./pages/DriverDashboard"

    CHANGE_2: Add a new Route inside the existing router:
      <Route path="/driver" element={<DriverDashboard />} />

    Save file.

  COMPLETION_SIGNAL:
    [1] App.jsx (or router file) imports DriverDashboard
    [2] App.jsx (or router file) contains a Route with path="/driver"
        pointing to DriverDashboard component
    [3] File is valid JSX with no syntax errors

  NEXT_STEP_ON_SUCCESS: PIPELINE_COMPLETE → run RULE_19 verification checklist
  NEXT_STEP_ON_FAILURE: HALT
```

---

## SECTION_4: DATA_FLOW_SPECIFICATION

### 4.1 INPUT_DATA_SOURCES
```
SOURCE_1:
  NAME: ResidentReadySignal
  ORIGIN: mobile-app/WasteWise_app
  TRIGGER: Resident taps "I have garbage to hand over" button
  PAYLOAD: { entryId: ObjectId, scheduledDate: ISO8601_Date }
  AUTH_REQUIRED: TRUE
  ROLE_REQUIRED: user

SOURCE_2:
  NAME: CollectionScheduleConfig
  ORIGIN: MongoDB.CollectionSchedule collection
  TRIGGER: Cron job reads at 22:00 daily
  FIELDS_READ: zone, collectionDayOfWeek, assignedDriverId
  FILTER: collectionDayOfWeek == (today.getDay() + 1) % 7

SOURCE_3:
  NAME: ResidentWasteEntries
  ORIGIN: MongoDB.WasteEntry + MongoDB.User (populated)
  TRIGGER: routeOptimizer.service.js execution
  FIELDS_READ: userId, readyForCollection, scheduledDate,
               userId.location.coordinates, userId.zone, userId.address
  FILTER: readyForCollection == true AND scheduledDate within collectionDate day range

SOURCE_4:
  NAME: AdminManualTrigger
  ORIGIN: web-site/waste-wise-dashboard
  TRIGGER: Admin clicks "Generate Route" button
  PAYLOAD: { zone: String, date: ISO8601_Date, driverId?: ObjectId }
  AUTH_REQUIRED: TRUE
  ROLE_REQUIRED: admin
```

### 4.2 DATA_TRANSFORMATIONS
```
TRANSFORM_1:
  INPUT: WasteEntry documents with populated User.location.coordinates
  PROCESS: Filter by zone membership (in-memory after populate)
  OUTPUT: Array<{ userId, coordinates:[lng,lat], address, wasteEntryIds }>

TRANSFORM_2:
  INPUT: stop objects array + depot [lng, lat]
  PROCESS: nearestNeighborTSP() → twoOptImprove()
  OUTPUT: orderedStops Array (reordered), totalDistanceKm Number

TRANSFORM_3:
  INPUT: orderedStops, START_MINUTES=480, MINUTES_PER_STOP=5
  PROCESS: estimatedArrival = minutesToTimeString(480 + index * 5)
  OUTPUT: stopsWithTime Array with estimatedArrival String "HH:MM AM/PM"

TRANSFORM_4:
  INPUT: depot + orderedStops[].coordinates + depot
  PROCESS: Concatenate into single Array
  OUTPUT: optimizedPolyline: Array<[lng, lat]>

TRANSFORM_5 (FRONTEND ONLY):
  INPUT: optimizedPolyline: Array<[lng, lat]>
  PROCESS: .map(([lng, lat]) => [lat, lng])
  OUTPUT: Leaflet positions: Array<[lat, lng]>
  CONSTRAINT: This transform must ONLY happen in DriverDashboard.jsx and AdminDashboard.jsx
              NOT in backend or service code.
```

### 4.3 OUTPUT_DESTINATIONS
```
OUTPUT_1:
  DESTINATION: MongoDB.collectionroutes (upsert)
  OPERATION: findOneAndUpdate with { upsert: true }
  UPSERT_KEY: { zone, collectionDate }

OUTPUT_2:
  DESTINATION: Driver client via GET /api/routes/today
  FORMAT: JSON { route: CollectionRoute | null }

OUTPUT_3:
  DESTINATION: Admin client via GET /api/routes?zone=&date=
  FORMAT: JSON { routes: Array<CollectionRoute> }
```

### 4.4 APIS_INVOLVED
```
INTERNAL_API_1: PATCH /api/waste/:entryId/ready
INTERNAL_API_2: GET   /api/routes/today
INTERNAL_API_3: PATCH /api/routes/:routeId/status
INTERNAL_API_4: PATCH /api/routes/:routeId/stops/:stopOrder/complete
INTERNAL_API_5: GET   /api/routes
INTERNAL_API_6: POST  /api/routes/generate
EXTERNAL_API: NONE
```

---

## SECTION_5: SYSTEM_COMPONENTS_BREAKDOWN

### 5.1 BACKEND_COMPONENTS
```
COMPONENT_1:
  NAME: CollectionSchedule model
  PATH: web-site/server/models/CollectionSchedule.js
  TYPE: Mongoose schema
  EXPORTS: default Mongoose model "CollectionSchedule"

COMPONENT_2:
  NAME: CollectionRoute model
  PATH: web-site/server/models/CollectionRoute.js
  TYPE: Mongoose schema
  EXPORTS: default Mongoose model "CollectionRoute"

COMPONENT_3:
  NAME: tsp utility
  PATH: web-site/server/utils/tsp.js
  TYPE: Pure ES module
  EXPORTS: { haversine, nearestNeighborTSP }

COMPONENT_4:
  NAME: zones utility
  PATH: web-site/server/utils/zones.js
  TYPE: Pure ES module
  EXPORTS: { getDepotCoordinates }

COMPONENT_5:
  NAME: timeHelpers utility
  PATH: web-site/server/utils/timeHelpers.js
  TYPE: Pure ES module
  EXPORTS: { minutesToTimeString }

COMPONENT_6:
  NAME: routeOptimizer service
  PATH: web-site/server/services/routeOptimizer.service.js
  TYPE: Async ES module
  EXPORTS: { generateRouteForZone(zone, collectionDate, driverId) }

COMPONENT_7:
  NAME: routeOptimizer cron job
  PATH: web-site/server/jobs/routeOptimizer.job.js
  TYPE: Side-effect ES module (registers cron on import)
  SCHEDULE: "0 22 * * *"

COMPONENT_8:
  NAME: routeController
  PATH: web-site/server/controllers/routeController.js
  TYPE: Express controller
  EXPORTS: { getTodayRoute, updateRouteStatus, completeStop, getRoutes, manualGenerate }

COMPONENT_9:
  NAME: routeRoutes
  PATH: web-site/server/routes/routeRoutes.js
  TYPE: Express Router
  EXPORTS: default router
```

### 5.2 FRONTEND_COMPONENTS
```
COMPONENT_10:
  NAME: DriverDashboard
  PATH: web-site/waste-wise-dashboard/src/pages/DriverDashboard.jsx
  STATE: { route, activeStop, loading }
  CRITICAL: polylinePositions MUST map [lng,lat] → [lat,lng]
  EMPTY_STATE: render <p>No route assigned for today.</p> when route is null

COMPONENT_11:
  NAME: AdminDashboard (modified)
  PATH: web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
  ADDED_STATE: routePreviewZone, routePreviewDate, routePreviewData

COMPONENT_12:
  NAME: DashboardScreen (modified)
  PATH: mobile-app/WasteWise_app/src/screens/DashboardScreen.js
  ADDED_STATE: isReady, toggleLoading, pickupScheduled
  ADDED_UI: "I have garbage to hand over" button
```

---

## SECTION_6: FILE_FOLDER_STRUCTURE_CHANGES

```
CREATE: web-site/server/models/CollectionSchedule.js
CREATE: web-site/server/models/CollectionRoute.js
CREATE: web-site/server/utils/tsp.js
CREATE: web-site/server/utils/zones.js
CREATE: web-site/server/utils/timeHelpers.js
CREATE: web-site/server/services/routeOptimizer.service.js   (create dir if needed)
CREATE: web-site/server/jobs/routeOptimizer.job.js           (create dir if needed)
CREATE: web-site/server/controllers/routeController.js
CREATE: web-site/server/routes/routeRoutes.js
CREATE: web-site/waste-wise-dashboard/src/pages/DriverDashboard.jsx

MODIFY: web-site/server/server.js
MODIFY: web-site/server/models/User.js
MODIFY: web-site/server/models/WasteEntry.js
MODIFY: web-site/server/middleware/authMiddleware.js
MODIFY: web-site/waste-wise-dashboard/src/pages/AdminDashboard.jsx
MODIFY: web-site/waste-wise-dashboard/src/pages/Login.jsx
MODIFY: web-site/waste-wise-dashboard/src/pages/Register.jsx
MODIFY: web-site/waste-wise-dashboard/src/App.jsx
MODIFY: mobile-app/WasteWise_app/src/screens/DashboardScreen.js

DO_NOT_TOUCH: backend-api/ (entire directory)
DO_NOT_TOUCH: mobile-app/backend-api/ (entire directory)
```

---

## SECTION_7: ALGORITHM_LOGIC_SPECIFICATION

All algorithm code is embedded directly in the FILE_CONTENT blocks within SECTION_3 steps 7-11.
The implementations in those FILE_CONTENT blocks are authoritative.
Do NOT deviate from those implementations.

Key algorithm facts for reference:
```
TSP_ALGORITHM: Nearest Neighbor (greedy) + 2-opt improvement
DISTANCE_FUNCTION: Haversine great-circle, returns meters
COORDINATE_ORDER_IN_BACKEND: [longitude, latitude]
COORDINATE_ORDER_IN_LEAFLET: [latitude, longitude] — CONVERT IN FRONTEND ONLY
ROUTE_START_TIME: 08:00 AM = 480 minutes from midnight
MINUTES_PER_STOP: 5
2OPT_GUARD: If stops.length > 100, execute only 1 pass of 2-opt
EMPTY_STOP_GUARD: If stops.length === 0, return { orderedStops: [], totalDistanceKm: 0 }
```

---

## SECTION_8: API_DESIGN

### 8.1 PATCH /api/waste/:entryId/ready
```
AUTH: protect + requireRole("user")
PATH_PARAMS: entryId (ObjectId string)
BODY: { scheduledDate: ISO8601 string }
VALIDATION:
  - entryId: mongoose.Types.ObjectId.isValid() must be true
  - scheduledDate: new Date(value) must not be NaN
  - scheduledDate: must be >= today UTC midnight
  - WasteEntry must exist
  - WasteEntry.userId must match req.user._id
SUCCESS: 200 { message: "Marked as ready", entryId: String }
ERRORS: 400, 403, 404, 500
SIDE_EFFECT: Check if CollectionRoute exists for zone+date;
             if yes, include routeAlreadyGenerated: true in response
NOTE: Implement this handler inside the EXISTING waste controller file,
      not in routeController.js
```

### 8.2 GET /api/routes/today
```
AUTH: protect + requireRole("driver")
QUERY: none
LOGIC: find CollectionRoute where assignedDriverId=req.user._id AND
       collectionDate within today's day range
SUCCESS: 200 { route: CollectionRoute | null }
```

### 8.3 PATCH /api/routes/:routeId/status
```
AUTH: protect + requireRole("driver")
BODY: { status: "in_progress" | "completed" }
VALIDATION: status must be one of ["in_progress","completed"]
SUCCESS: 200 { updated: true, newStatus: String }
```

### 8.4 PATCH /api/routes/:routeId/stops/:stopOrder/complete
```
AUTH: protect + requireRole("driver")
PATH_PARAMS: routeId (ObjectId), stopOrder (positive integer)
SIDE_EFFECT: WasteEntry.updateMany on stop.wasteEntryIds → collectionStatus="collected"
SUCCESS: 200 { completedStop: Number, nextStop: Object|null, routeCompleted: Boolean }
```

### 8.5 GET /api/routes
```
AUTH: protect + requireRole("admin")
QUERY: zone? (NW|NE|SW|SE), date? (ISO8601)
SUCCESS: 200 { routes: Array<CollectionRoute> }
```

### 8.6 POST /api/routes/generate
```
AUTH: protect + requireRole("admin")
BODY: { zone: String, date: String, driverId?: String }
BEHAVIOR: Calls generateRouteForZone without await; returns 202 immediately
SUCCESS: 202 { message: "Route generation started", zone, date }
```

---

## SECTION_9: DATABASE_SCHEMA_CHANGES

### 9.1 Collection: users (MODIFY)
```
ADD FIELD: location
  type: { type: String, enum: ["Point"], default: "Point" }
  coordinates: [Number]   // [longitude, latitude]

ADD FIELD: zone
  type: String
  enum: ["NW","NE","SW","SE"]

ADD FIELD: address
  type: String

CHANGE FIELD: role
  enum: ["user","admin","driver"]   // was ["user","admin"]

ADD INDEX: { location: "2dsphere" }
```

### 9.2 Collection: wasteentries (MODIFY)
```
ADD FIELD: readyForCollection
  type: Boolean
  default: false

ADD FIELD: scheduledDate
  type: Date

ADD FIELD: collectionStatus
  type: String
  enum: ["pending","collected"]
  default: "pending"

ADD INDEX: { readyForCollection: 1, scheduledDate: 1 }
```

### 9.3 Collection: collectionschedules (CREATE NEW)
```
FIELDS:
  _id:                  ObjectId (auto)
  zone:                 String, enum ["NW","NE","SW","SE"], required
  collectionDayOfWeek:  Number, min 0, max 6, required
  assignedDriverId:     ObjectId, ref "User", required
  createdAt:            Date (auto via timestamps)
  updatedAt:            Date (auto via timestamps)

INDEXES:
  { zone: 1 }
  { collectionDayOfWeek: 1 }

RELATIONSHIPS:
  assignedDriverId → users._id
```

### 9.4 Collection: collectionroutes (CREATE NEW)
```
FIELDS:
  _id:               ObjectId (auto)
  zone:              String, enum ["NW","NE","SW","SE"], required
  collectionDate:    Date, required (normalized to start-of-day)
  generatedAt:       Date, required
  assignedDriverId:  ObjectId, ref "User", required
  stops: [{
    order:             Number, required
    userId:            ObjectId, ref "User", required
    coordinates:       [Number], required  // [lng, lat]
    address:           String, required
    estimatedArrival:  String, required
    wasteEntryIds:     [ObjectId], ref "WasteEntry"
    _id:               DISABLED (false)
  }]
  totalDistanceKm:   Number, required
  status:            String, enum ["pending","in_progress","completed"], default "pending"
  optimizedPolyline: [[Number]], required  // array of [lng, lat] pairs
  skippedUserIds:    [ObjectId], ref "User", default []
  createdAt:         Date (auto)
  updatedAt:         Date (auto)

INDEXES:
  { zone: 1, collectionDate: 1 } UNIQUE: TRUE
  { assignedDriverId: 1, collectionDate: 1 }

UNIQUE_CONSTRAINT: { zone, collectionDate }
ON_DUPLICATE_KEY: upsert (findOneAndUpdate handles this — do not catch as error)
```

---

## SECTION_10: EDGE_CASES_AND_CONSTRAINTS

### 10.1 FAILURE_CONDITIONS
```
FAILURE_1: Zone has 0 ready entries
  BEHAVIOR: Return early; do NOT create CollectionRoute; log to console

FAILURE_2: User has readyForCollection=true but missing location.coordinates
  BEHAVIOR: Exclude from route; add to skippedUserIds array in CollectionRoute

FAILURE_3: CollectionRoute upsert conflicts on unique index
  BEHAVIOR: findOneAndUpdate with upsert:true handles this correctly; NOT an error

FAILURE_4: No CollectionSchedule for a zone on cron execution
  BEHAVIOR: Skip silently; admin must seed schedule documents

FAILURE_5: driverId in schedule references deleted User
  BEHAVIOR: Route stores stale reference; GET /routes/today returns empty; admin fixes schedule

FAILURE_6: Server down at 10PM; cron does not fire
  BEHAVIOR: Admin uses POST /api/routes/generate to trigger manually

FAILURE_7: TSP receives empty stops array
  BEHAVIOR: nearestNeighborTSP returns { orderedStops: [], totalDistanceKm: 0 }
  GUARD: In service, check zoneEntries.length === 0 before calling TSP

FAILURE_8: Driver calls GET /routes/today with no route for today
  BEHAVIOR: Return { route: null } HTTP 200; DriverDashboard renders empty state

FAILURE_9: Resident marks ready AFTER route already generated
  BEHAVIOR: PATCH succeeds; resident NOT added to generated route;
  response includes routeAlreadyGenerated: true
```

### 10.2 VALIDATION_RULES
```
RULE_1:  entryId path param: mongoose.Types.ObjectId.isValid() must be true
RULE_2:  scheduledDate body: new Date(value) result must not be NaN
RULE_3:  scheduledDate must be >= today UTC midnight
RULE_4:  zone param must be strictly one of: "NW","NE","SW","SE"
RULE_5:  status body in PATCH /status must be "in_progress" or "completed"
RULE_6:  stopOrder must parseInt to integer >= 1
RULE_7:  All protected routes reject missing Authorization header with 401
RULE_8:  Driver routes reject non-driver tokens with 403
RULE_9:  Admin routes reject non-admin tokens with 403
RULE_10: User.location.coordinates must be array of exactly 2 Numbers
RULE_11: longitude range: [-180, 180]; latitude range: [-90, 90]
```

### 10.3 PERFORMANCE_CONSTRAINTS
```
CONSTRAINT_1: TSP n² complexity; acceptable for n <= 500; expected n = 20-200
CONSTRAINT_2: 2-opt limited to 1 pass when stops.length > 100
CONSTRAINT_3: Cron job max runtime: < 30 seconds for 4 zones
CONSTRAINT_4: GET /routes/today max response: ~50KB
CONSTRAINT_5: Indexes required before production load:
              wasteentries: { readyForCollection:1, scheduledDate:1 }
              collectionroutes: { zone:1, collectionDate:1 } unique
              collectionroutes: { assignedDriverId:1, collectionDate:1 }
              users: { location:"2dsphere" }
```

---

## SECTION_11: EXECUTION_RULES_FOR_AGENT

```
RULE_1_ORDERING:
  All 18 steps in SECTION_3 must execute in STRICT SEQUENTIAL ORDER.
  No step starts until the previous step's COMPLETION_SIGNAL is fully met.

RULE_2_BLOCKING:
  Any step marked BLOCKING: TRUE that fails causes IMMEDIATE HALT.
  Do not attempt to skip or work around blocking failures.

RULE_3_NO_ASSUMPTIONS:
  Do not assume any file, field, variable, or method exists unless:
    (a) Explicitly defined in this spec, OR
    (b) Confirmed present by reading the actual file first.
  When in doubt, READ the file, then act.

RULE_4_PORT_CONSISTENCY:
  All frontend API calls in waste-wise-dashboard must use port 5001.
  Zero occurrences of "localhost:5000" must remain in any dashboard file after STEP_01.

RULE_5_ES_MODULES:
  All new/modified files in web-site/server/ must use ES Module syntax.
  Syntax: import X from "Y" and export default / export function.
  Forbidden: require(), module.exports.

RULE_6_NO_COMMONJS:
  Do not create or modify any file using CommonJS in web-site/server/.
  Exception: Do not touch backend-api/ at all.

RULE_7_COORDINATE_ORDER:
  Backend stores and passes coordinates as [longitude, latitude].
  Leaflet renders coordinates as [latitude, longitude].
  Conversion happens ONLY in DriverDashboard.jsx and AdminDashboard.jsx.
  No conversion in backend code.

RULE_8_AUTH_MIDDLEWARE:
  Every route endpoint must use protect middleware.
  Endpoints with ROLE_REQUIRED must additionally use requireRole(role).

RULE_9_UPSERT_ONLY:
  CollectionRoute must only be written via findOneAndUpdate({ upsert: true }).
  Never use .create() or .insertOne() for CollectionRoute.

RULE_10_CRON_SIDE_EFFECT:
  routeOptimizer.job.js must be imported in server.js as a side-effect import:
    import "./jobs/routeOptimizer.job.js"
  This registers the cron schedule when the server boots.

RULE_11_ZONE_FILTER:
  Filter WasteEntry by zone AFTER populating userId.
  zone is a field on User, not on WasteEntry.
  Do NOT use MongoDB $lookup or aggregation pipeline.

RULE_12_EMPTY_GUARD:
  generateRouteForZone must check zoneEntries.length === 0 BEFORE calling nearestNeighborTSP.

RULE_13_INDEX_AUTO_CREATE:
  Mongoose creates indexes automatically on first server start.
  No manual migration script is needed.

RULE_14_NO_EXTERNAL_ROUTING:
  Do not use Google Maps Directions API, OSRM, Mapbox, or any external routing service.
  All distance computation uses local Haversine in utils/tsp.js.

RULE_15_LEAFLET_COORDINATES:
  In DriverDashboard.jsx:
    const polylinePositions = route.optimizedPolyline.map(([lng, lat]) => [lat, lng])
  This line is mandatory. Using raw [lng, lat] in react-leaflet renders the map incorrectly.

RULE_16_STOP_SIDE_EFFECT:
  When completing a stop, update WasteEntry.collectionStatus to "collected"
  for all IDs in stop.wasteEntryIds using WasteEntry.updateMany().

RULE_17_CRON_ERROR_ISOLATION:
  Cron job must not throw uncaught exceptions.
  Per-zone errors are caught and logged; job continues to next zone.
  Top-level cron body is wrapped in try/catch.

RULE_18_DRIVER_EMPTY_STATE:
  If GET /routes/today returns null, DriverDashboard renders:
    <p>No route assigned for today.</p>
  MapContainer must NOT be rendered with undefined or null positions.

RULE_19_FINAL_VERIFICATION_CHECKLIST:
  After STEP_18, verify ALL of the following before declaring pipeline complete:
    [ ] authMiddleware.js: exports protect() and requireRole() — file is NOT empty
    [ ] User.js: role enum is ["user","admin","driver"]
    [ ] User.js: location field with 2dsphere index exists
    [ ] User.js: zone and address fields exist
    [ ] WasteEntry.js: readyForCollection, scheduledDate, collectionStatus fields exist
    [ ] WasteEntry.js: compound index on readyForCollection + scheduledDate exists
    [ ] CollectionSchedule.js: file exists, exports Mongoose model
    [ ] CollectionRoute.js: file exists, unique index on {zone, collectionDate}
    [ ] tsp.js: exports haversine and nearestNeighborTSP
    [ ] zones.js: exports getDepotCoordinates covering NW, NE, SW, SE
    [ ] timeHelpers.js: exports minutesToTimeString
    [ ] routeOptimizer.service.js: exports generateRouteForZone
    [ ] routeOptimizer.job.js: registers cron "0 22 * * *" on import
    [ ] routeController.js: exports 5 functions
    [ ] routeRoutes.js: mounts 5 endpoints with correct auth
    [ ] server.js: imports routeRoutes AND routeOptimizer.job.js, registers /api/routes
    [ ] DriverDashboard.jsx: exists, converts [lng,lat] to [lat,lng], handles null route
    [ ] AdminDashboard.jsx: zero occurrences of "localhost:5000"
    [ ] AdminDashboard.jsx: role filter uses "user" not "resident"
    [ ] AdminDashboard.jsx: Route Preview tab exists
    [ ] DashboardScreen.js: contains ready toggle button and PATCH API call
    [ ] App.jsx: contains Route path="/driver" → DriverDashboard

  If any checkbox fails, fix it before declaring the pipeline complete.
```

---

## DOCUMENT_END
## DOCUMENT_ID: WASTEWISE-ROUTE-GEN-v2.0
## TOTAL_SECTIONS: 11
## TOTAL_PIPELINE_STEPS: 18
## TOTAL_NEW_FILES: 10
## TOTAL_MODIFIED_FILES: 9
## TOTAL_COMPLETION_SIGNALS: 18 (one per step)
## TOTAL_FINAL_VERIFICATION_CHECKPOINTS: 22
## AGENT_CONTRACT: SEQUENTIAL_STRICT — NO_ASSUMPTIONS — CHECKPOINT_AFTER_EVERY_STEP
