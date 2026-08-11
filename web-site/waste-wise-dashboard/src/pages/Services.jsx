import { useState } from "react";
import { useNavigate } from "react-router-dom";

// ─── Service Catalogue ───────────────────────────────────────────────────────
// Each service can be:
//   type: "internal" → navigate to an internal route (path)
//   type: "external" → open an external URL in a new tab (url)
const SERVICES = [
  {
    id: "waste-collection",
    icon: "🗑️",
    title: "Waste Collection Request",
    description: "Schedule a special bulk-waste or hazardous-material collection pickup.",
    category: "Environment",
    type: "internal",
    path: "/register",
  },
  {
    id: "property-tax",
    icon: "💳",
    title: "Property Tax Assessment",
    description: "Apply for a property tax assessment or update your existing assessment record.",
    category: "Finance",
    type: "internal",
    path: "/register",
  },
  {
    id: "building-permit",
    icon: "🏗️",
    title: "Building Permit Application",
    description: "Submit a new construction or renovation permit application to the council.",
    category: "Construction",
    type: "internal",
    path: "/register",
  },
  {
    id: "street-light",
    icon: "💡",
    title: "Street Light Repair",
    description: "Report a faulty street light and request an urgent repair in your ward.",
    category: "Infrastructure",
    type: "internal",
    path: "/register",
  },
  {
    id: "birth-certificate",
    icon: "📜",
    title: "Birth Certificate Request",
    description: "Apply for a certified copy of a birth certificate issued by the council.",
    category: "Civil Records",
    type: "internal",
    path: "/register",
  },
  {
    id: "library-membership",
    icon: "📚",
    title: "Library Membership Application",
    description: "Apply for a new public library membership card. Gain access to the full catalogue of books, periodicals and digital resources.",
    category: "Education",
    type: "external",
    url: "https://forms.gle/JAjzDCJU1VRFPiM16",
  },
];

const CATEGORIES = ["All", ...Array.from(new Set(SERVICES.map((s) => s.category)))];

// ─── Component ────────────────────────────────────────────────────────────────
export default function Services() {
  const navigate = useNavigate();

  const [selected, setSelected] = useState(null);
  const [filter, setFilter] = useState("All");
  // Tracks which external service was just launched (for the return-banner)
  const [returnedFrom, setReturnedFrom] = useState(null);

  const filtered =
    filter === "All" ? SERVICES : SERVICES.filter((s) => s.category === filter);

  // ── Register / Apply handler ──────────────────────────────────────────────
  const handleRegister = () => {
    if (!selected) return;

    if (selected.type === "external") {
      // Open the Google Form in a new tab; the current SPA page stays intact.
      window.open(selected.url, "_blank", "noopener,noreferrer");
      // Show a contextual banner so the user knows they can return here.
      setReturnedFrom(selected);
      // Deselect so the modal closes and the user sees the banner.
      setSelected(null);
    } else {
      // For internal services use the router (no page reload, history preserved).
      navigate(selected.path);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-24">

      {/* ── HERO ───────────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 overflow-hidden relative">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-blue-600/5 blur-[160px] rounded-full translate-x-1/4 pointer-events-none" />
        <div className="max-w-7xl mx-auto px-6 py-20 md:py-28 relative z-10">
          <nav className="flex gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-blue-600 mb-6">
            <span
              className="cursor-pointer hover:underline"
              onClick={() => navigate("/")}
            >
              Home
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-500">Services</span>
          </nav>
          <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-slate-900 mb-6 leading-[0.95]">
            Council <span className="text-blue-600 italic">Services.</span>
          </h1>
          <p className="text-lg md:text-xl text-slate-500 leading-relaxed max-w-2xl font-light">
            Select a service below, then click <strong className="text-slate-700">Register</strong> to
            submit your application — all from one place.
          </p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 mt-12">

        {/* ── RETURN BANNER (shown after Google Form is opened) ────────────── */}
        {returnedFrom && (
          <div className="mb-8 bg-blue-50 border border-blue-200 rounded-3xl px-8 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-center gap-4">
              <span className="text-2xl">{returnedFrom.icon}</span>
              <div>
                <p className="font-black text-blue-800 text-sm">
                  {returnedFrom.title} form opened in a new tab.
                </p>
                <p className="text-xs text-blue-600 font-medium mt-0.5">
                  Complete the form in that tab, then return here. Your page state is preserved.
                </p>
              </div>
            </div>
            <button
              onClick={() => setReturnedFrom(null)}
              className="text-[11px] font-black text-blue-400 hover:text-blue-700 uppercase tracking-widest shrink-0 transition"
            >
              Dismiss ✕
            </button>
          </div>
        )}

        {/* ── CATEGORY FILTER ─────────────────────────────────────────────── */}
        <div className="flex flex-wrap gap-2 mb-10">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-5 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all border ${
                filter === cat
                  ? "bg-slate-900 text-white border-slate-900 shadow-md"
                  : "bg-white text-slate-500 border-slate-200 hover:border-slate-400"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* ── SERVICE GRID ────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((service) => {
            const isSelected = selected?.id === service.id;
            const isExternal = service.type === "external";
            return (
              <div
                key={service.id}
                onClick={() => setSelected(isSelected ? null : service)}
                className={`group relative bg-white rounded-[2.5rem] border-2 p-8 cursor-pointer transition-all duration-300 hover:-translate-y-1 ${
                  isSelected
                    ? "border-blue-500 shadow-2xl shadow-blue-100 ring-4 ring-blue-500/10"
                    : "border-slate-200 hover:border-blue-300 hover:shadow-xl"
                }`}
              >
                {/* External badge */}
                {isExternal && (
                  <span className="absolute top-5 right-5 text-[9px] font-black uppercase tracking-widest bg-blue-50 text-blue-600 border border-blue-200 px-2.5 py-1 rounded-full">
                    Online Form
                  </span>
                )}

                {/* Selected tick */}
                {isSelected && (
                  <span className="absolute top-5 right-5 w-7 h-7 bg-blue-600 rounded-full flex items-center justify-center text-white text-xs font-black shadow-md">
                    ✓
                  </span>
                )}

                <span className="text-4xl mb-5 block">{service.icon}</span>

                <p className="text-[10px] font-black uppercase tracking-[0.25em] text-blue-600 mb-2">
                  {service.category}
                </p>

                <h3 className="text-lg font-black text-slate-900 tracking-tight mb-3 leading-snug">
                  {service.title}
                </h3>

                <p className="text-sm text-slate-500 leading-relaxed font-medium">
                  {service.description}
                </p>
              </div>
            );
          })}
        </div>

        {/* ── REGISTER ACTION BAR ─────────────────────────────────────────── */}
        <div
          className={`fixed bottom-0 left-0 right-0 z-50 transition-all duration-500 ${
            selected
              ? "translate-y-0 opacity-100"
              : "translate-y-full opacity-0 pointer-events-none"
          }`}
        >
          <div className="max-w-3xl mx-auto mb-6 px-4">
            <div className="bg-slate-900 text-white rounded-[2rem] px-8 py-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <span className="text-3xl">{selected?.icon}</span>
                <div>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
                    Selected Service
                  </p>
                  <p className="font-black text-white text-base leading-tight">
                    {selected?.title}
                  </p>
                  {selected?.type === "external" && (
                    <p className="text-[11px] text-blue-400 font-semibold mt-0.5">
                      Opens in a new tab · this page stays open
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelected(null)}
                  className="text-xs font-bold text-slate-400 hover:text-white transition px-4 py-2 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  id="service-register-btn"
                  onClick={handleRegister}
                  className="bg-blue-600 hover:bg-blue-500 active:scale-95 text-white font-black text-sm px-8 py-3 rounded-xl transition-all shadow-lg shadow-blue-900/40"
                >
                  {selected?.type === "external" ? "Open Form →" : "Register →"}
                </button>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
