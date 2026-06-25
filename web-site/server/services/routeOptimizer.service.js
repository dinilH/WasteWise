import User from "../models/User.js"
import WasteEntry from "../models/WasteEntry.js"
import CollectionRoute from "../models/CollectionRoute.js"
import { nearestNeighborTSP, haversine } from "../utils/tsp.js"
import { minutesToTimeString } from "../utils/timeHelpers.js"

export async function generateRouteForZone(zone, collectionDate, driverId) {
  const startOfDay = new Date(collectionDate)
  startOfDay.setHours(0, 0, 0, 0)
  const endOfDay = new Date(collectionDate)
  endOfDay.setHours(23, 59, 59, 999)

  const entries = await WasteEntry.find({
    readyForCollection: true,
    scheduledDate: { $gte: startOfDay, $lte: endOfDay }
  }).populate("user")

  const zoneEntries = entries.filter(
    (e) =>
      e.user &&
      e.user.zone === zone &&
      Array.isArray(e.user.location?.coordinates) &&
      e.user.location.coordinates.length === 2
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
        e.user &&
        e.user.zone === zone &&
        (!e.user.location?.coordinates ||
          e.user.location.coordinates.length !== 2)
    )
    .map((e) => e.user._id)

  const stops = zoneEntries.map((e) => ({
    userId: e.user._id,
    coordinates: e.user.location.coordinates,
    address: e.user.address || "Address not set",
    wasteEntryIds: [e._id]
  }))

  // CMC (Colombo Municipal Council) coordinates: [longitude, latitude]
  const depot = [79.8638, 6.9158]

  // 1. Run straight-line Nearest Neighbor TSP to get the optimal order of stops starting/ending at CMC
  const { orderedStops, totalDistanceKm: straightLineDistanceKm } = nearestNeighborTSP(depot, stops)

  let optimizedPolyline = []
  let totalDistanceKm = straightLineDistanceKm
  let stopsWithTime = []

  const START_MINUTES = 480
  const MINUTES_PER_STOP = 5 // Service time per stop in minutes

  try {
    // 2. Query real road network route from OSRM API using ordered stop sequence
    const coordString = [depot, ...orderedStops.map((s) => s.coordinates), depot]
      .map(([lng, lat]) => `${lng},${lat}`)
      .join(";")

    const osrmUrl = `http://router.project-osrm.org/route/v1/driving/${coordString}?overview=full&geometries=geojson`
    console.log(`[RouteOptimizer] Querying OSRM routing API for Zone ${zone} with CMC depot...`)
    
    const response = await fetch(osrmUrl)
    const osrmData = await response.json()

    if (osrmData.code === "Ok" && osrmData.routes && osrmData.routes.length > 0) {
      const mainRoute = osrmData.routes[0]
      
      // Turn-by-turn road geometries
      optimizedPolyline = mainRoute.geometry.coordinates
      
      // Real road distance (converted from meters to km)
      totalDistanceKm = parseFloat((mainRoute.distance / 1000).toFixed(2))

      // Compute precise arrival times based on leg durations
      let timeAccumulator = START_MINUTES
      stopsWithTime = orderedStops.map((s, i) => {
        const legDurationSeconds = mainRoute.legs[i]?.duration || 300 // default 5 mins if leg missing
        const legDurationMinutes = legDurationSeconds / 60
        
        // Add transit time
        timeAccumulator += legDurationMinutes
        const arrivalTimeStr = minutesToTimeString(Math.round(timeAccumulator))
        
        // Add service time at stop
        timeAccumulator += MINUTES_PER_STOP

        return {
          order: i + 1,
          userId: s.userId,
          coordinates: s.coordinates,
          address: s.address,
          estimatedArrival: arrivalTimeStr,
          wasteEntryIds: s.wasteEntryIds
        }
      })

      console.log(`[RouteOptimizer] OSRM Route successful for Zone ${zone} from CMC. Distance: ${totalDistanceKm} km.`)
    } else {
      throw new Error(`OSRM API returned code ${osrmData.code}`)
    }
  } catch (err) {
    console.error(`[RouteOptimizer] OSRM routing failed (falling back to straight-line):`, err.message)
    
    // Fallback: straight-line path and simple linear ETAs
    optimizedPolyline = [
      depot,
      ...orderedStops.map((s) => s.coordinates),
      depot
    ]
    totalDistanceKm = straightLineDistanceKm
    
    stopsWithTime = orderedStops.map((s, i) => ({
      order: i + 1,
      userId: s.userId,
      coordinates: s.coordinates,
      address: s.address,
      estimatedArrival: minutesToTimeString(START_MINUTES + i * MINUTES_PER_STOP),
      wasteEntryIds: s.wasteEntryIds
    }))
  }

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
    `[RouteOptimizer] Zone ${zone}: route saved — ${stopsWithTime.length} stops, ${totalDistanceKm} km`
  )
}
