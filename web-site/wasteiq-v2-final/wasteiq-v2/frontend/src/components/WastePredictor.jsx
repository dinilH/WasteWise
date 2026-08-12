import { useState, useEffect, useCallback } from "react";

/**
 * WastePredictor v2 — Council-facing dispatch planner
 */

const T = {
  bg:"#090d12", surface:"#111720", card:"#172030", border:"#1f2e40",
  green:"#22d98a", blue:"#38bdf8", amber:"#f59e0b", purple:"#a78bfa",
  red:"#f87171", text:"#d4e4f7", muted:"#4d6a84",
  mono:"'DM Mono','Courier New',monospace",
  font:"'Outfit','Segoe UI',system-ui,sans-serif",
};

const ZONE_ACCENT    = { Zone_A:T.green, Zone_B:T.blue, Zone_C:T.amber, Zone_D:T.purple };
const VEHICLE_ACCENT = { Truck_15T:T.blue, Truck_8T:T.green, Truck_3T:T.amber, Truck_2T:T.purple };
const VEHICLE_ICON   = { Truck_15T:"🚛", Truck_8T:"🚚", Truck_3T:"🚐", Truck_2T:"🚌" };
const SEASON_LABEL   = { Christmas:"🎄 Christmas", Avurudu:"🌸 Avurudu", Monsoon:"🌧 Monsoon", Normal:"☀️ Normal" };
const SEASON_COLOR   = { Christmas:T.blue, Avurudu:T.amber, Monsoon:T.purple, Normal:T.muted };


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
    .toLocaleDateString("en-GB", { day:"numeric", month:"short", year:"numeric" });
}
function fmtKg(n) { return n >= 1000 ? `${(n/1000).toFixed(1)}T` : `${n} kg`; }

//  KPI card 
function KpiBox({ value, label, sub, color, icon }) {
  return (
    <div style={{
      flex:"1 1 140px", background:T.card,
      border:`1px solid ${T.border}`, borderTop:`2px solid ${color}`,
      borderRadius:12, padding:"16px 18px",
    }}>
      <div style={{ fontSize:"0.65rem", color:T.muted, fontFamily:T.mono,
        letterSpacing:"0.08em", textTransform:"uppercase", marginBottom:7 }}>
        {icon} {label}
      </div>
      <div style={{ fontSize:"1.7rem", fontWeight:800, color, lineHeight:1 }}>{value}</div>
      {sub && <div style={{ fontSize:"0.63rem", color:T.muted, marginTop:5 }}>{sub}</div>}
    </div>
  );
}

//  Vehicle pill 
function VPill({ name, count, utilization_pct }) {
  const color = VEHICLE_ACCENT[name] ?? T.muted;
  const icon  = VEHICLE_ICON[name]   ?? "🚗";
  return (
    <div style={{
      display:"flex", alignItems:"center", gap:8,
      background:`${color}12`, border:`1px solid ${color}35`,
      borderRadius:8, padding:"8px 12px",
    }}>
      <span style={{ fontSize:"1.1rem" }}>{icon}</span>
      <div>
        <div style={{ fontWeight:700, fontSize:"0.8rem", color }}>
          {count > 1 ? `${count}× ` : ""}{name.replace("_"," ")}
        </div>
        <div style={{ fontSize:"0.62rem", color:T.muted, fontFamily:T.mono }}>
          {utilization_pct}% load
        </div>
      </div>
    </div>
  );
}

//  CP-SAT fleet badge 
function CpsatBadge({ fleet }) {
  const rows = [
    { key:"large",  label:"15T", color:T.blue   },
    { key:"medium", label:"8T",  color:T.green  },
    { key:"small",  label:"2T",  color:T.purple },
  ].filter(r => fleet[r.key] > 0);

  if (rows.length === 0)
    return <span style={{ color:T.muted, fontSize:"0.65rem" }}>No trucks needed</span>;

  return (
    <div style={{ display:"flex", flexWrap:"wrap", alignItems:"center", gap:8 }}>
      {rows.map((r,i) => (
        <span key={i} style={{
          background:`${r.color}12`, border:`1px solid ${r.color}35`,
          color:r.color, borderRadius:6, padding:"4px 10px",
          fontSize:"0.7rem", fontFamily:T.mono, fontWeight:700,
        }}>
          {fleet[r.key]}× {r.label}
        </span>
      ))}
      <span style={{
        background:`${T.amber}10`, border:`1px solid ${T.amber}30`,
        color:T.amber, borderRadius:6, padding:"4px 10px",
        fontSize:"0.7rem", fontFamily:T.mono,
      }}>
        ⛽ {fleet.estimated_fuel_L} L
      </span>
    </div>
  );
}

//  CVRP route display 
function CvrpRoute({ route, distance_m }) {
  const unique = [...new Set(route)];
  if (unique.length === 0)
    return <span style={{ color:T.muted, fontSize:"0.65rem", fontFamily:T.mono }}>
      — not scheduled this week
    </span>;

  return (
    <div style={{ display:"flex", alignItems:"center", flexWrap:"wrap", gap:5 }}>
      <span style={{ fontSize:"0.65rem", color:T.muted, fontFamily:T.mono }}>depot</span>
      {unique.map((z, i) => {
        const color = ZONE_ACCENT[z] ?? T.muted;
        return (
          <div key={i} style={{ display:"flex", alignItems:"center", gap:5 }}>
            <span style={{ color:T.muted, fontSize:"0.65rem" }}>→</span>
            <span style={{
              background:`${color}15`, border:`1px solid ${color}30`,
              color, borderRadius:5, padding:"3px 9px",
              fontSize:"0.65rem", fontFamily:T.mono, fontWeight:700,
            }}>{z}</span>
          </div>
        );
      })}
      <span style={{ color:T.muted, fontSize:"0.65rem" }}>→ depot</span>
      <span style={{ color:T.muted, fontSize:"0.63rem", fontFamily:T.mono, marginLeft:4 }}>
        ({(distance_m / 1000).toFixed(1)} km)
      </span>
    </div>
  );
}

//  Section label 
function SectionLabel({ children }) {
  return (
    <div style={{
      fontSize:"0.6rem", color:T.muted, fontFamily:T.mono,
      letterSpacing:"0.12em", textTransform:"uppercase", marginBottom:8,
    }}>
      {children}
    </div>
  );
}

//  Zone card 
function ZoneCard({ zone, predicted_kg, vehicles, fill_pct,
                    collection_threshold_pct, active_stop,
                    cpsat_fleet, cvrp_route, cvrp_distance_m, season, maxKg }) {
  const [open, setOpen] = useState(false);
  const color   = ZONE_ACCENT[zone] ?? T.text;
  const barPct  = Math.max((predicted_kg / maxKg) * 100, 4).toFixed(1);
  const fillPct = (fill_pct * 100).toFixed(1);
  const thrPct  = (collection_threshold_pct * 100).toFixed(1);
  const sc      = SEASON_COLOR[season] ?? T.muted;

  return (
    <div style={{
      background:T.card, border:`1px solid ${T.border}`,
      borderLeft:`3px solid ${active_stop ? color : T.border}`,
      borderRadius:12, overflow:"hidden",
      opacity: active_stop ? 1 : 0.6,
      transition:"opacity 0.2s",
    }}>

      {/*  Header  */}
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          width:"100%", background:"none", border:"none",
          cursor:"pointer", padding:"16px 20px",
          display:"flex", alignItems:"center",
          justifyContent:"space-between", flexWrap:"wrap", gap:10,
        }}
      >
        <div style={{ display:"flex", alignItems:"center", gap:10, flexWrap:"wrap" }}>
          <span style={{
            width:9, height:9, borderRadius:"50%", flexShrink:0,
            background: active_stop ? color : T.muted,
            boxShadow: active_stop ? `0 0 8px ${color}` : "none",
            display:"inline-block",
          }}/>
          <span style={{ fontWeight:700, fontSize:"1rem", color:T.text }}>{zone}</span>

          {/* Active / Skip badge */}
          {active_stop
            ? <span style={{
                background:`${T.green}15`, border:`1px solid ${T.green}30`,
                color:T.green, borderRadius:5, padding:"2px 9px",
                fontSize:"0.62rem", fontFamily:T.mono, fontWeight:700,
              }}>COLLECT</span>
            : <span style={{
                background:`${T.muted}12`, border:`1px solid ${T.muted}25`,
                color:T.muted, borderRadius:5, padding:"2px 9px",
                fontSize:"0.62rem", fontFamily:T.mono,
              }}>SKIP</span>
          }

          {/* Season badge */}
          <span style={{
            background:`${sc}12`, border:`1px solid ${sc}25`,
            color:sc, borderRadius:5, padding:"2px 9px",
            fontSize:"0.62rem", fontFamily:T.mono,
          }}>
            {SEASON_LABEL[season] ?? season}
          </span>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:14 }}>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:"1.4rem", fontWeight:800,
                          color: active_stop ? color : T.muted }}>
              {fmtKg(predicted_kg)}
            </div>
            <div style={{ fontSize:"0.62rem", color:T.muted, fontFamily:T.mono }}>
              {fillPct}% full · {thrPct}% threshold
            </div>
          </div>
          <span style={{ color:T.muted, fontSize:"0.85rem" }}>
            {open ? "▲" : "▼"}
          </span>
        </div>
      </button>

      {/* Waste volume bar */}
      <div style={{
        margin:"0 20px 14px",
        background:"rgba(255,255,255,0.04)",
        borderRadius:6, height:8, overflow:"hidden",
      }}>
        <div style={{
          width:`${barPct}%`, height:"100%",
          background:`linear-gradient(90deg,${active_stop ? color : T.muted},${active_stop ? color+"88" : T.muted+"33"})`,
          borderRadius:6, transition:"width 1s cubic-bezier(.4,0,.2,1)",
        }}/>
      </div>

      {open && (
        <div style={{
          borderTop:`1px solid ${T.border}`,
          padding:"18px 20px",
          display:"flex", flexDirection:"column", gap:18,
        }}>

          {/* S2 — Fill vs threshold */}
          <div>
            <SectionLabel>Fill Level vs Collection Threshold</SectionLabel>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:6 }}>
              <div style={{
                flex:1, height:10,
                background:"rgba(255,255,255,0.05)",
                borderRadius:5, overflow:"hidden", position:"relative",
              }}>
                <div style={{
                  width:`${Math.min(fill_pct*100, 100)}%`, height:"100%",
                  background: active_stop ? T.green : T.muted,
                  borderRadius:5, transition:"width 0.8s ease",
                }}/>
                <div style={{
                  position:"absolute", top:0, bottom:0,
                  left:`${collection_threshold_pct*100}%`,
                  width:2, background:T.amber, borderRadius:1,
                }}/>
              </div>
              <span style={{ fontSize:"0.65rem", color:T.muted, fontFamily:T.mono,
                flexShrink:0, minWidth:200, textAlign:"right" }}>
                {fillPct}% filled / {thrPct}% threshold
              </span>
            </div>
            <div style={{ fontSize:"0.63rem", color: active_stop ? T.green : T.muted }}>
              {active_stop
                ? `✓ Above threshold — scheduled for collection`
                : `✗ Below threshold — skip this week, save fuel`}
            </div>
          </div>

          <div>
            <SectionLabel>Recommended Trucks (Fuel Optimised)</SectionLabel>
            <CpsatBadge fleet={cpsat_fleet} />
            <div style={{ fontSize:"0.62rem", color:T.muted, marginTop:6 }}>
              Route distance for this zone: {ZONE_KM_LABELS[zone]} km from depot
            </div>
          </div>

          <div>
            <SectionLabel>Collection Route This Week</SectionLabel>
            <CvrpRoute route={cvrp_route} distance_m={cvrp_distance_m} />
          </div>

       
          <div>
            <SectionLabel>Vehicle Capacity Required</SectionLabel>
            <div style={{ display:"flex", flexWrap:"wrap", gap:8 }}>
              {vehicles.map((v, i) => <VPill key={i} {...v} />)}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}

// Zone distance labels for display
const ZONE_KM_LABELS = { Zone_A:18.5, Zone_B:22, Zone_C:15, Zone_D:25 };

export default function WastePredictor({ apiBase = "http://localhost:5000" }) {
  const [pickedDate, setPickedDate] = useState(nextMondayISO());
  const [data,       setData]       = useState(null);
  const [loading,    setLoading]    = useState(true);
  const [error,      setError]      = useState(null);

  const fetchData = useCallback(async (dateISO) => {
    setLoading(true); setError(null);
    try {
      const monday = getMondayISO(dateISO);
      const res    = await fetch(`${apiBase}/api/predict?week=${monday}`);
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

  const maxKg        = data ? Math.max(...data.zones.map(z => z.predicted_kg)) : 1;
  const isNextWeek   = data?.week_start === nextMondayISO();
  const activeCount  = data?.zones.filter(z => z.active_stop).length ?? 0;
  const totalFuel    = data?.zones.reduce((s,z) => s + z.cpsat_fleet.estimated_fuel_L, 0) ?? 0;
  const sc           = data ? (SEASON_COLOR[data.season] ?? T.muted) : T.muted;

  return (
    <div style={{
      background:T.bg, color:T.text, fontFamily:T.font,
      borderRadius:18, border:`1px solid ${T.border}`,
      overflow:"hidden", maxWidth:940, margin:"0 auto",
    }}>

      <div style={{
        background:T.surface, borderBottom:`1px solid ${T.border}`,
        padding:"16px 24px",
        display:"flex", alignItems:"center",
        justifyContent:"space-between", flexWrap:"wrap", gap:12,
      }}>
        {/* Brand */}
        <div style={{ display:"flex", alignItems:"center", gap:11 }}>
          <div style={{
            width:38, height:38, borderRadius:10,
            background:`linear-gradient(135deg,${T.green},#00a86b)`,
            display:"grid", placeItems:"center", fontSize:19,
            boxShadow:`0 0 16px ${T.green}40`, flexShrink:0,
          }}>♻</div>
          <div>
            <div style={{ fontWeight:800, fontSize:"1.1rem", letterSpacing:"-0.3px" }}>
              Waste<span style={{ color:T.green }}>IQ</span>
              <span style={{
                background:`${T.blue}15`, border:`1px solid ${T.blue}30`,
                color:T.blue, borderRadius:4, padding:"1px 7px", marginLeft:8,
                fontSize:"0.6rem", fontFamily:T.mono,
              }}>v2</span>
            </div>
            <div style={{ fontSize:"0.63rem", color:T.muted, fontFamily:T.mono }}>
              Weekly Waste Prediction & Dispatch Planner
            </div>
          </div>
        </div>

        {/* Week picker */}
        <div style={{ display:"flex", alignItems:"center", gap:8, flexWrap:"wrap" }}>
          <div style={{
            display:"flex", alignItems:"center",
            background:T.card, border:`1px solid ${T.border}`,
            borderRadius:9, overflow:"hidden",
          }}>
            <span style={{
              padding:"0 12px", fontSize:"0.62rem", color:T.muted,
              fontFamily:T.mono, letterSpacing:"0.06em", userSelect:"none",
            }}>WEEK OF</span>
            <input
              type="date"
              value={pickedDate}
              onChange={e => setPickedDate(e.target.value)}
              style={{
                background:"transparent", border:"none", color:T.text,
                fontFamily:T.mono, fontSize:"0.8rem",
                padding:"8px 12px", outline:"none", cursor:"pointer",
              }}
            />
          </div>
          <button
            onClick={() => fetchData(pickedDate)}
            disabled={loading}
            style={{
              background: loading ? T.border : T.green,
              color: loading ? T.muted : "#090d12",
              border:"none", borderRadius:8,
              padding:"9px 20px", fontWeight:700,
              fontSize:"0.85rem", fontFamily:T.font,
              cursor: loading ? "not-allowed" : "pointer",
              transition:"background 0.2s",
            }}
          >
            {loading ? "Loading…" : "Predict →"}
          </button>
        </div>
      </div>

      <div style={{ padding:"22px 24px", display:"flex", flexDirection:"column", gap:22 }}>

        {loading && (
          <div style={{
            textAlign:"center", padding:"56px 0",
            color:T.muted, fontFamily:T.mono,
            fontSize:"0.72rem", letterSpacing:"0.1em",
          }}>
            <style>{`@keyframes wiq-spin{to{transform:rotate(360deg)}}`}</style>
            <div style={{
              width:34, height:34, borderRadius:"50%",
              border:`3px solid ${T.border}`, borderTopColor:T.green,
              margin:"0 auto 16px",
              animation:"wiq-spin 0.75s linear infinite",
            }}/>
            CALCULATING DISPATCH PLAN…
          </div>
        )}

        {error && !loading && (
          <div style={{
            background:`${T.red}12`, border:`1px solid ${T.red}35`,
            borderRadius:12, padding:"18px 22px",
            display:"flex", gap:14, alignItems:"flex-start",
          }}>
            <span style={{ fontSize:"1.3rem", flexShrink:0 }}>⚠️</span>
            <div>
              <div style={{ fontWeight:700, color:T.red, marginBottom:5, fontSize:"0.95rem" }}>
                Cannot reach the API server
              </div>
              <div style={{ fontSize:"0.75rem", color:T.muted, lineHeight:1.6 }}>
                {error}<br/>
                Make sure <code style={{ color:T.amber }}>{apiBase}</code> is running.<br/>
                Run: <code style={{ color:T.green }}>uvicorn app:app --reload --port 5000</code>
              </div>
            </div>
          </div>
        )}

        {/*  RESULTS  */}
        {data && !loading && (() => {
          return (
            <>
              {/* Week banner + season */}
              <div style={{
                display:"flex", alignItems:"center",
                justifyContent:"space-between", flexWrap:"wrap", gap:10,
              }}>
                <div>
                  <div style={{
                    fontSize:"0.6rem", color:T.muted, fontFamily:T.mono,
                    letterSpacing:"0.1em", textTransform:"uppercase", marginBottom:4,
                  }}>
                    Dispatch plan for
                  </div>
                  <div style={{ fontWeight:700, fontSize:"1.05rem" }}>
                    {isNextWeek ? "Next Week" : `Week of ${fmtDate(data.week_start)}`}
                    <span style={{ fontWeight:400, color:T.muted,
                      fontSize:"0.82rem", marginLeft:10 }}>
                      {fmtDate(data.week_start)} – {fmtDate(data.week_end)}
                    </span>
                  </div>
                </div>
                <div style={{ display:"flex", gap:8, flexWrap:"wrap" }}>
                  <span style={{
                    background:`${sc}15`, border:`1px solid ${sc}30`,
                    color:sc, borderRadius:7, padding:"5px 13px",
                    fontSize:"0.72rem", fontFamily:T.mono,
                  }}>
                    {SEASON_LABEL[data.season] ?? data.season}
                  </span>
                  <span style={{
                    background:`${T.muted}10`, border:`1px solid ${T.muted}25`,
                    color:T.muted, borderRadius:7, padding:"5px 13px",
                    fontSize:"0.72rem", fontFamily:T.mono,
                  }}>
                    🗺 {(data.total_cvrp_distance_m/1000).toFixed(1)} km total route
                  </span>
                </div>
              </div>

              {/* KPI row — council-friendly only */}
              <div style={{ display:"flex", gap:12, flexWrap:"wrap" }}>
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
                  value={`${(data.total_cvrp_distance_m/1000).toFixed(1)} km`}
                  sub="Shortest collection route"
                  color={T.purple}
                />
              </div>

              {/* Zone section header */}
              <div style={{
                display:"flex", alignItems:"center", gap:8,
                fontSize:"0.6rem", color:T.muted, fontFamily:T.mono,
                letterSpacing:"0.1em", textTransform:"uppercase",
              }}>
                <span style={{
                  width:7, height:7, borderRadius:"50%",
                  background:T.green, boxShadow:`0 0 6px ${T.green}`,
                  display:"inline-block",
                }}/>
                Zone dispatch plans — click any zone to expand
              </div>

              {/* Zone cards */}
              {data.zones.map(z => (
                <ZoneCard key={z.zone} {...z} maxKg={maxKg} />
              ))}

              <div style={{
                display:"flex", alignItems:"center",
                justifyContent:"space-between", flexWrap:"wrap", gap:8,
                padding:"11px 16px",
                background:T.surface, borderRadius:9,
                border:`1px solid ${T.border}`,
              }}>
                <span style={{ fontSize:"0.62rem", color:T.muted, fontFamily:T.mono }}>
                  Mon–Thu collection · 4 zones · Predictions auto-update weekly
                </span>
                <span style={{
                  background:`${T.green}12`, border:`1px solid ${T.green}30`,
                  color:T.green, borderRadius:5, padding:"3px 10px",
                  fontSize:"0.62rem", fontFamily:T.mono,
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
