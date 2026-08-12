import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Rectangle,
  Polyline,
} from "react-leaflet";

import "leaflet/dist/leaflet.css";
import L from "leaflet";

// ✅ Fix Leaflet marker icon issue
delete L.Icon.Default.prototype._getIconUrl;

L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// CMC coordinates [latitude, longitude] for map markers/routing comparison
const CMC_MAP_LATLNG = [6.9158, 79.8638];

// Helper to find the index of the coordinate in optimizedPolyline closest to the target
const findClosestIndex = (polyline, target) => {
  let minDistance = Infinity;
  let closestIndex = 0;
  for (let i = 0; i < polyline.length; i++) {
    const dist = Math.pow(polyline[i][0] - target[0], 2) + Math.pow(polyline[i][1] - target[1], 2);
    if (dist < minDistance) {
      minDistance = dist;
      closestIndex = i;
    }
  }
  return closestIndex;
};

// Helper to get angle in degrees between two LatLngs for direction arrows
const getAngle = (c1, c2) => {
  const dy = c2[0] - c1[0];
  const dx = c2[1] - c1[1];
  return (Math.atan2(dy, dx) * 180) / Math.PI;
};

// ======================================================
// WASTEPREDICTOR V2 CONSTANTS & HELPERS
// ======================================================

const T = {
  bg: "#090d12", surface: "#111720", card: "#172030", border: "#1f2e40",
  green: "#22d98a", blue: "#38bdf8", amber: "#f59e0b", purple: "#a78bfa",
  red: "#f87171", text: "#d4e4f7", muted: "#4d6a84",
  mono: "'DM Mono','Courier New',monospace",
  font: "'Outfit','Segoe UI',system-ui,sans-serif",
};

const ZONE_ACCENT = { Zone_A: T.green, Zone_B: T.blue, Zone_C: T.amber, Zone_D: T.purple };
const VEHICLE_ACCENT = { Truck_15T: T.blue, Truck_8T: T.green, Truck_3T: T.amber, Truck_2T: T.purple };
const VEHICLE_ICON = { Truck_15T: "🚛", Truck_8T: "🚚", Truck_3T: "🚐", Truck_2T: "🚌" };
const SEASON_LABEL = { Christmas: "🎄 Christmas", Avurudu: "🌸 Avurudu", Monsoon: "🌧 Monsoon", Normal: "☀️ Normal" };
const SEASON_COLOR = { Christmas: T.blue, Avurudu: T.amber, Monsoon: T.purple, Normal: T.muted };
const ZONE_KM_LABELS = { Zone_A: 18.5, Zone_B: 22, Zone_C: 15, Zone_D: 25 };

function getMondayISO(s) {
  const d = new Date(s + "T00:00:00"), day = d.getDay();
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1));
  return d.toISOString().split("T")[0];
}

function nextMondayISO() {
  const t = new Date(), add = t.getDay() === 0 ? 1 : 8 - t.getDay();
  const d = new Date(t); d.setDate(t.getDate() + add);
  return d.toISOString().split("T")[0];
}

function fmtDate(iso) {
  return new Date(iso + "T00:00:00")
    .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function fmtKg(n) { return n >= 1000 ? `${(n / 1000).toFixed(1)}T` : `${n} kg`; }

// KPI card
function KpiBox({ value, label, sub, color, icon }) {
  return (
    <div style={{
      flex: "1 1 140px", background: T.card,
      border: `1px solid ${T.border}`, borderTop: `2px solid ${color}`,
      borderRadius: 12, padding: "16px 18px",
    }}>
      <div style={{
        fontSize: "0.65rem", color: T.muted, fontFamily: T.mono,
        letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 7
      }}>
        {icon} {label}
      </div>
      <div style={{ fontSize: "1.7rem", fontWeight: 800, color, lineHeight: 1 }}>{value}</div>
      {sub && <div style={{ fontSize: "0.63rem", color: T.muted, marginTop: 5 }}>{sub}</div>}
    </div>
  );
}

// Vehicle pill
function VPill({ name, count, utilization_pct }) {
  const color = VEHICLE_ACCENT[name] ?? T.muted;
  const icon = VEHICLE_ICON[name] ?? "🚗";
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8,
      background: `${color}12`, border: `1px solid ${color}35`,
      borderRadius: 8, padding: "8px 12px",
    }}>
      <span style={{ fontSize: "1.1rem" }}>{icon}</span>
      <div>
        <div style={{ fontWeight: 700, fontSize: "0.8rem", color }}>
          {count > 1 ? `${count}× ` : ""}{name.replace("_", " ")}
        </div>
        <div style={{ fontSize: "0.62rem", color: T.muted, fontFamily: T.mono }}>
          {utilization_pct}% load
        </div>
      </div>
    </div>
  );
}

// CP-SAT fleet badge
function CpsatBadge({ fleet }) {
  const rows = [
    { key: "large", label: "15T", color: T.blue },
    { key: "medium", label: "8T", color: T.green },
    { key: "small", label: "2T", color: T.purple },
  ].filter(r => fleet[r.key] > 0);

  if (rows.length === 0)
    return <span style={{ color: T.muted, fontSize: "0.65rem" }}>No trucks needed</span>;

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
      {rows.map((r, i) => (
        <span key={i} style={{
          background: `${r.color}12`, border: `1px solid ${r.color}35`,
          color: r.color, borderRadius: 6, padding: "4px 10px",
          fontSize: "0.7rem", fontFamily: T.mono, fontWeight: 700,
        }}>
          {fleet[r.key]}× {r.label}
        </span>
      ))}
      <span style={{
        background: `${T.amber}10`, border: `1px solid ${T.amber}30`,
        color: T.amber, borderRadius: 6, padding: "4px 10px",
        fontSize: "0.7rem", fontFamily: T.mono,
      }}>
        ⛽ {fleet.estimated_fuel_L} L
      </span>
    </div>
  );
}

// CVRP route display
function CvrpRoute({ route, distance_m }) {
  const unique = [...new Set(route)];
  if (unique.length === 0)
    return <span style={{ color: T.muted, fontSize: "0.65rem", fontFamily: T.mono }}>
      — not scheduled this week
    </span>;

  return (
    <div style={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 5 }}>
      <span style={{ fontSize: "0.65rem", color: T.muted, fontFamily: T.mono }}>depot</span>
      {unique.map((z, i) => {
        const color = ZONE_ACCENT[z] ?? T.muted;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 5 }}>
            <span style={{ color: T.muted, fontSize: "0.65rem" }}>→</span>
            <span style={{
              background: `${color}15`, border: `1px solid ${color}30`,
              color, borderRadius: 5, padding: "3px 9px",
              fontSize: "0.65rem", fontFamily: T.mono, fontWeight: 700,
            }}>{z}</span>
          </div>
        );
      })}
      <span style={{ color: T.muted, fontSize: "0.65rem" }}>→ depot</span>
      <span style={{ color: T.muted, fontSize: "0.63rem", fontFamily: T.mono, marginLeft: 4 }}>
        ({(distance_m / 1000).toFixed(1)} km)
      </span>
    </div>
  );
}

// Section label
function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize: "0.6rem", color: T.muted, fontFamily: T.mono,
      letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 8,
    }}>
      {children}
    </div>
  );
}

// Zone card
function ZoneCard({ zone, predicted_kg, vehicles, fill_pct,
  collection_threshold_pct, active_stop,
  cpsat_fleet, cvrp_route, cvrp_distance_m, season, maxKg }) {
  const [open, setOpen] = useState(false);
  const color = ZONE_ACCENT[zone] ?? T.text;
  const barPct = Math.max((predicted_kg / maxKg) * 100, 4).toFixed(1);
  const fillPct = (fill_pct * 100).toFixed(1);
  const thrPct = (collection_threshold_pct * 100).toFixed(1);
  const sc = SEASON_COLOR[season] ?? T.muted;

  return (
    <div style={{
      background: T.card, border: `1px solid ${T.border}`,
      borderLeft: `3px solid ${active_stop ? color : T.border}`,
      borderRadius: 12, overflow: "hidden",
      opacity: active_stop ? 1 : 0.6,
      transition: "opacity 0.2s",
    }}>

      {/* Header */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width: "100%", background: "none", border: "none",
          cursor: "pointer", padding: "16px 20px",
          display: "flex", alignItems: "center",
          justifyContent: "space-between", flexWrap: "wrap", gap: 10,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span style={{
            width: 9, height: 9, borderRadius: "50%", flexShrink: 0,
            background: active_stop ? color : T.muted,
            boxShadow: active_stop ? `0 0 8px ${color}` : "none",
            display: "inline-block",
          }} />
          <span style={{ fontWeight: 700, fontSize: "1rem", color: T.text }}>{zone}</span>

          {/* Active / Skip badge */}
          {active_stop
            ? <span style={{
              background: `${T.green}15`, border: `1px solid ${T.green}30`,
              color: T.green, borderRadius: 5, padding: "2px 9px",
              fontSize: "0.62rem", fontFamily: T.mono, fontWeight: 700,
            }}>COLLECT</span>
            : <span style={{
              background: `${T.muted}12`, border: `1px solid ${T.muted}25`,
              color: T.muted, borderRadius: 5, padding: "2px 9px",
              fontSize: "0.62rem", fontFamily: T.mono,
            }}>SKIP</span>
          }

          {/* Season badge */}
          <span style={{
            background: `${sc}12`, border: `1px solid ${sc}25`,
            color: sc, borderRadius: 5, padding: "2px 9px",
            fontSize: "0.62rem", fontFamily: T.mono,
          }}>
            {SEASON_LABEL[season] ?? season}
          </span>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{ textAlign: "right" }}>
            <div style={{
              fontSize: "1.4rem", fontWeight: 800,
              color: active_stop ? color : T.muted
            }}>
              {fmtKg(predicted_kg)}
            </div>
            <div style={{ fontSize: "0.62rem", color: T.muted, fontFamily: T.mono }}>
              {fillPct}% full · {thrPct}% threshold
            </div>
          </div>
          <span style={{ color: T.muted, fontSize: "0.85rem" }}>
            {open ? "▲" : "▼"}
          </span>
        </div>
      </button>

      {/* Waste volume bar */}
      <div style={{
        margin: "0 20px 14px",
        background: "rgba(255,255,255,0.04)",
        borderRadius: 6, height: 8, overflow: "hidden",
      }}>
        <div style={{
          width: `${barPct}%`, height: "100%",
          background: `linear-gradient(90deg,${active_stop ? color : T.muted},${active_stop ? color + "88" : T.muted + "33"})`,
          borderRadius: 6, transition: "width 1s cubic-bezier(.4,0,.2,1)",
        }} />
      </div>

      {open && (
        <div style={{
          borderTop: `1px solid ${T.border}`,
          padding: "18px 20px",
          display: "flex", flexDirection: "column", gap: 18,
        }}>

          {/* S2 — Fill vs threshold */}
          <div>
            <SectionLabel>Fill Level vs Collection Threshold</SectionLabel>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
              <div style={{
                flex: 1, height: 10,
                background: "rgba(255,255,255,0.05)",
                borderRadius: 5, overflow: "hidden", position: "relative",
              }}>
                <div style={{
                  width: `${Math.min(fill_pct * 100, 100)}%`, height: "100%",
                  background: active_stop ? T.green : T.muted,
                  borderRadius: 5, transition: "width 0.8s ease",
                }} />
                <div style={{
                  position: "absolute", top: 0, bottom: 0,
                  left: `${collection_threshold_pct * 100}%`,
                  width: 2, background: T.amber, borderRadius: 1,
                }} />
              </div>
              <span style={{
                fontSize: "0.65rem", color: T.muted, fontFamily: T.mono,
                flexShrink: 0, minWidth: 200, textAlign: "right"
              }}>
                {fillPct}% filled / {thrPct}% threshold
              </span>
            </div>
            <div style={{ fontSize: "0.63rem", color: active_stop ? T.green : T.muted }}>
              {active_stop
                ? `✓ Above threshold — scheduled for collection`
                : `✗ Below threshold — skip this week, save fuel`}
            </div>
          </div>

          <div>
            <SectionLabel>Recommended Trucks (Fuel Optimised)</SectionLabel>
            <CpsatBadge fleet={cpsat_fleet} />
            <div style={{ fontSize: "0.62rem", color: T.muted, marginTop: 6 }}>
              Route distance for this zone: {ZONE_KM_LABELS[zone]} km from depot
            </div>
          </div>

          <div>
            <SectionLabel>Collection Route This Week</SectionLabel>
            <CvrpRoute route={cvrp_route} distance_m={cvrp_distance_m} />
          </div>

          <div>
            <SectionLabel>Vehicle Capacity Required</SectionLabel>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {vehicles.map((v, i) => <VPill key={i} {...v} />)}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

// WastePredictor component embedded into the dashboard
function WastePredictor({ apiBase = "http://localhost:5000" }) {
  const [pickedDate, setPickedDate] = useState(nextMondayISO());
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchData = useCallback(async (dateISO) => {
    setLoading(true); setError(null);
    try {
      const monday = getMondayISO(dateISO);
      const res = await fetch(`${apiBase}/api/predict?week=${monday}`);
      if (!res.ok) throw new Error(`Server responded with ${res.status}`);
      setData(await res.json());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [apiBase]);

  // Auto-load next week on mount
  useEffect(() => { fetchData(pickedDate); }, []); // eslint-disable-line

  const maxKg = data ? Math.max(...data.zones.map(z => z.predicted_kg)) : 1;
  const isNextWeek = data?.week_start === nextMondayISO();
  const activeCount = data?.zones.filter(z => z.active_stop).length ?? 0;
  const totalFuel = data?.zones.reduce((s, z) => s + z.cpsat_fleet.estimated_fuel_L, 0) ?? 0;
  const sc = data ? (SEASON_COLOR[data.season] ?? T.muted) : T.muted;

  return (
    <div style={{
      background: T.bg, color: T.text, fontFamily: T.font,
      borderRadius: 18, border: `1px solid ${T.border}`,
      overflow: "hidden", maxWidth: 940, margin: "0 auto",
    }}>

      <div style={{
        background: T.surface, borderBottom: `1px solid ${T.border}`,
        padding: "16px 24px",
        display: "flex", alignItems: "center",
        justifyContent: "space-between", flexWrap: "wrap", gap: 12,
      }}>
        {/* Brand */}
        <div style={{ display: "flex", alignItems: "center", gap: 11 }}>
          <div style={{
            width: 38, height: 38, borderRadius: 10,
            background: `linear-gradient(135deg,${T.green},#00a86b)`,
            display: "grid", placeItems: "center", fontSize: 19,
            boxShadow: `0 0 16px ${T.green}40`, flexShrink: 0,
          }}>♻</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: "1.1rem", letterSpacing: "-0.3px" }}>
              Waste<span style={{ color: T.green }}>IQ</span>
              <span style={{
                background: `${T.blue}15`, border: `1px solid ${T.blue}30`,
                color: T.blue, borderRadius: 4, padding: "1px 7px", marginLeft: 8,
                fontSize: "0.6rem", fontFamily: T.mono,
              }}>v2</span>
            </div>
            <div style={{ fontSize: "0.63rem", color: T.muted, fontFamily: T.mono }}>
              Weekly Waste Prediction & Dispatch Planner
            </div>
          </div>
        </div>

        {/* Week picker */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <div style={{
            display: "flex", alignItems: "center",
            background: T.card, border: `1px solid ${T.border}`,
            borderRadius: 9, overflow: "hidden",
          }}>
            <span style={{
              padding: "0 12px", fontSize: "0.62rem", color: T.muted,
              fontFamily: T.mono, letterSpacing: "0.06em", userSelect: "none",
            }}>WEEK OF</span>
            <input
              type="date"
              value={pickedDate}
              onChange={e => setPickedDate(e.target.value)}
              style={{
                background: "transparent", border: "none", color: T.text,
                fontFamily: T.mono, fontSize: "0.8rem",
                padding: "8px 12px", outline: "none", cursor: "pointer",
              }}
            />
          </div>
          <button
            onClick={() => fetchData(pickedDate)}
            disabled={loading}
            style={{
              background: loading ? T.border : T.green,
              color: loading ? T.muted : "#090d12",
              border: "none", borderRadius: 8,
              padding: "9px 20px", fontWeight: 700,
              fontSize: "0.85rem", fontFamily: T.font,
              cursor: loading ? "not-allowed" : "pointer",
              transition: "background 0.2s",
            }}
          >
            {loading ? "Loading…" : "Predict →"}
          </button>
        </div>
      </div>

      <div style={{ padding: "22px 24px", display: "flex", flexDirection: "column", gap: 22 }}>

        {loading && (
          <div style={{
            textAlign: "center", padding: "56px 0",
            color: T.muted, fontFamily: T.mono,
            fontSize: "0.72rem", letterSpacing: "0.1em",
          }}>
            <style>{`@keyframes wiq-spin{to{transform:rotate(360deg)}}`}</style>
            <div style={{
              width: 34, height: 34, borderRadius: "50%",
              border: `3px solid ${T.border}`, borderTopColor: T.green,
              margin: "0 auto 16px",
              animation: "wiq-spin 0.75s linear infinite",
            }} />
            CALCULATING DISPATCH PLAN…
          </div>
        )}

        {error && !loading && (
          <div style={{
            background: `${T.red}12`, border: `1px solid ${T.red}35`,
            borderRadius: 12, padding: "18px 22px",
            display: "flex", gap: 14, alignItems: "flex-start",
          }}>
            <span style={{ fontSize: "1.3rem", flexShrink: 0 }}>⚠️</span>
            <div>
              <div style={{ fontWeight: 700, color: T.red, marginBottom: 5, fontSize: "0.95rem" }}>
                Cannot reach the API server
              </div>
              <div style={{ fontSize: "0.75rem", color: T.muted, lineHeight: 1.6 }}>
                {error}<br />
                Make sure <code style={{ color: T.amber }}>{apiBase}</code> is running.<br />
                Run: <code style={{ color: T.green }}>uvicorn app:app --reload --port 5000</code>
              </div>
            </div>
          </div>
        )}

        {/* RESULTS */}
        {data && !loading && (() => {
          return (
            <>
              {/* Week banner + season */}
              <div style={{
                display: "flex", alignItems: "center",
                justifyContent: "space-between", flexWrap: "wrap", gap: 10,
              }}>
                <div>
                  <div style={{
                    fontSize: "0.6rem", color: T.muted, fontFamily: T.mono,
                    letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4,
                  }}>
                    Dispatch plan for
                  </div>
                  <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>
                    {isNextWeek ? "Next Week" : `Week of ${fmtDate(data.week_start)}`}
                    <span style={{
                      fontWeight: 400, color: T.muted,
                      fontSize: "0.82rem", marginLeft: 10
                    }}>
                      {fmtDate(data.week_start)} – {fmtDate(data.week_end)}
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span style={{
                    background: `${sc}15`, border: `1px solid ${sc}30`,
                    color: sc, borderRadius: 7, padding: "5px 13px",
                    fontSize: "0.72rem", fontFamily: T.mono,
                  }}>
                    {SEASON_LABEL[data.season] ?? data.season}
                  </span>
                  <span style={{
                    background: `${T.muted}10`, border: `1px solid ${T.muted}25`,
                    color: T.muted, borderRadius: 7, padding: "5px 13px",
                    fontSize: "0.72rem", fontFamily: T.mono,
                  }}>
                    🗺 {(data.total_cvrp_distance_m / 1000).toFixed(1)} km total route
                  </span>
                </div>
              </div>

              {/* KPI row — council-friendly only */}
              <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                <KpiBox
                  icon="🗑" label="Total waste this week"
                  value={fmtKg(data.grand_total_kg)}
                  sub={`${data.grand_total_kg.toLocaleString()} kg across all zones`}
                  color={T.green}
                />
                <KpiBox
                  icon="✅" label="Zones to collect"
                  value={`${activeCount} / ${data.zones.length}`}
                  sub={activeCount < data.zones.length
                    ? `${data.zones.length - activeCount} zone(s) below threshold — skipped`
                    : "All zones scheduled for collection"}
                  color={T.blue}
                />
                <KpiBox
                  icon="⛽" label="Estimated fuel"
                  value={`${totalFuel.toFixed(1)} L`}
                  sub="All 4 zones combined (incl. skipped)"
                  color={T.amber}
                />
                <KpiBox
                  icon="🗺" label="Route distance"
                  value={`${(data.total_cvrp_distance_m / 1000).toFixed(1)} km`}
                  sub="Shortest collection route"
                  color={T.purple}
                />
              </div>

              {/* Zone section header */}
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                fontSize: "0.6rem", color: T.muted, fontFamily: T.mono,
                letterSpacing: "0.1em", textTransform: "uppercase",
              }}>
                <span style={{
                  width: 7, height: 7, borderRadius: "50%",
                  background: T.green, boxShadow: `0 0 6px ${T.green}`,
                  display: "inline-block",
                }} />
                Zone dispatch plans — click any zone to expand
              </div>

              {/* Zone cards */}
              {data.zones.map(z => (
                <ZoneCard key={z.zone} {...z} maxKg={maxKg} />
              ))}

              <div style={{
                display: "flex", alignItems: "center",
                justifyContent: "space-between", flexWrap: "wrap", gap: 8,
                padding: "11px 16px",
                background: T.surface, borderRadius: 9,
                border: `1px solid ${T.border}`,
              }}>
                <span style={{ fontSize: "0.62rem", color: T.muted, fontFamily: T.mono }}>
                  Mon–Thu collection · 4 zones · Predictions auto-update weekly
                </span>
                <span style={{
                  background: `${T.green}12`, border: `1px solid ${T.green}30`,
                  color: T.green, borderRadius: 5, padding: "3px 10px",
                  fontSize: "0.62rem", fontFamily: T.mono,
                }}>
                  ✓ DISPATCH READY
                </span>
              </div>
            </>
          );
        })()}

      </div>
    </div>
  );
}

// ======================================================
// MAIN ADMIN DASHBOARD COMPONENT
// ======================================================

function AdminDashboard() {
  const navigate = useNavigate();

  const [user, setUser] = useState(null);

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [residents, setResidents] = useState([]);
  const [wasteEntries, setWasteEntries] = useState([]);

  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [form, setForm] = useState({
    title: "",
    description: "",
    type: "Form",
  });

  // ======================================================
  // ROUTE PREVIEW STATE
  // ======================================================

  const [routePreviewZone, setRoutePreviewZone] = useState("NW");
  const [routePreviewDate, setRoutePreviewDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [routePreviewData, setRoutePreviewData] = useState([]);
  const [activeTab, setActiveTab] = useState("map");

  // ======================================================
  // AUTH
  // ======================================================

  useEffect(() => {
    const data = JSON.parse(
      localStorage.getItem("userInfo")
    );

    if (!data || data.role !== "admin") {
      navigate("/login");
      return;
    }

    setUser(data);

    fetchDocuments();
    fetchResidents();
    fetchWasteEntries();
  }, [navigate]);

  // ======================================================
  // GET TOKEN FROM LOCAL STORAGE
  // ======================================================

  const getToken = () => {
    const info = JSON.parse(localStorage.getItem("userInfo") || "null");
    return info?.token || "";
  };

  // ======================================================
  // FETCH ROUTE PREVIEW
  // ======================================================

  const fetchRoutePreview = async () => {
    try {
      const token = getToken();
      const res = await fetch(
        `http://localhost:5000/api/routes?zone=${routePreviewZone}&date=${routePreviewDate}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      setRoutePreviewData(data.routes || []);
    } catch (err) {
      console.error("Failed to fetch route preview:", err);
    }
  };

  const handleManualGenerate = async () => {
    try {
      const token = getToken();
      const res = await fetch("http://localhost:5000/api/routes/generate", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ zone: routePreviewZone, date: routePreviewDate })
      });
      if (res.ok) {
        alert(`Route generation started for Zone ${routePreviewZone}`);
      }
    } catch (err) {
      console.error("Failed to trigger manual generation:", err);
    }
  };

  // ======================================================
  // FETCH DOCUMENTS
  // ======================================================

  const fetchDocuments = async () => {
    try {
      setLoading(true);

      const res = await fetch(
        "http://localhost:5000/api/documents"
      );

      const data = await res.json();

      if (res.ok) {
        setDocuments(data);
      }
    } catch (err) {
      console.log(err);
    } finally {
      setLoading(false);
    }
  };

  // ======================================================
  // FETCH RESIDENTS
  // ======================================================

  const fetchResidents = async () => {
    try {
      const res = await fetch(
        "http://localhost:5000/api/auth/users"
      );

      const data = await res.json();

      if (res.ok) {
        const residentUsers = data.filter(
          (user) =>
            user.role === "user" &&
            user.location?.coordinates &&
            user.location.coordinates.length >= 2
        );

        setResidents(residentUsers);
      }
    } catch (err) {
      console.log(err);
    }
  };

  // ======================================================
  // FETCH WASTE
  // ======================================================

  const fetchWasteEntries = async () => {
    try {
      const res = await fetch(
        "http://localhost:5000/api/waste"
      );

      const data = await res.json();

      if (res.ok) {
        setWasteEntries(data);
      }
    } catch (err) {
      console.log(err);
    }
  };

  // ======================================================
  // FILE CHANGE
  // ======================================================

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
  };

  // ======================================================
  // INPUT CHANGE
  // ======================================================

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  };

  // ======================================================
  // RANDOM WEIGHT
  // ======================================================

  const generateWeight = (size) => {
    if (size === "small") {
      return Math.floor(Math.random() * 5) + 1;
    }

    if (size === "medium") {
      return Math.floor(Math.random() * 11) + 5;
    }

    if (size === "large") {
      return Math.floor(Math.random() * 6) + 15;
    }

    return 0;
  };

  // ======================================================
  // GET ZONE
  // ======================================================

  const getZone = (lat, lng) => {
    // NORTH WEST
    if (
      lat >= 6.95 &&
      lat <= 7.05 &&
      lng >= 79.8 &&
      lng <= 79.9
    ) {
      return "northWest";
    }

    // NORTH EAST
    if (
      lat >= 6.95 &&
      lat <= 7.05 &&
      lng >= 79.9 &&
      lng <= 80.02
    ) {
      return "northEast";
    }

    // SOUTH WEST
    if (
      lat >= 6.8 &&
      lat <= 6.95 &&
      lng >= 79.8 &&
      lng <= 79.9
    ) {
      return "southWest";
    }

    // SOUTH EAST
    if (
      lat >= 6.8 &&
      lat <= 6.95 &&
      lng >= 79.9 &&
      lng <= 80.02
    ) {
      return "southEast";
    }

    return null;
  };

  // ======================================================
  // ZONE STATS
  // ======================================================

  const zoneStats = {
    northWest: {
      residents: 0,
      residentsWithWaste: 0,
      totalWaste: 0,
      organic: 0,
      solid: 0,
    },

    northEast: {
      residents: 0,
      residentsWithWaste: 0,
      totalWaste: 0,
      organic: 0,
      solid: 0,
    },

    southWest: {
      residents: 0,
      residentsWithWaste: 0,
      totalWaste: 0,
      organic: 0,
      solid: 0,
    },

    southEast: {
      residents: 0,
      residentsWithWaste: 0,
      totalWaste: 0,
      organic: 0,
      solid: 0,
    },
  };

  // COUNT RESIDENTS
  residents.forEach((resident) => {
    const zone = getZone(
      resident.location.coordinates[1],
      resident.location.coordinates[0]
    );

    if (zone) {
      zoneStats[zone].residents++;
    }
  });

  // COUNT WASTE
  wasteEntries.forEach((entry) => {
    const resident = residents.find(
      (r) => r._id === entry.user?._id
    );

    if (!resident) return;

    const zone = getZone(
      resident.location.coordinates[1],
      resident.location.coordinates[0]
    );

    if (!zone) return;

    const weight = generateWeight(
      entry.wasteSize
    );

    zoneStats[zone].totalWaste += weight;

    if (entry.wasteType === "organic") {
      zoneStats[zone].organic++;
    }

    if (entry.wasteType === "solid") {
      zoneStats[zone].solid++;
    }
  });

  // UNIQUE RESIDENTS WITH WASTE
  Object.keys(zoneStats).forEach((zone) => {
    const users = new Set();

    wasteEntries.forEach((entry) => {
      const resident = residents.find(
        (r) => r._id === entry.user?._id
      );

      if (!resident) return;

      const residentZone = getZone(
        resident.location.coordinates[1],
        resident.location.coordinates[0]
      );

      if (residentZone === zone) {
        users.add(entry.user._id);
      }
    });

    zoneStats[zone].residentsWithWaste =
      users.size;
  });

  // ======================================================
  // UPLOAD TO CLOUDINARY
  // ======================================================

  const uploadToCloudinary = async () => {
    if (!file) return null;

    const formData = new FormData();

    formData.append("file", file);

    setUploading(true);

    try {
      const res = await fetch(
        "http://localhost:5000/api/upload",
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await res.json();

      return {
        fileUrl: data.url,
        publicId: data.public_id,
      };
    } catch (err) {
      console.log(err);
      return null;
    } finally {
      setUploading(false);
    }
  };

  // ======================================================
  // ADD DOCUMENT
  // ======================================================

  const handleAddDocument = async (e) => {
    e.preventDefault();

    const uploadResult =
      await uploadToCloudinary();

    if (!uploadResult) {
      alert("Upload Failed");
      return;
    }

    const payload = {
      title: form.title,
      description: form.description,
      type: form.type,
      fileUrl: uploadResult.fileUrl,
      publicId: uploadResult.publicId,
    };

    try {
      const res = await fetch(
        "http://localhost:5000/api/documents",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      if (res.ok) {
        alert("Document Added");

        setForm({
          title: "",
          description: "",
          type: "Form",
        });

        setFile(null);

        fetchDocuments();
      }
    } catch (err) {
      console.log(err);
    }
  };

  // ======================================================
  // DELETE DOCUMENT
  // ======================================================

  const handleDelete = async (id) => {
    await fetch(
      `http://localhost:5000/api/documents/${id}`,
      {
        method: "DELETE",
      }
    );

    fetchDocuments();
  };

  // ======================================================
  // LOGOUT
  // ======================================================

  const handleLogout = () => {
    localStorage.removeItem("userInfo");

    navigate("/login");
  };

  return (
    <div className="min-h-screen bg-slate-100 p-6">

      {/* HEADER */}
      <div className="bg-white rounded-3xl shadow-md p-6 mb-6 flex justify-between items-center">
        <div>
          <h1 className="text-4xl font-bold text-slate-800">
            Admin Dashboard
          </h1>

          <p className="text-gray-500 mt-2">
            Waste Wise Colombo Management
          </p>
        </div>

        <button
          onClick={handleLogout}
          className="bg-red-500 hover:bg-red-600 text-white px-5 py-3 rounded-2xl"
        >
          Logout
        </button>
      </div>

      {/* ADMIN INFO */}
      <div className="bg-white rounded-3xl shadow-md p-6 mb-6">
        <div className="grid md:grid-cols-3 gap-5">

          <div className="bg-slate-100 p-5 rounded-2xl">
            <p className="text-gray-500 text-sm">
              Admin Name
            </p>

            <h2 className="font-bold text-2xl">
              {user?.name}
            </h2>
          </div>

          <div className="bg-slate-100 p-5 rounded-2xl">
            <p className="text-gray-500 text-sm">
              Email
            </p>

            <h2 className="font-bold text-2xl">
              {user?.email}
            </h2>
          </div>

          <div className="bg-slate-100 p-5 rounded-2xl">
            <p className="text-gray-500 text-sm">
              Role
            </p>

            <h2 className="font-bold text-2xl">
              {user?.role}
            </h2>
          </div>

        </div>
      </div>

      {/* ZONE STATS */}
      <div className="grid lg:grid-cols-2 gap-6 mb-6">

        {/* NORTH WEST */}
        <div className="bg-red-100 border border-red-300 rounded-3xl p-6">
          <h2 className="text-2xl font-bold text-red-700 mb-4">
            North West Zone
          </h2>

          <div className="grid grid-cols-2 gap-4">

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Residents</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northWest.residents}
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Residents With Waste</p>
              <h2 className="text-3xl font-bold">
                {
                  zoneStats.northWest
                    .residentsWithWaste
                }
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northWest.totalWaste} KG
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Organic Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northWest.organic}
              </h2>
            </div>

          </div>
        </div>

        {/* NORTH EAST */}
        <div className="bg-green-100 border border-green-300 rounded-3xl p-6">
          <h2 className="text-2xl font-bold text-green-700 mb-4">
            North East Zone
          </h2>

          <div className="grid grid-cols-2 gap-4">

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Residents</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northEast.residents}
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Residents With Waste</p>
              <h2 className="text-3xl font-bold">
                {
                  zoneStats.northEast
                    .residentsWithWaste
                }
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northEast.totalWaste} KG
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Solid Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.northEast.solid}
              </h2>
            </div>

          </div>
        </div>

        {/* SOUTH WEST */}
        <div className="bg-blue-100 border border-blue-300 rounded-3xl p-6">
          <h2 className="text-2xl font-bold text-blue-700 mb-4">
            South West Zone
          </h2>

          <div className="grid grid-cols-2 gap-4">

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Residents</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southWest.residents}
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Residents With Waste</p>
              <h2 className="text-3xl font-bold">
                {
                  zoneStats.southWest
                    .residentsWithWaste
                }
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southWest.totalWaste} KG
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Organic Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southWest.organic}
              </h2>
            </div>

          </div>
        </div>

        {/* SOUTH EAST */}
        <div className="bg-purple-100 border border-purple-300 rounded-3xl p-6">
          <h2 className="text-2xl font-bold text-purple-700 mb-4">
            South East Zone
          </h2>

          <div className="grid grid-cols-2 gap-4">

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Residents</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southEast.residents}
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Residents With Waste</p>
              <h2 className="text-3xl font-bold">
                {
                  zoneStats.southEast
                    .residentsWithWaste
                }
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Total Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southEast.totalWaste} KG
              </h2>
            </div>

            <div className="bg-white p-4 rounded-2xl">
              <p>Solid Waste</p>
              <h2 className="text-3xl font-bold">
                {zoneStats.southEast.solid}
              </h2>
            </div>

          </div>
        </div>

      </div>

      {/* DOCUMENT SECTION */}
      <div className="grid lg:grid-cols-3 gap-6">

        {/* FORM */}
        <div className="lg:col-span-1 bg-white rounded-3xl shadow-md p-6">

          <h2 className="text-2xl font-bold mb-5">
            Upload Document
          </h2>

          <form
            onSubmit={handleAddDocument}
            className="space-y-4"
          >

            <input
              type="text"
              name="title"
              placeholder="Document Title"
              value={form.title}
              onChange={handleChange}
              className="w-full border p-4 rounded-2xl"
            />

            <textarea
              name="description"
              placeholder="Description"
              value={form.description}
              onChange={handleChange}
              className="w-full border p-4 rounded-2xl"
            />

            <select
              name="type"
              value={form.type}
              onChange={handleChange}
              className="w-full border p-4 rounded-2xl"
            >
              <option>Form</option>
              <option>Policy</option>
              <option>Report</option>
            </select>

            <input
              type="file"
              accept="application/pdf"
              onChange={handleFileChange}
              className="w-full border p-4 rounded-2xl"
            />

            <button
              type="submit"
              disabled={uploading}
              className="w-full bg-blue-600 hover:bg-blue-700 text-white py-4 rounded-2xl font-bold"
            >
              {uploading
                ? "Uploading..."
                : "Add Document"}
            </button>

          </form>
        </div>

        {/* DOCUMENT LIST */}
        <div className="lg:col-span-2 bg-white rounded-3xl shadow-md p-6">

          <h2 className="text-2xl font-bold mb-5">
            Documents
          </h2>

          {loading ? (
            <p>Loading...</p>
          ) : (
            <div className="grid md:grid-cols-2 gap-5">

              {documents.map((doc) => (
                <div
                  key={doc._id}
                  className="bg-slate-50 border rounded-3xl p-5 hover:shadow-lg transition"
                >

                  <div className="flex items-center gap-4 mb-4">

                    <div className="text-5xl">
                      📄
                    </div>

                    <div>
                      <h2 className="font-bold text-xl">
                        {doc.title}
                      </h2>

                      <p className="text-gray-500">
                        {doc.type}
                      </p>
                    </div>

                  </div>

                  <p className="text-gray-600 mb-5">
                    {doc.description}
                  </p>

                  <div className="flex gap-2">

                    <a
                      href={doc.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 bg-green-500 hover:bg-green-600 text-white py-2 rounded-2xl text-center"
                    >
                      View
                    </a>

                    <a
                      href={doc.fileUrl}
                      download={`${doc.title}.pdf`}
                      className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-2 rounded-2xl text-center"
                    >
                      Download
                    </a>

                    <button
                      onClick={() =>
                        handleDelete(doc._id)
                      }
                      className="bg-red-500 hover:bg-red-600 text-white px-4 rounded-2xl"
                    >
                      Delete
                    </button>

                  </div>
                </div>
              ))}

            </div>
          )}
        </div>

      </div>

      {/* ============================================================ */}
      {/* ROUTE PREVIEW & PREDICTOR TAB SECTION                        */}
      {/* ============================================================ */}
      <div className="bg-white rounded-3xl shadow-md p-6 mt-6">

        {/* TAB HEADER */}
        <div className="flex gap-4 mb-6 border-b pb-4">
          <button
            onClick={() => setActiveTab("map")}
            className={`px-5 py-2 rounded-2xl font-bold text-sm ${
              activeTab === "map"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            Resident Map
          </button>
          <button
            onClick={() => setActiveTab("routes")}
            className={`px-5 py-2 rounded-2xl font-bold text-sm ${
              activeTab === "routes"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            Route Preview
          </button>
          <button
            onClick={() => setActiveTab("predictor")}
            className={`px-5 py-2 rounded-2xl font-bold text-sm ${
              activeTab === "predictor"
                ? "bg-blue-600 text-white"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            WastePredictor v2
          </button>
        </div>

        {/* TAB: RESIDENT MAP */}
        {activeTab === "map" && (
          <div>
            <h2 className="text-2xl font-bold mb-5">Colombo Resident Map</h2>
            <MapContainer
              center={[6.9271, 79.8612]}
              zoom={11}
              style={{ height: "550px", width: "100%", borderRadius: "20px" }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap contributors"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />
              {/* NORTH WEST */}
              <Rectangle
                bounds={[[6.95, 79.8], [7.05, 79.9]]}
                pathOptions={{ color: "red", fillOpacity: 0.2 }}
              />
              {/* NORTH EAST */}
              <Rectangle
                bounds={[[6.95, 79.9], [7.05, 80.02]]}
                pathOptions={{ color: "green", fillOpacity: 0.2 }}
              />
              {/* SOUTH WEST */}
              <Rectangle
                bounds={[[6.8, 79.8], [6.95, 79.9]]}
                pathOptions={{ color: "blue", fillOpacity: 0.2 }}
              />
              {/* SOUTH EAST */}
              <Rectangle
                bounds={[[6.8, 79.9], [6.95, 80.02]]}
                pathOptions={{ color: "purple", fillOpacity: 0.2 }}
              />
              {/* RESIDENTS */}
              {residents.map((resident) => {
                if (!resident.location?.coordinates || resident.location.coordinates.length < 2) return null;
                return (
                  <Marker
                    key={resident._id}
                    position={[
                      resident.location.coordinates[1],
                      resident.location.coordinates[0],
                    ]}
                  >
                    <Popup>
                      <div>
                        <h2 className="font-bold text-lg">{resident.name}</h2>
                        <p>{resident.email}</p>
                        <p>📍 {resident.address}</p>
                      </div>
                    </Popup>
                  </Marker>
                );
              })}
            </MapContainer>
          </div>
        )}

        {/* TAB: ROUTE PREVIEW */}
        {activeTab === "routes" && (
          <div>
            <h2 className="text-2xl font-bold mb-5">Route Preview</h2>

            {/* CONTROLS */}
            <div className="flex flex-wrap gap-4 mb-6 items-end">
              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Zone
                </label>
                <select
                  value={routePreviewZone}
                  onChange={(e) => setRoutePreviewZone(e.target.value)}
                  className="border p-3 rounded-2xl"
                >
                  <option value="NW">NW — North West</option>
                  <option value="NE">NE — North East</option>
                  <option value="SW">SW — South West</option>
                  <option value="SE">SE — South East</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                  Date
                </label>
                <input
                  type="date"
                  value={routePreviewDate}
                  onChange={(e) => setRoutePreviewDate(e.target.value)}
                  className="border p-3 rounded-2xl"
                />
              </div>

              <button
                onClick={fetchRoutePreview}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-2xl font-bold"
              >
                Load Route
              </button>

              <button
                onClick={handleManualGenerate}
                className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-2xl font-bold"
              >
                Generate Route
              </button>
            </div>

            {/* ROUTE SUMMARY CARDS */}
            {routePreviewData.length === 0 ? (
              <p className="text-gray-400 mb-4">No routes found. Click "Load Route" to fetch.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4 mb-6">
                {routePreviewData.map((r) => (
                  <div key={r._id} className="bg-slate-50 border rounded-2xl p-4">
                    <h3 className="font-bold text-lg">Zone {r.zone}</h3>
                    <p className="text-sm text-gray-600">
                      Distance: <strong>{r.totalDistanceKm} km</strong>
                    </p>
                    <p className="text-sm text-gray-600">
                      Stops: <strong>{r.stops?.length || 0}</strong>
                    </p>
                    <p className="text-sm text-gray-600">
                      Driver: <strong>{r.assignedDriverId?.name || "—"}</strong>
                    </p>
                    <p className="text-sm">
                      Status:{" "}
                      <span
                        className={`font-bold ${
                          r.status === "completed"
                            ? "text-green-600"
                            : r.status === "in_progress"
                            ? "text-orange-500"
                            : "text-slate-500"
                        }`}
                      >
                        {r.status}
                      </span>
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* ROUTE MAP */}
            {routePreviewData.length > 0 && (
              <MapContainer
                center={[6.9271, 79.8612]}
                zoom={12}
                style={{ height: "500px", width: "100%", borderRadius: "20px" }}
              >
                <TileLayer
                  attribution="&copy; OpenStreetMap contributors"
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                />
                {routePreviewData.map((r) => {
                  const polylinePositions = r.optimizedPolyline.map(
                    ([lng, lat]) => [lat, lng]
                  );

                  if (polylinePositions.length === 0) return null;

                  // Find indices corresponding to first and last stop
                  const firstStop = r.stops[0];
                  const lastStop = r.stops[r.stops.length - 1];

                  const index1 = firstStop
                    ? findClosestIndex(polylinePositions, [firstStop.coordinates[1], firstStop.coordinates[0]])
                    : 0;

                  const indexN = lastStop
                    ? findClosestIndex(polylinePositions, [lastStop.coordinates[1], lastStop.coordinates[0]])
                    : polylinePositions.length - 1;

                  // Split route into Outgoing, Collection, and Return paths
                  const outgoingPath = polylinePositions.slice(0, index1 + 1);
                  const collectionPath = polylinePositions.slice(index1, indexN + 1);
                  const returnPath = polylinePositions.slice(indexN);

                  // Calculate arrow coordinates and bearings
                  const arrowMarkers = [];
                  const interval = 30;
                  for (let i = 10; i < polylinePositions.length - 10; i += interval) {
                    const c1 = polylinePositions[i];
                    const c2 = polylinePositions[i + 5] || polylinePositions[i + 1];
                    const angle = getAngle(c1, c2);
                    arrowMarkers.push({
                      id: `arrow-${r._id}-${i}`,
                      position: c1,
                      angle: angle
                    });
                  }

                  return (
                    <div key={`route-layers-${r._id}`}>
                      {/* Outgoing Path (Blue) */}
                      {outgoingPath.length > 0 && (
                        <Polyline
                          positions={outgoingPath}
                          color="#2563EB"
                          weight={5}
                          dashArray="5, 10"
                        />
                      )}

                      {/* Collection Path (Emerald) */}
                      {collectionPath.length > 0 && (
                        <Polyline
                          positions={collectionPath}
                          color="#10B981"
                          weight={5}
                        />
                      )}

                      {/* Return Path (Rose Red) */}
                      {returnPath.length > 0 && (
                        <Polyline
                          positions={returnPath}
                          color="#F43F5E"
                          weight={5}
                          dashArray="5, 10"
                        />
                      )}

                      {/* Directional arrows */}
                      {arrowMarkers.map((arrow) => (
                        <Marker
                          key={arrow.id}
                          position={arrow.position}
                          icon={L.divIcon({
                            className: "bg-transparent border-none",
                            html: `<div style="transform: rotate(${arrow.angle}deg); color: #1E293B; font-size: 16px; font-weight: bold; width: 16px; height: 16px; display: flex; align-items: center; justify-content: center; user-select: none; pointer-events: none;">➔</div>`,
                            iconSize: [16, 16],
                            iconAnchor: [8, 8]
                          })}
                        />
                      ))}

                      {/* CMC Depot Marker */}
                      <Marker
                        position={CMC_MAP_LATLNG}
                        icon={L.divIcon({
                          className: "bg-transparent border-none",
                          html: `<div style="background-color: #312E81; border: 2px solid white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);"><span style="color: white; font-size: 10px; font-weight: 900;">🏛️</span></div>`,
                          iconSize: [24, 24],
                          iconAnchor: [12, 12]
                        })}
                      >
                        <Popup>
                          <strong>Colombo Municipal Council (CMC)</strong>
                          <br />
                          Route Start & End Depot
                        </Popup>
                      </Marker>

                      {/* Collection Stops */}
                      {r.stops?.map((stop) => (
                        <Marker
                          key={`stop-${r._id}-${stop.order}`}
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
                    </div>
                  );
                })}
              </MapContainer>
            )}
          </div>
        )}

        {/* TAB: WASTEPREDICTOR V2 */}
        {activeTab === "predictor" && (
          <div>
            <WastePredictor apiBase="http://localhost:5000" />
          </div>
        )}
      </div>

    </div>
  );
}

export default AdminDashboard;