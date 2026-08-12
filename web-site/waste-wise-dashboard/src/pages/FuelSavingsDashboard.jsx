import { useState, useEffect, useCallback } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  LineChart, Line, ResponsiveContainer, Cell,
} from "recharts";

const API = "http://localhost:5000";

// ─── Small helpers ────────────────────────────────────────────────────────────
const fmt  = (n, dp = 2) => (n == null ? "—" : Number(n).toFixed(dp));
const fmtK = (n)         => (n == null ? "—" : n >= 1000
  ? `${(n / 1000).toFixed(1)}k` : Number(n).toFixed(1));

const ZONE_OPTIONS = ["All", "NW", "NE", "SW", "SE"];

// ─── KPI Card ─────────────────────────────────────────────────────────────────
function KpiCard({ icon, title, value, unit, pct, pctLabel, color, sub }) {
  return (
    <div className={`bg-white rounded-3xl p-6 shadow-sm border-l-4 ${color} flex flex-col gap-2`}>
      <div className="flex items-center gap-3 mb-1">
        <span className="text-2xl">{icon}</span>
        <span className="text-xs font-black text-slate-400 uppercase tracking-widest">{title}</span>
      </div>
      <div className="flex items-end gap-2">
        <span className="text-4xl font-black text-slate-900">{value}</span>
        <span className="text-lg font-bold text-slate-400 mb-1">{unit}</span>
      </div>
      {pct != null && (
        <div className="flex items-center gap-2">
          <span className="text-xs font-black text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
            ▼ {fmt(pct, 1)}% {pctLabel ?? "saved"}
          </span>
        </div>
      )}
      {sub && <p className="text-[11px] text-slate-400 font-medium">{sub}</p>}
    </div>
  );
}

// ─── Comparison Panel ─────────────────────────────────────────────────────────
function ComparisonPanel({ summary, config }) {
  if (!summary || summary.routesWithBaseline === 0) return null;

  const eff   = config?.fuelEfficiencyKmPerLiter ?? 8;
  const price = config?.fuelPricePerLiter        ?? 330;
  const b     = summary.totalBaselineKm;
  const o     = summary.totalOptimizedKm;

  const origFuel  = b / eff;
  const optFuel   = o / eff;
  const origCost  = origFuel  * price;
  const optCost   = optFuel   * price;

  return (
    <div className="bg-white rounded-3xl shadow-sm p-8 mb-6">
      <h3 className="text-lg font-black text-slate-800 mb-1">Route Comparison</h3>
      <p className="text-xs text-slate-400 font-medium mb-6">
        Estimated savings based on route distance and configured vehicle fuel efficiency.
      </p>
      <div className="grid md:grid-cols-3 gap-4 items-center">

        {/* Before */}
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-center">
          <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-3">
            Before Optimization
          </p>
          <p className="text-xs text-slate-500 font-medium mb-1">Estimated Baseline Route</p>
          <p className="text-3xl font-black text-rose-700">{fmt(b)} <span className="text-base font-bold text-slate-400">km</span></p>
          <div className="mt-4 space-y-1 text-sm text-slate-600">
            <div className="flex justify-between"><span>Est. Fuel</span><strong>{fmt(origFuel)} L</strong></div>
            <div className="flex justify-between"><span>Est. Cost</span><strong>LKR {fmtK(origCost)}</strong></div>
          </div>
        </div>

        {/* Arrow flow */}
        <div className="flex flex-col items-center gap-2 py-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-2 text-center">
            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Distance Saved</p>
            <p className="text-xl font-black text-emerald-700">{fmt(summary.totalDistanceSaved)} km</p>
          </div>
          <div className="text-emerald-500 text-2xl">↓</div>
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-2 text-center">
            <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest">Fuel Saved</p>
            <p className="text-xl font-black text-emerald-700">{fmt(summary.totalFuelSaved)} L</p>
          </div>
          <div className="text-emerald-500 text-2xl">↓</div>
          <div className="bg-emerald-900 rounded-2xl px-4 py-3 text-center shadow-lg">
            <p className="text-[10px] font-black text-emerald-300 uppercase tracking-widest">Money Saved</p>
            <p className="text-2xl font-black text-white">LKR {fmtK(summary.totalMoneySaved)}</p>
          </div>
        </div>

        {/* After */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-6 text-center">
          <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-3">
            After Optimization
          </p>
          <p className="text-xs text-slate-500 font-medium mb-1">OSRM Optimized Route</p>
          <p className="text-3xl font-black text-emerald-700">{fmt(o)} <span className="text-base font-bold text-slate-400">km</span></p>
          <div className="mt-4 space-y-1 text-sm text-slate-600">
            <div className="flex justify-between"><span>Est. Fuel</span><strong>{fmt(optFuel)} L</strong></div>
            <div className="flex justify-between"><span>Est. Cost</span><strong>LKR {fmtK(optCost)}</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Bar Charts ───────────────────────────────────────────────────────────────
function CostFuelCharts({ summary, config }) {
  if (!summary || summary.routesWithBaseline === 0) return null;

  const eff   = config?.fuelEfficiencyKmPerLiter ?? 8;
  const price = config?.fuelPricePerLiter        ?? 330;
  const b     = summary.totalBaselineKm;
  const o     = summary.totalOptimizedKm;

  const origFuel = b / eff;
  const optFuel  = o / eff;

  const costData = [
    { name: "Original Cost",   value: parseFloat((origFuel * price).toFixed(0)),   fill: "#f43f5e" },
    { name: "Optimized Cost",  value: parseFloat((optFuel  * price).toFixed(0)),   fill: "#10b981" },
    { name: "Money Saved",     value: parseFloat(((origFuel - optFuel) * price).toFixed(0)), fill: "#1e293b" },
  ];

  const fuelData = [
    { name: "Original Fuel",  value: parseFloat(origFuel.toFixed(2)), fill: "#f43f5e" },
    { name: "Optimized Fuel", value: parseFloat(optFuel.toFixed(2)),  fill: "#10b981" },
    { name: "Fuel Saved",     value: parseFloat((origFuel - optFuel).toFixed(2)), fill: "#1e293b" },
  ];

  const CTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-slate-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl">
        <p className="font-black">{payload[0].payload.name}</p>
        <p>LKR {payload[0].value.toLocaleString()}</p>
      </div>
    );
  };

  const FTooltip = ({ active, payload }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-slate-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl">
        <p className="font-black">{payload[0].payload.name}</p>
        <p>{payload[0].value} L</p>
      </div>
    );
  };

  return (
    <div className="grid md:grid-cols-2 gap-6 mb-6">
      <div className="bg-white rounded-3xl shadow-sm p-6">
        <h3 className="text-sm font-black text-slate-700 mb-1">Cost Comparison (LKR)</h3>
        <p className="text-[11px] text-slate-400 mb-4">Estimated fuel expenditure before vs after optimization</p>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={costData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700 }} />
            <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
            <Tooltip content={<CTooltip />} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}
              label={{ position: "top", fontSize: 10, formatter: v => `${(v/1000).toFixed(1)}k` }}
            >
              {costData.map((d, i) => <Cell key={i} fill={d.fill} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="bg-white rounded-3xl shadow-sm p-6">
        <h3 className="text-sm font-black text-slate-700 mb-1">Fuel Consumption (Litres)</h3>
        <p className="text-[11px] text-slate-400 mb-4">Estimated fuel volume before vs after optimization</p>
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={fuelData} margin={{ top: 5, right: 10, left: 10, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="name" tick={{ fontSize: 10, fontWeight: 700 }} />
            <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${v}L`} />
            <Tooltip content={<FTooltip />} />
            <Bar dataKey="value" radius={[8, 8, 0, 0]}
              label={{ position: "top", fontSize: 10, formatter: v => `${v}L` }}
            >
              {fuelData.map((d, i) => <Cell key={i} fill={d.fill} />)}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ─── Monthly Trend Chart ──────────────────────────────────────────────────────
function MonthlyChart({ monthly }) {
  if (!monthly || monthly.length === 0) {
    return (
      <div className="bg-white rounded-3xl shadow-sm p-8 mb-6 text-center">
        <div className="text-4xl mb-3">📊</div>
        <p className="text-slate-500 font-bold">No monthly trend data yet.</p>
        <p className="text-xs text-slate-400 mt-1">Generate more routes over multiple months to see trends.</p>
      </div>
    );
  }

  const MTip = ({ active, payload, label }) => {
    if (!active || !payload?.length) return null;
    return (
      <div className="bg-slate-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl space-y-1">
        <p className="font-black mb-1">{label}</p>
        {payload.map((p, i) => (
          <p key={i} style={{ color: p.color }}>{p.name}: {p.value} {p.name === "Money Saved" ? "LKR" : p.name.includes("Fuel") ? "L" : "km"}</p>
        ))}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm p-6 mb-6">
      <h3 className="text-sm font-black text-slate-700 mb-1">Monthly Savings Trend</h3>
      <p className="text-[11px] text-slate-400 mb-4">Cumulative estimated savings per month from optimized routes</p>
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <p className="text-xs font-bold text-slate-500 mb-3">Distance & Fuel Saved</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthly} margin={{ top: 5, right: 10, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} />
              <Tooltip content={<MTip />} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Line type="monotone" dataKey="distanceSaved" name="Distance Saved" stroke="#2563eb" strokeWidth={2} dot={{ r: 4 }} />
              <Line type="monotone" dataKey="fuelSaved"     name="Fuel Saved"     stroke="#10b981" strokeWidth={2} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div>
          <p className="text-xs font-bold text-slate-500 mb-3">Money Saved (LKR)</p>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={monthly} margin={{ top: 5, right: 10, left: 5, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
              <XAxis dataKey="month" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
              <Tooltip content={<MTip />} />
              <Legend wrapperStyle={{ fontSize: 10 }} />
              <Line type="monotone" dataKey="moneySaved" name="Money Saved" stroke="#1e293b" strokeWidth={3} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

// ─── Route-Level Table ────────────────────────────────────────────────────────
function SavingsTable({ routes, sortBy, setSortBy }) {
  const sortOptions = [
    { key: "moneySaved",  label: "Money Saved" },
    { key: "fuelSaved",   label: "Fuel Saved" },
    { key: "distanceSaved", label: "Distance Saved" },
  ];

  const sorted = [...routes].sort((a, b) => {
    const av = a.savings?.[sortBy] ?? -Infinity;
    const bv = b.savings?.[sortBy] ?? -Infinity;
    return bv - av;
  });

  return (
    <div className="bg-white rounded-3xl shadow-sm p-6 mb-6">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h3 className="text-sm font-black text-slate-700">Route-Level Savings</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            Routes without a baseline (—) were generated before this feature. Regenerate them to populate savings data.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-black text-slate-400 uppercase tracking-widest">Sort by:</span>
          {sortOptions.map(o => (
            <button
              key={o.key}
              onClick={() => setSortBy(o.key)}
              className={`text-xs font-bold px-3 py-1.5 rounded-xl border transition ${
                sortBy === o.key
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b-2 border-slate-100">
              {[
                "Date", "Zone", "Stops",
                "Baseline (km)", "Optimized (km)", "Dist Saved",
                "Orig Fuel (L)", "Opt Fuel (L)", "Fuel Saved",
                "Orig Cost (LKR)", "Opt Cost (LKR)", "Money Saved",
                "Saving %",
                "Actual Fuel (L)"
              ].map(h => (
                <th key={h} className="text-left pb-3 pr-4 font-black text-slate-400 uppercase tracking-wider whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map(r => {
              const s = r.savings;
              const date = new Date(r.collectionDate).toLocaleDateString("en-GB", {
                day: "2-digit", month: "short", year: "numeric"
              });
              const hasData = s != null;
              return (
                <tr key={r._id} className="border-b border-slate-50 hover:bg-slate-50 transition">
                  <td className="py-3 pr-4 font-bold text-slate-700 whitespace-nowrap">{date}</td>
                  <td className="py-3 pr-4">
                    <span className="bg-blue-50 text-blue-700 font-black px-2 py-0.5 rounded-lg">{r.zone}</span>
                  </td>
                  <td className="py-3 pr-4 font-bold text-slate-600">{r.stopsCount}</td>
                  <td className="py-3 pr-4 text-rose-600 font-bold">{hasData ? fmt(r.baselineDistanceKm) : "—"}</td>
                  <td className="py-3 pr-4 text-emerald-600 font-bold">{fmt(r.optimizedDistanceKm)}</td>
                  <td className="py-3 pr-4 font-bold text-slate-700">{hasData ? fmt(s.distanceSaved) : "—"}</td>
                  <td className="py-3 pr-4 text-rose-500">{hasData ? fmt(s.originalFuel) : "—"}</td>
                  <td className="py-3 pr-4 text-emerald-600">{hasData ? fmt(s.optimizedFuel) : "—"}</td>
                  <td className="py-3 pr-4 font-bold">{hasData ? fmt(s.fuelSaved) : "—"}</td>
                  <td className="py-3 pr-4 text-rose-500">{hasData ? s.originalCost.toLocaleString() : "—"}</td>
                  <td className="py-3 pr-4 text-emerald-600">{hasData ? s.optimizedCost.toLocaleString() : "—"}</td>
                  <td className="py-3 pr-4">
                    {hasData
                      ? <span className="font-black text-slate-900">LKR {s.moneySaved.toLocaleString()}</span>
                      : "—"}
                  </td>
                  <td className="py-3 pr-4">
                    {hasData
                      ? <span className="bg-emerald-50 text-emerald-700 font-black px-2 py-0.5 rounded-lg">{fmt(s.savingPct, 1)}%</span>
                      : "—"}
                  </td>
                  <td className="py-3 pr-4 text-slate-500">
                    {s?.actualFuelUsed != null
                      ? <span className="text-blue-600 font-bold">{s.actualFuelUsed} L ✓</span>
                      : <span className="text-slate-300">—</span>}
                  </td>
                </tr>
              );
            })}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={14} className="py-8 text-center text-slate-400 font-medium">
                  No routes found for the selected filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Vehicle Config Panel ─────────────────────────────────────────────────────
function VehicleConfigPanel({ config, token, onSaved }) {
  const [editing, setEditing]   = useState(false);
  const [draft, setDraft]       = useState({});
  const [saving, setSaving]     = useState(false);
  const [saveErr, setSaveErr]   = useState("");

  const startEdit = () => {
    setDraft({
      vehicleName:              config?.vehicleName              ?? "Collection Truck",
      fuelType:                 config?.fuelType                 ?? "diesel",
      fuelEfficiencyKmPerLiter: config?.fuelEfficiencyKmPerLiter ?? 8,
      fuelPricePerLiter:        config?.fuelPricePerLiter        ?? 330,
    });
    setSaveErr("");
    setEditing(true);
  };

  const handleSave = async () => {
    setSaving(true);
    setSaveErr("");
    try {
      const res = await fetch(`${API}/api/savings/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...draft,
          fuelEfficiencyKmPerLiter: parseFloat(draft.fuelEfficiencyKmPerLiter),
          fuelPricePerLiter:        parseFloat(draft.fuelPricePerLiter),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setSaveErr(data.error || "Save failed"); return; }
      setEditing(false);
      onSaved();
    } catch (e) {
      setSaveErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm p-6 mb-6 border border-slate-100">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-sm font-black text-slate-700">⚙️ Vehicle Configuration</h3>
          <p className="text-[11px] text-slate-400 mt-0.5">Used for all estimated fuel and cost calculations.</p>
        </div>
        {!editing && (
          <button
            onClick={startEdit}
            className="text-xs font-black text-blue-600 bg-blue-50 hover:bg-blue-100 px-4 py-2 rounded-xl transition"
          >
            Edit
          </button>
        )}
      </div>

      {!editing ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Vehicle",           value: config?.vehicleName              ?? "—" },
            { label: "Fuel Type",         value: config?.fuelType                 ?? "—" },
            { label: "Fuel Efficiency",   value: config ? `${config.fuelEfficiencyKmPerLiter} km/L` : "—" },
            { label: "Fuel Price",        value: config ? `LKR ${config.fuelPricePerLiter}/L` : "—" },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-50 rounded-2xl p-4">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">{label}</p>
              <p className="font-bold text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { key: "vehicleName",              label: "Vehicle Name",         type: "text",   step: undefined },
            { key: "fuelType",                 label: "Fuel Type",            type: "text",   step: undefined },
            { key: "fuelEfficiencyKmPerLiter", label: "Efficiency (km/L)",    type: "number", step: "0.1" },
            { key: "fuelPricePerLiter",        label: "Fuel Price (LKR/L)",   type: "number", step: "1" },
          ].map(({ key, label, type, step }) => (
            <div key={key}>
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">{label}</label>
              <input
                type={type}
                step={step}
                value={draft[key] ?? ""}
                onChange={e => setDraft(p => ({ ...p, [key]: e.target.value }))}
                className="w-full border-2 border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
              />
            </div>
          ))}
          {saveErr && (
            <div className="md:col-span-4 text-xs text-rose-600 font-bold bg-rose-50 px-3 py-2 rounded-xl">
              ⚠️ {saveErr}
            </div>
          )}
          <div className="md:col-span-4 flex gap-3">
            <button
              onClick={handleSave}
              disabled={saving}
              className="bg-slate-900 hover:bg-emerald-600 text-white font-black text-xs px-6 py-2.5 rounded-xl transition disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save Configuration"}
            </button>
            <button
              onClick={() => setEditing(false)}
              className="text-slate-500 font-black text-xs px-4 py-2.5 rounded-xl hover:bg-slate-100 transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
export default function FuelSavingsDashboard({ token }) {
  const [summary,  setSummary]  = useState(null);
  const [routes,   setRoutes]   = useState([]);
  const [monthly,  setMonthly]  = useState([]);
  const [config,   setConfig]   = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState("");

  const [zoneFilter, setZoneFilter]   = useState("All");
  const [dateFrom,   setDateFrom]     = useState("");
  const [dateTo,     setDateTo]       = useState("");
  const [sortBy,     setSortBy]       = useState("moneySaved");

  const headers = { Authorization: `Bearer ${token}` };

  const buildQS = () => {
    const p = new URLSearchParams();
    if (zoneFilter !== "All") p.set("zone", zoneFilter);
    if (dateFrom)             p.set("dateFrom", dateFrom);
    if (dateTo)               p.set("dateTo",   dateTo);
    return p.toString() ? `?${p.toString()}` : "";
  };

  const fetchAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = buildQS();
      const [cfgRes, sumRes, rtsRes, monRes] = await Promise.all([
        fetch(`${API}/api/savings/config`,       { headers }),
        fetch(`${API}/api/savings/summary${qs}`, { headers }),
        fetch(`${API}/api/savings/routes${qs}`,  { headers }),
        fetch(`${API}/api/savings/monthly`,       { headers }),
      ]);

      const [cfgD, sumD, rtsD, monD] = await Promise.all([
        cfgRes.json(), sumRes.json(), rtsRes.json(), monRes.json()
      ]);

      if (cfgD.success) setConfig(cfgD.config);
      if (sumD.success) setSummary(sumD.summary);
      if (rtsD.success) setRoutes(rtsD.routes);
      if (monD.success) setMonthly(monD.monthly);
    } catch (e) {
      setError(e.message || "Failed to load savings data.");
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoneFilter, dateFrom, dateTo, token]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const s = summary;

  if (loading) {
    return (
      <div className="py-20 text-center">
        <div className="inline-block w-8 h-8 border-4 border-slate-200 border-t-slate-900 rounded-full animate-spin mb-4" />
        <p className="text-slate-400 font-bold text-sm">Loading savings data…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-700 font-bold text-sm">
        ⚠️ {error}
      </div>
    );
  }

  const noData = !s || s.routesWithBaseline === 0;

  return (
    <div>
      {/* ── Dashboard Header ───────────────────────────────────────────────── */}
      <div className="mb-6">
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">⛽ Fuel &amp; Cost Savings</h2>
        <p className="text-sm text-slate-500 font-medium mt-1">
          Monitor route optimization, estimated fuel consumption, and operational savings.
        </p>
      </div>

      {/* ── Filters ────────────────────────────────────────────────────────── */}
      <div className="bg-white rounded-3xl shadow-sm p-5 mb-6 flex flex-wrap gap-4 items-end">
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Zone</label>
          <select
            value={zoneFilter}
            onChange={e => setZoneFilter(e.target.value)}
            className="border-2 border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900"
          >
            {ZONE_OPTIONS.map(z => <option key={z}>{z}</option>)}
          </select>
        </div>
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">From Date</label>
          <input type="date" value={dateFrom} onChange={e => setDateFrom(e.target.value)}
            className="border-2 border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900" />
        </div>
        <div>
          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">To Date</label>
          <input type="date" value={dateTo} onChange={e => setDateTo(e.target.value)}
            className="border-2 border-slate-200 rounded-xl px-3 py-2 text-sm font-semibold outline-none focus:border-slate-900" />
        </div>
        <button
          onClick={fetchAll}
          className="bg-slate-900 hover:bg-blue-600 text-white font-black text-xs px-5 py-2.5 rounded-xl transition"
        >
          Apply Filters
        </button>
        {(zoneFilter !== "All" || dateFrom || dateTo) && (
          <button
            onClick={() => { setZoneFilter("All"); setDateFrom(""); setDateTo(""); }}
            className="text-slate-400 font-black text-xs px-4 py-2.5 rounded-xl hover:bg-slate-100 transition"
          >
            Clear ✕
          </button>
        )}
        <span className="text-[11px] text-slate-400 ml-auto self-center">
          {s?.totalRoutes ?? 0} total routes · {s?.routesWithBaseline ?? 0} with savings data
        </span>
      </div>

      {/* ── Vehicle Config ──────────────────────────────────────────────────── */}
      <VehicleConfigPanel config={config} token={token} onSaved={fetchAll} />

      {/* ── No Baseline Data Notice ─────────────────────────────────────────── */}
      {noData && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-8 mb-6 text-center">
          <div className="text-4xl mb-3">📊</div>
          <h3 className="font-black text-slate-800 mb-2">No savings data available yet</h3>
          <p className="text-sm text-slate-500 max-w-lg mx-auto">
            Savings data is calculated from routes generated after this feature was added.
            Go to <strong>Route Preview → Generate Route</strong> to create a new optimised route and populate this dashboard.
          </p>
          {s && s.totalRoutes > 0 && (
            <p className="text-xs text-amber-600 font-bold mt-3">
              {s.totalRoutes} existing route(s) found — they need to be regenerated to include baseline data.
            </p>
          )}
        </div>
      )}

      {/* ── KPI Cards ──────────────────────────────────────────────────────── */}
      {!noData && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KpiCard
              icon="📏"
              title="Total Distance Saved"
              value={fmt(s.totalDistanceSaved)}
              unit="km"
              pct={s.overallSavingPct}
              color="border-blue-500"
              sub="Baseline vs. OSRM-optimized"
            />
            <KpiCard
              icon="🛢️"
              title="Estimated Fuel Saved"
              value={fmt(s.totalFuelSaved)}
              unit="L"
              pct={s.overallSavingPct}
              pctLabel="efficiency gain"
              color="border-emerald-500"
              sub="Estimated — not measured at pump"
            />
            <KpiCard
              icon="💰"
              title="Estimated Cost Saved"
              value={`LKR ${fmtK(s.totalMoneySaved)}`}
              unit=""
              pct={s.overallSavingPct}
              pctLabel="cost reduction"
              color="border-amber-500"
              sub={`At LKR ${config?.fuelPricePerLiter ?? 330}/L`}
            />
            <KpiCard
              icon="⚡"
              title="Avg Fuel Efficiency"
              value={fmt(s.avgFuelEfficiency, 1)}
              unit="km/L"
              color="border-purple-500"
              sub={`${config?.vehicleName ?? "Truck"} · ${config?.fuelType ?? "diesel"}`}
            />
          </div>

          <ComparisonPanel summary={s} config={config} />
          <CostFuelCharts   summary={s} config={config} />
          <MonthlyChart monthly={monthly} />
        </>
      )}

      {/* ── Route Table (always shown if routes exist) ──────────────────────── */}
      {routes.length > 0 && (
        <SavingsTable routes={routes} sortBy={sortBy} setSortBy={setSortBy} />
      )}

      {/* ── Disclaimer ──────────────────────────────────────────────────────── */}
      <p className="text-[11px] text-slate-400 text-center mt-4 pb-4">
        ⚠️ All fuel and cost values are <strong>estimated</strong> based on route distance and configured vehicle fuel efficiency.
        They are not direct measurements of actual fuel consumed. Actual usage may vary based on vehicle load, traffic, and driving conditions.
      </p>
    </div>
  );
}
