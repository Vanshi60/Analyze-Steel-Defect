import React, { useState, useRef, useCallback } from "react";
import "./App.css";

const DEFECT_COLORS = {
  Scratches:       { bg: "#FFF3E0", border: "#FF9800", text: "#E65100", icon: "⚡" },
  Patches:         { bg: "#E3F2FD", border: "#2196F3", text: "#0D47A1", icon: "🔵" },
  Slivers:         { bg: "#FFF8E1", border: "#FFC107", text: "#FF6F00", icon: "⚠️" },
  Pits:            { bg: "#FCE4EC", border: "#E91E63", text: "#880E4F", icon: "🔴" },
  "Rolled-in scale": { bg: "#F3E5F5", border: "#9C27B0", text: "#4A148C", icon: "🟣" },
  Crazing:         { bg: "#FFEBEE", border: "#F44336", text: "#B71C1C", icon: "❌" },
  "No defect":     { bg: "#E8F5E9", border: "#4CAF50", text: "#1B5E20", icon: "✅" },
  "Not a steel surface": { bg: "#ECEFF1", border: "#607D8B", text: "#37474F", icon: "🚫" },
};

function getSeverityColor(severity) {
  return { High: "#d32f2f", Medium: "#f57c00", Low: "#388e3c", None: "#4CAF50" }[severity] || "#757575";
}

export default function App() {
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleFile = useCallback((file) => {
    if (!file || !file.type.startsWith("image/")) {
      setError("Please upload a valid image file (JPG, PNG, WEBP).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("Image must be under 10MB.");
      return;
    }
    setError(null);
    setResult(null);
    setImage(file);
    setPreview(URL.createObjectURL(file));
  }, []);

  const handleDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const handleAnalyze = async () => {
    if (!image) return;
    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append("image", image);

    try {
      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || "Analysis failed.");
      setResult(data.result);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setImage(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const defectStyle = result ? (DEFECT_COLORS[result.defect_name] || DEFECT_COLORS["Scratches"]) : null;

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="brand">
            <div className="brand-logo">TATA</div>
            <div>
              <div className="brand-title">Defect Analysis System</div>
              <div className="brand-sub">Steel Surface Quality Inspection · AI-Powered</div>
            </div>
          </div>
          <div className="topbar-badge">Project 1</div>
        </div>
      </header>

      <main className="main">
        <div className="content-grid">

          {/* LEFT: Upload Panel */}
          <section className="panel upload-panel">
            <h2 className="panel-title">Upload Surface Image</h2>

            <div
              className={`drop-zone ${dragging ? "dragging" : ""} ${preview ? "has-preview" : ""}`}
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => !preview && fileInputRef.current?.click()}
            >
              {preview ? (
                <img src={preview} alt="Steel surface" className="preview-image" />
              ) : (
                <div className="drop-placeholder">
                  <div className="drop-icon">📷</div>
                  <p className="drop-title">Drop image here</p>
                  <p className="drop-sub">or click to browse</p>
                  <p className="drop-hint">JPG, PNG, WEBP · max 10MB</p>
                </div>
              )}
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: "none" }}
              onChange={(e) => handleFile(e.target.files[0])}
            />

            <div className="button-row">
              {!preview ? (
                <button className="btn btn-primary" onClick={() => fileInputRef.current?.click()}>
                  Choose Image
                </button>
              ) : (
                <>
                  <button className="btn btn-primary" onClick={handleAnalyze} disabled={loading}>
                    {loading ? <><span className="btn-spinner" /> Analysing…</> : "Analyse Defect"}
                  </button>
                  <button className="btn btn-secondary" onClick={handleReset}>Reset</button>
                </>
              )}
            </div>

            {error && <div className="error-box">⚠ {error}</div>}
          </section>

          {/* RIGHT: Result Panel */}
          <section className="panel result-panel">
            <h2 className="panel-title">Analysis Result</h2>

            {!result && !loading && (
              <div className="result-empty">
                <div className="empty-icon">🔬</div>
                <p>Upload an image and click <strong>Analyse Defect</strong> to see results.</p>
              </div>
            )}

            {loading && (
              <div className="result-loading">
                <div className="loading-spinner" />
                <p>AI model is inspecting the surface…</p>
                <p className="loading-sub">Checking against defect catalogue</p>
              </div>
            )}

            {result && (
              <div className="result-content">
                <div className="defect-badge" style={{ background: defectStyle.bg, borderColor: defectStyle.border }}>
                  <span className="defect-icon">{defectStyle.icon}</span>
                  <div>
                    <div className="defect-name" style={{ color: defectStyle.text }}>{result.defect_name}</div>
                    <div className="defect-sub">Primary defect detected</div>
                  </div>
                </div>

                <div className="metrics-row">
                  <div className="metric-card">
                    <div className="metric-label">Confidence</div>
                    <div className="metric-value">{result.confidence}%</div>
                    <div className="conf-bar">
                      <div className="conf-fill" style={{ width: `${result.confidence}%`, background: defectStyle.border }} />
                    </div>
                  </div>
                  <div className="metric-card">
                    <div className="metric-label">Severity</div>
                    <div className="metric-value" style={{ color: getSeverityColor(result.severity) }}>
                      {result.severity}
                    </div>
                  </div>
                </div>

                <div className="detail-block">
                  <div className="detail-label">Location on surface</div>
                  <div className="detail-text">{result.location}</div>
                </div>

                <div className="detail-block">
                  <div className="detail-label">Observation</div>
                  <div className="detail-text">{result.description}</div>
                </div>

                <div className="detail-block recommendation">
                  <div className="detail-label">Recommendation</div>
                  <div className="detail-text">{result.recommendation}</div>
                </div>

                <button className="btn btn-secondary full-width" onClick={handleReset}>
                  Analyse Another Image
                </button>
              </div>
            )}
          </section>
        </div>

        {/* Defect Catalogue */}
        <section className="catalogue-section">
          <h2 className="catalogue-title">Defect Catalogue</h2>
          <div className="catalogue-grid">
            {[
              { name: "Scratches", desc: "Linear surface marks from mechanical contact or abrasion during processing." },
              { name: "Patches", desc: "Irregular discoloured or rough areas caused by uneven surface treatment." },
              { name: "Slivers", desc: "Thin metallic flakes partially detached from the surface after rolling." },
              { name: "Pits", desc: "Small cavities or depressions caused by scale entrapment or corrosion." },
              { name: "Rolled-in scale", desc: "Oxide scale fragments pressed into the surface during hot rolling." },
              { name: "Crazing", desc: "Network of fine cracks across the surface from thermal stress or fatigue." },
            ].map((d) => {
              const style = DEFECT_COLORS[d.name] || {};
              return (
                <div key={d.name} className="cat-card" style={{ borderLeftColor: style.border }}>
                  <div className="cat-name" style={{ color: style.text }}>{d.name}</div>
                  <div className="cat-desc">{d.desc}</div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="footer">
        <span>Tata Steel · Defect Analysis System</span>
        <span>Powered by Claude AI</span>
      </footer>
    </div>
  );
}