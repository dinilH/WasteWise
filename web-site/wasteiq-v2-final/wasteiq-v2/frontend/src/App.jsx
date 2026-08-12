import WastePredictor from "./components/WastePredictor";

export default function App() {
  return (
    <div style={{
      minHeight: "100vh",
      background: "#060a0f",
      padding: "40px 16px",
      fontFamily: "'Outfit','Segoe UI',sans-serif",
    }}>
      <div style={{ textAlign:"center", marginBottom:36 }}>
        <h1 style={{
          fontSize:"2.2rem", fontWeight:900,
          color:"#d4e4f7", letterSpacing:"-1px", marginBottom:8,
        }}>
          Waste<span style={{ color:"#22d98a" }}>IQ</span> Planner
        </h1>
        <p style={{ color:"#4d6a84", fontSize:"0.9rem" }}>
          Select any week to generate the collection plan and vehicle dispatch.
        </p>
      </div>
      <WastePredictor apiBase="http://localhost:5000" />
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;700;800;900&family=DM+Mono&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        body { background:#060a0f; }
      `}</style>
    </div>
  );
}
