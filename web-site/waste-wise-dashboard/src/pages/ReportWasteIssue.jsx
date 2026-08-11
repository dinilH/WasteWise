import { useState } from "react";
import { useNavigate } from "react-router-dom";

// ─── Issue Categories ─────────────────────────────────────────────────────────
const CATEGORIES = [
  {
    id: "uncollected_waste",
    icon: "🗑️",
    label: "Uncollected Waste",
    description: "Scheduled waste that has not been collected on time.",
  },
  {
    id: "illegal_dumping",
    icon: "🚯",
    label: "Illegal Dumping",
    description: "Unauthorised disposal of waste in a public or private area.",
  },
  {
    id: "overflowing_bin",
    icon: "♻️",
    label: "Overflowing Garbage Bin",
    description: "A public bin that is full and requires immediate emptying.",
  },
  {
    id: "waste_burning",
    icon: "🔥",
    label: "Waste Burning",
    description: "Illegal open burning of household or commercial waste.",
  },
  {
    id: "other",
    icon: "📋",
    label: "Other",
    description: "Any other waste-related concern not listed above.",
  },
];

// ─── Field Config (drives rendering + validation) ─────────────────────────────
const FIELDS = [
  { name: "fullName",             label: "Full Name",               type: "text",   placeholder: "e.g. Kamal Perera",      required: true },
  { name: "age",                  label: "Age",                     type: "number", placeholder: "e.g. 34",                required: true, min: 1, max: 120 },
  { name: "permanentAddress",     label: "Permanent Address",       type: "text",   placeholder: "No. 12, Main Street, Colombo 01", required: true, wide: true },
  { name: "idNumber",             label: "ID Number",               type: "text",   placeholder: "e.g. 199012345678",      required: true },
  { name: "location",             label: "Incident Location",       type: "text",   placeholder: "Nearest landmark or street name", required: true },
  { name: "homeIdentifyingNumber",label: "Home Identifying Number", type: "text",   placeholder: "e.g. House No. 45-B",    required: true },
];

const EMPTY_FORM = FIELDS.reduce((acc, f) => ({ ...acc, [f.name]: "" }), {});

// ─── Validation ───────────────────────────────────────────────────────────────
function validate(values) {
  const errors = {};
  FIELDS.forEach(({ name, required, min, max, type }) => {
    const v = String(values[name] || "").trim();
    if (required && !v) {
      errors[name] = "This field is required.";
      return;
    }
    if (type === "number" && v) {
      const n = Number(v);
      if (isNaN(n)) { errors[name] = "Must be a valid number."; return; }
      if (min !== undefined && n < min) { errors[name] = `Must be at least ${min}.`; return; }
      if (max !== undefined && n > max) { errors[name] = `Must be at most ${max}.`; return; }
    }
    if (name === "idNumber" && v && !/^[A-Za-z0-9]{6,20}$/.test(v)) {
      errors[name] = "Enter a valid ID number (6–20 alphanumeric characters).";
    }
  });
  return errors;
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function ReportWasteIssue() {
  const navigate = useNavigate();

  // Step: "categories" | "form" | "success"
  const [step, setStep] = useState("categories");
  const [selectedCategory, setSelectedCategory] = useState(null);

  const [values, setValues]   = useState(EMPTY_FORM);
  const [touched, setTouched] = useState({});
  const [errors, setErrors]   = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError]     = useState("");

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleSelectCategory = (cat) => {
    setSelectedCategory(cat);
    setStep("form");
    setValues(EMPTY_FORM);
    setTouched({});
    setErrors({});
    setApiError("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (touched[name]) {
      const newErrs = validate({ ...values, [name]: value });
      setErrors((prev) => ({ ...prev, [name]: newErrs[name] || "" }));
    }
  };

  const handleBlur = (e) => {
    const { name } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const newErrs = validate(values);
    setErrors((prev) => ({ ...prev, [name]: newErrs[name] || "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    // Mark all touched
    const allTouched = FIELDS.reduce((acc, f) => ({ ...acc, [f.name]: true }), {});
    setTouched(allTouched);
    const errs = validate(values);
    setErrors(errs);
    if (Object.values(errs).some(Boolean)) return;

    setSubmitting(true);
    setApiError("");

    try {
      const res = await fetch("http://localhost:5000/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, category: selectedCategory.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setApiError(data.error || "Submission failed. Please try again.");
        return;
      }
      setStep("success");
    } catch (err) {
      setApiError("Network error. Please check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleBack = () => {
    setStep("categories");
    setSelectedCategory(null);
  };

  const handleNewReport = () => {
    setStep("categories");
    setSelectedCategory(null);
    setValues(EMPTY_FORM);
    setTouched({});
    setErrors({});
    setApiError("");
  };

  // ── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 font-sans pb-24">

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-1/2 h-full bg-rose-600/5 blur-[160px] rounded-full translate-x-1/4 pointer-events-none" />
        <div className="max-w-5xl mx-auto px-6 py-16 md:py-24 relative z-10">
          {/* Breadcrumb */}
          <nav className="flex gap-2 text-[10px] font-black uppercase tracking-[0.3em] text-rose-600 mb-6">
            <span
              className="cursor-pointer hover:underline text-slate-400"
              onClick={() => navigate("/")}
            >
              Home
            </span>
            <span className="text-slate-300">/</span>
            <span className="text-rose-600">Report Waste Issue</span>
          </nav>

          <h1 className="text-5xl md:text-7xl font-black tracking-tighter text-slate-900 mb-4 leading-[0.95]">
            Report a{" "}
            <span className="text-rose-600 italic">Waste Issue.</span>
          </h1>
          <p className="text-lg text-slate-500 leading-relaxed max-w-2xl font-light">
            Help us keep the city clean. Select the type of issue and complete the
            short form — our team will act on every report.
          </p>

          {/* Step indicator */}
          <div className="flex items-center gap-3 mt-8">
            {["Select Category", "Fill Report", "Submitted"].map((label, i) => {
              const stepMap = { 0: "categories", 1: "form", 2: "success" };
              const isActive = step === stepMap[i];
              const isPast =
                (i === 0 && (step === "form" || step === "success")) ||
                (i === 1 && step === "success");
              return (
                <div key={i} className="flex items-center gap-2">
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black transition-all ${
                      isActive
                        ? "bg-rose-600 text-white"
                        : isPast
                        ? "bg-emerald-500 text-white"
                        : "bg-slate-200 text-slate-400"
                    }`}
                  >
                    {isPast ? "✓" : i + 1}
                  </div>
                  <span
                    className={`text-xs font-black uppercase tracking-wider hidden md:block ${
                      isActive ? "text-slate-900" : "text-slate-400"
                    }`}
                  >
                    {label}
                  </span>
                  {i < 2 && (
                    <div className="w-8 h-px bg-slate-200 hidden md:block" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 mt-12">

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* STEP 1 — CATEGORY SELECTION                                         */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {step === "categories" && (
          <div>
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-600 mb-4">
              Step 1 of 2 — Select Issue Type
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => handleSelectCategory(cat)}
                  className="group text-left bg-white border-2 border-slate-200 rounded-[2.5rem] p-8 hover:border-rose-400 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer focus:outline-none focus:ring-4 focus:ring-rose-500/10"
                >
                  <span className="text-4xl mb-5 block">{cat.icon}</span>
                  <h3 className="text-base font-black text-slate-900 tracking-tight mb-2">
                    {cat.label}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    {cat.description}
                  </p>
                  <div className="mt-5 flex items-center gap-2 text-[11px] font-black uppercase tracking-widest text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity">
                    Select <span>→</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* STEP 2 — REPORT FORM                                                */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {step === "form" && selectedCategory && (
          <div className="max-w-3xl">
            {/* Selected category badge */}
            <div className="flex items-center gap-4 mb-8">
              <button
                onClick={handleBack}
                className="text-xs font-black text-slate-400 hover:text-slate-800 uppercase tracking-widest transition flex items-center gap-1.5"
              >
                ← Back
              </button>
              <div className="flex items-center gap-3 bg-rose-50 border border-rose-200 rounded-full px-5 py-2">
                <span className="text-xl">{selectedCategory.icon}</span>
                <span className="text-xs font-black text-rose-700 uppercase tracking-widest">
                  {selectedCategory.label}
                </span>
              </div>
            </div>

            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-600 mb-6">
              Step 2 of 2 — Reporter Details
            </p>

            {/* API error */}
            {apiError && (
              <div className="mb-6 bg-rose-50 border border-rose-200 text-rose-700 px-6 py-4 rounded-2xl text-sm font-bold">
                ⚠️ {apiError}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              noValidate
              className="bg-white rounded-[3rem] border border-slate-200 p-10 md:p-12 shadow-sm"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {FIELDS.map((field) => {
                  const err = touched[field.name] && errors[field.name];
                  return (
                    <div
                      key={field.name}
                      className={field.wide ? "md:col-span-2" : ""}
                    >
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 ml-1">
                        {field.label}
                        <span className="text-rose-500 ml-1">*</span>
                      </label>
                      <input
                        type={field.type}
                        name={field.name}
                        placeholder={field.placeholder}
                        value={values[field.name]}
                        onChange={handleChange}
                        onBlur={handleBlur}
                        min={field.min}
                        max={field.max}
                        className={`w-full px-5 py-3.5 border-2 rounded-2xl text-sm font-semibold text-slate-800 placeholder-slate-300 outline-none transition-all ${
                          err
                            ? "border-rose-400 bg-rose-50 focus:ring-4 focus:ring-rose-500/10"
                            : "border-slate-200 bg-white focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5"
                        }`}
                      />
                      {err && (
                        <p className="mt-1.5 ml-1 text-[11px] font-bold text-rose-500">
                          {err}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Required legend */}
              <p className="text-[11px] text-slate-400 font-medium mt-6">
                <span className="text-rose-500">*</span> All fields are required.
              </p>

              {/* Submit */}
              <button
                type="submit"
                disabled={submitting}
                className={`mt-8 w-full py-4 rounded-2xl font-black text-sm uppercase tracking-widest transition-all shadow-lg ${
                  submitting
                    ? "bg-slate-300 text-slate-500 cursor-not-allowed"
                    : "bg-slate-900 hover:bg-rose-600 text-white active:scale-95 shadow-slate-200"
                }`}
              >
                {submitting ? "Submitting…" : "Submit Report →"}
              </button>
            </form>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════════════════ */}
        {/* STEP 3 — SUCCESS                                                    */}
        {/* ════════════════════════════════════════════════════════════════════ */}
        {step === "success" && (
          <div className="max-w-xl mx-auto text-center py-16">
            <div className="w-20 h-20 bg-emerald-50 border-2 border-emerald-200 rounded-full flex items-center justify-center text-4xl mx-auto mb-8 shadow-sm">
              ✅
            </div>
            <h2 className="text-4xl font-black text-slate-900 tracking-tighter mb-4">
              Report Submitted!
            </h2>
            <p className="text-slate-500 font-medium leading-relaxed mb-3">
              Thank you for your report. Our waste management team will review
              your submission and take the appropriate action.
            </p>
            {selectedCategory && (
              <div className="inline-flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-full px-5 py-2 mb-10">
                <span>{selectedCategory.icon}</span>
                <span className="text-xs font-black text-emerald-700 uppercase tracking-widest">
                  {selectedCategory.label}
                </span>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <button
                onClick={handleNewReport}
                className="px-8 py-4 bg-slate-900 hover:bg-rose-600 text-white font-black text-sm uppercase tracking-widest rounded-2xl transition-all shadow-md active:scale-95"
              >
                Submit Another Report
              </button>
              <button
                onClick={() => navigate("/")}
                className="px-8 py-4 bg-white border-2 border-slate-200 hover:border-slate-400 text-slate-700 font-black text-sm uppercase tracking-widest rounded-2xl transition-all"
              >
                Back to Home
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
