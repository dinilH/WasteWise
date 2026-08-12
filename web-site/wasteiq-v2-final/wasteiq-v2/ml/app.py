"""
WasteIQ FastAPI v2 — Complete ML Dispatch API
===============================================
Run:   uvicorn app:app --reload --port 5000
Docs:  http://localhost:5000/docs

If you see sklearn version warnings, run:  python retrain.py
"""
from fastapi import FastAPI, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Optional, List
import pandas as pd
import numpy as np
import joblib
import json
import warnings
import os
from datetime import datetime, timedelta
from math import radians, sin, cos, sqrt, atan2
from ortools.sat.python import cp_model
from ortools.constraint_solver import routing_enums_pb2, pywrapcp

# Suppress sklearn version warnings
warnings.filterwarnings("ignore")

# App Initialization
app = FastAPI(title="WasteIQ API v2", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)

# Global variables for model assets
model = None
enc = None
df_hist = None
META = None
le_zone = None
le_season = None

ZONES = ["Zone_A", "Zone_B", "Zone_C", "Zone_D"]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday"]
FEATURES = [
    "zone_enc", "season_enc", "month", "month_sin", "month_cos",
    "week_num", "week_sin", "week_cos", "day_idx", "households",
    "lag7", "lag14", "waste_per_hh"
]
FLEET = [
    {"name": "Truck_15T", "capacity": 15000},
    {"name": "Truck_8T", "capacity": 8000},
    {"name": "Truck_3T", "capacity": 3000},
    {"name": "Truck_2T", "capacity": 2000}
]
ZONE_HH = {"Zone_A": 420, "Zone_B": 680, "Zone_C": 290, "Zone_D": 170}
COORDS = {
    "Zone_A": [6.95, 79.85],
    "Zone_B": [6.95, 79.95],
    "Zone_C": [6.85, 79.85],
    "Zone_D": [6.85, 79.95]
}
DEPOT = [6.9158, 79.8638]
ZONE_KM = {"Zone_A": 18.5, "Zone_B": 22.0, "Zone_C": 15.0, "Zone_D": 25.0}
FSPECS = {
    "small": {"capacity_kg": 2000, "fuel_l_per_100km": 12.0},
    "medium": {"capacity_kg": 8000, "fuel_l_per_100km": 20.0},
    "large": {"capacity_kg": 15000, "fuel_l_per_100km": 30.0}
}
AVAIL = {"small": 2, "medium": 2, "large": 2}
ZONE_MAX = {"Zone_A": 12000, "Zone_B": 18000, "Zone_C": 9000, "Zone_D": 6000}
GROWTH, BASE_YEAR = 0.015, 2019

# Safely Load Assets
try:
    if os.path.exists("waste_model.pkl"):
        model = joblib.load("waste_model.pkl")
    if os.path.exists("encoders.pkl"):
        enc = joblib.load("encoders.pkl")
        le_zone = enc.get("zone")
        le_season = enc.get("season")
    if os.path.exists("waste_dataset.csv"):
        df_hist = pd.read_csv("waste_dataset.csv")
        if "households" in df_hist.columns and "waste_kg" in df_hist.columns:
            df_hist["waste_per_hh"] = df_hist["waste_kg"] / df_hist["households"]
    if os.path.exists("model_meta.json"):
        with open("model_meta.json") as f:
            META = json.load(f)
            ZONES = META.get("zones", ZONES)
            DAYS = META.get("days", DAYS)
            FEATURES = META.get("features", FEATURES)
            FLEET = META.get("fleet", FLEET)
            COORDS = META.get("zone_coords", COORDS)
            DEPOT = META.get("depot_coords", DEPOT)
            ZONE_KM = META.get("zone_route_km", ZONE_KM)
            FSPECS = META.get("fleet_specs", FSPECS)
            AVAIL = META.get("available_fleet", AVAIL)
            ZONE_MAX = META.get("zone_max_weekly_kg", ZONE_MAX)
except Exception as e:
    print(f"⚠️ Warning loading assets: {e}. Falling back to default parameters.")


# Pydantic Response Models
class VehicleOut(BaseModel):
    name: str
    count: int
    total_capacity_kg: int
    utilization_pct: float

class CpsatFleet(BaseModel):
    small: int
    medium: int
    large: int
    estimated_fuel_L: float

class ZoneOut(BaseModel):
    zone: str
    season: str
    predicted_kg: int
    vehicles: List[VehicleOut]
    total_capacity_kg: int
    utilization_pct: float
    fill_pct: float
    collection_threshold_pct: float
    active_stop: bool
    cpsat_fleet: CpsatFleet
    cvrp_route: List[str]
    cvrp_distance_m: int

class PredictResponse(BaseModel):
    week_start: str
    week_end: str
    grand_total_kg: int
    season: str
    dynamic_threshold: float
    total_cvrp_distance_m: int
    zones: List[ZoneOut]

class HealthResponse(BaseModel):
    status: str
    zones: List[str]


# Date Helpers
def get_monday(s: str) -> datetime:
    d = datetime.strptime(s, "%Y-%m-%d")
    return d - timedelta(days=d.weekday())

def next_monday() -> datetime:
    t = datetime.today()
    days = (7 - t.weekday()) % 7
    return t + timedelta(days=days if days else 7)

def get_season(dt: datetime) -> str:
    m, d = dt.month, dt.day
    if m == 4 and d in [13, 14]:
        return "AvuruduPeak"
    if (m == 4 and d >= 5) or (m == 5 and d <= 1):
        return "Avurudu"
    if m in [11, 12] or (m == 1 and d <= 1):
        return "Christmas"
    if m in [6, 7, 8, 9, 10]:
        return "Monsoon"
    if m in [2, 3]:
        return "LowDemand"
    return "Normal"


# Season-aware lag: pulls from same season in history
def season_lag(zone: str, monday: datetime):
    """
    Uses same-season historical rows for lag features.
    """
    if df_hist is None or "season" not in df_hist.columns:
        return 4500.0, 4300.0  # Safe fallbacks

    zdf = df_hist[df_hist["zone"] == zone].copy()
    s = get_season(monday)
    same = zdf[zdf["season"] == s].sort_values("date")
    if len(same) >= 4:
        l7 = same["waste_kg"].iloc[-4:].mean()
        l14 = same["waste_kg"].iloc[-8:-4].mean() if len(same) >= 8 else l7
    elif len(zdf) >= 4:
        l7 = zdf["waste_kg"].iloc[-4:].mean()
        l14 = zdf["waste_kg"].iloc[-8:-4].mean()
    else:
        l7, l14 = 4500.0, 4300.0
    return float(l7), float(l14)


# Vehicle Assignment
def greedy_vehicles(waste_kg: int) -> List[dict]:
    by_asc = sorted(FLEET, key=lambda v: v["capacity"])
    by_desc = sorted(FLEET, key=lambda v: v["capacity"], reverse=True)
    for v in by_asc:
        if v["capacity"] >= waste_kg:
            return [{
                "name": v["name"],
                "count": 1,
                "total_capacity_kg": v["capacity"],
                "utilization_pct": round(waste_kg / v["capacity"] * 100, 1)
            }]
    result, rem = [], waste_kg
    for v in by_desc:
        if rem <= 0:
            break
        if v["capacity"] <= rem:
            qty = int(rem // v["capacity"])
            result.append({
                "name": v["name"],
                "count": qty,
                "total_capacity_kg": v["capacity"] * qty,
                "utilization_pct": 100.0
            })
            rem -= v["capacity"] * qty
    if rem > 0:
        cap = 2000
        qty = int(np.ceil(rem / cap))
        result.append({
            "name": "Truck_2T",
            "count": qty,
            "total_capacity_kg": qty * cap,
            "utilization_pct": round(rem / (qty * cap) * 100, 1)
        })
    return result

def compute_threshold(n_trucks: int, n_zones: int, base: float = 0.65, max_t: float = 0.85) -> float:
    pressure = n_zones / max(n_trucks * 10, 1)
    delta = min(0.20, (pressure - 1) * 0.10) if pressure > 1 else 0.0
    return round(min(max_t, base + delta), 4)

def optimize_fleet(waste_kg: int, route_km: float) -> dict:
    """
    Minimises fuel cost based on vehicle specs and capacity.
    """
    cp = cp_model.CpModel()
    disp = {t: cp.NewIntVar(0, AVAIL[t], t) for t in AVAIL}

    cp.Add(
        sum(disp[t] * FSPECS[t]["capacity_kg"] for t in disp) >= int(waste_kg)
    )

    SCALE = 1000
    cp.Minimize(
        sum(disp[t] * int(FSPECS[t]["fuel_l_per_100km"] * route_km * SCALE) for t in disp)
    )

    sv = cp_model.CpSolver()
    sv.parameters.max_time_in_seconds = 8.0
    status = sv.Solve(cp)

    if status in (cp_model.OPTIMAL, cp_model.FEASIBLE):
        res = {t: sv.Value(disp[t]) for t in disp}
        fuel = round(
            sum(res[t] * FSPECS[t]["fuel_l_per_100km"] * route_km / 100 for t in disp), 2
        )
        return {
            "small": res.get("small", 0),
            "medium": res.get("medium", 0),
            "large": res.get("large", 0),
            "estimated_fuel_L": fuel,
        }
    return {"small": 0, "medium": 0, "large": 0, "estimated_fuel_L": 0.0}


# S1: CVRP Routing
def haversine_m(a: list, b: list) -> int:
    R = 6_371_000
    la1, lo1, la2, lo2 = map(radians, [a[0], a[1], b[0], b[1]])
    dlt, dlo = la2 - la1, lo2 - lo1
    h = sin(dlt / 2)**2 + cos(la1) * cos(la2) * sin(dlo / 2)**2
    return int(R * 2 * atan2(sqrt(h), sqrt(1 - h)))

def run_cvrp(active_zones: list) -> tuple:
    empty = {z: {"route": [], "distance_m": 0} for z in ZONES}
    if not active_zones:
        return empty, 0

    n_trucks = 2
    coords = [DEPOT] + [COORDS[z] for z in active_zones]
    demands = [0] + [1] * len(active_zones)
    caps = [len(active_zones)] * n_trucks

    dm = [[haversine_m(coords[i], coords[j]) for j in range(len(coords))] for i in range(len(coords))]

    mgr = pywrapcp.RoutingIndexManager(len(coords), n_trucks, 0)
    rt = pywrapcp.RoutingModel(mgr)

    tc = rt.RegisterTransitCallback(lambda i, j: dm[mgr.IndexToNode(i)][mgr.IndexToNode(j)])
    rt.SetArcCostEvaluatorOfAllVehicles(tc)

    dc = rt.RegisterUnaryTransitCallback(lambda i: demands[mgr.IndexToNode(i)])
    rt.AddDimensionWithVehicleCapacity(dc, 0, caps, True, "Cap")

    p = pywrapcp.DefaultRoutingSearchParameters()
    p.first_solution_strategy = routing_enums_pb2.FirstSolutionStrategy.PATH_CHEAPEST_ARC
    p.local_search_metaheuristic = routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    p.time_limit.seconds = 5

    sol = rt.SolveWithParameters(p)

    ordered_zones = []
    total_dist = 0

    if sol:
        total_dist = int(sol.ObjectiveValue())
        for v in range(n_trucks):
            route = []
            idx = rt.Start(v)
            while not rt.IsEnd(idx):
                node = mgr.IndexToNode(idx)
                if 1 <= node <= len(active_zones):
                    route.append(active_zones[node - 1])
                idx = sol.Value(rt.NextVar(idx))
            ordered_zones.extend(route)

    if not ordered_zones:
        ordered_zones = list(active_zones)

    per_zone_dist = total_dist // max(len(active_zones), 1)

    result = {}
    for zone in ZONES:
        result[zone] = {
            "route": ordered_zones if zone in active_zones else [],
            "distance_m": per_zone_dist if zone in active_zones else 0,
        }
    return result, total_dist


# RF Prediction
def predict_zone_totals(monday: datetime) -> dict:
    yr_off = max(monday.year - BASE_YEAR, 0)
    wn = monday.isocalendar()[1]
    result = {}

    for zone in ZONES:
        if model is not None and le_zone is not None and le_season is not None:
            lag7, lag14 = season_lag(zone, monday)
            hh = int(ZONE_HH.get(zone, 300) * (1 + GROWTH)**yr_off)
            wph = lag7 / hh
            total = 0

            for di, _ in enumerate(DAYS):
                dt2 = monday + timedelta(days=di)
                s = get_season(dt2)
                month = dt2.month

                row = {
                    "zone_enc": le_zone.transform([zone])[0],
                    "season_enc": le_season.transform([s])[0],
                    "month": month,
                    "month_sin": np.sin(2 * np.pi * month / 12),
                    "month_cos": np.cos(2 * np.pi * month / 12),
                    "week_num": wn,
                    "week_sin": np.sin(2 * np.pi * wn / 52),
                    "week_cos": np.cos(2 * np.pi * wn / 52),
                    "day_idx": di,
                    "households": hh,
                    "lag7": lag7,
                    "lag14": lag14,
                    "waste_per_hh": wph,
                }
                X = pd.DataFrame([row])[FEATURES]
                total += int(model.predict(X)[0])

            result[zone] = total
        else:
            # Synthetic fallback when PKL models are not present
            s = get_season(monday)
            mult = 1.35 if s == "Christmas" else (1.25 if s == "Avurudu" else 1.0)
            base_map = {"Zone_A": 8500, "Zone_B": 14200, "Zone_C": 6100, "Zone_D": 4200}
            result[zone] = int(base_map.get(zone, 5000) * mult)

    return result


# Full Pipeline: RF → S2 → S3 → S1
def run_pipeline(monday: datetime) -> dict:
    zone_kg = predict_zone_totals(monday)

    n_trucks = sum(AVAIL.values())
    threshold = compute_threshold(n_trucks, len(ZONES))
    thresh = {
        z: {
            "fill_pct": round(zone_kg[z] / ZONE_MAX.get(z, 10000), 4),
            "active_stop": (zone_kg[z] / ZONE_MAX.get(z, 10000)) >= threshold,
        }
        for z in ZONES
    }
    active = [z for z in ZONES if thresh[z]["active_stop"]]
    if not active:
        active = list(ZONES)

    # S1 — CVRP Route
    cvrp_routes, total_dist = run_cvrp(active)

    # S3 — CP-SAT fleet per zone + assemble response
    zones_out = []
    for zone in ZONES:
        kg = zone_kg[zone]
        vehicles = greedy_vehicles(kg)
        total_cap = sum(v["total_capacity_kg"] for v in vehicles)
        cpsat = optimize_fleet(kg, ZONE_KM.get(zone, 20.0))
        cvrp = cvrp_routes[zone]
        ti = thresh[zone]

        zones_out.append({
            "zone": zone,
            "season": get_season(monday),
            "predicted_kg": kg,
            "vehicles": vehicles,
            "total_capacity_kg": total_cap,
            "utilization_pct": round(kg / total_cap * 100, 1) if total_cap else 0.0,
            "fill_pct": ti["fill_pct"],
            "collection_threshold_pct": threshold,
            "active_stop": ti["active_stop"],
            "cpsat_fleet": {
                "small": cpsat.get("small", 0),
                "medium": cpsat.get("medium", 0),
                "large": cpsat.get("large", 0),
                "estimated_fuel_L": cpsat.get("estimated_fuel_L", 0.0),
            },
            "cvrp_route": cvrp["route"],
            "cvrp_distance_m": cvrp["distance_m"],
        })

    return {
        "week_start": monday.strftime("%Y-%m-%d"),
        "week_end": (monday + timedelta(days=3)).strftime("%Y-%m-%d"),
        "grand_total_kg": sum(zone_kg.values()),
        "season": get_season(monday),
        "dynamic_threshold": threshold,
        "total_cvrp_distance_m": total_dist,
        "zones": zones_out,
    }


# Routes
@app.get(
    "/api/predict",
    response_model=PredictResponse,
    summary="Predict waste + dispatch plan for a given week"
)
def predict(week: Optional[str] = Query(default=None)):
    try:
        monday = get_monday(week) if week else next_monday()
    except ValueError:
        raise HTTPException(400, "Use YYYY-MM-DD format.")
    return run_pipeline(monday)

@app.get("/api/health", response_model=HealthResponse)
def health():
    return {"status": "ok", "zones": ZONES}

if __name__ == "__main__":
    import uvicorn
    print("WasteIQ v2  →  http://localhost:5000")
    print("Swagger     →  http://localhost:5000/docs")
    uvicorn.run("app:app", host="0.0.0.0", port=5000, reload=True)