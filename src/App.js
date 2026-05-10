import { useState, useRef, useCallback } from "react";
import './App.css';

const ROLES = [
  "Software Engineer", "Data Scientist", "Product Manager", "UX Designer",
  "DevOps Engineer", "Marketing Manager", "Business Analyst",
  "Machine Learning Engineer", "Frontend Developer", "Backend Developer",
  "Full Stack Developer", "Cloud Architect",
];

const scoreColor = (score) => {
  if (score >= 80) return { bg: "#d1fae5", text: "#065f46", bar: "#10b981" };
  if (score >= 60) return { bg: "#fef9c3", text: "#713f12", bar: "#eab308" };
  return { bg: "#fee2e2", text: "#7f1d1d", bar: "#ef4444" };
};

const Badge = ({ children, color = "blue" }) => {
  const colors = {
    blue:   { bg: "#dbeafe", text: "#1e40af" },
    green:  { bg: "#d1fae5", text: "#065f46" },
    amber:  { bg: "#fef3c7", text: "#92400e" },
    red:    { bg: "#fee2e2", text: "#991b1b" },
    purple: { bg: "#ede9fe", text: "#5b21b6" },
  };
  const c = colors[color];
  return (
    <span style={{
      background: c.bg, color: c.text, fontSize: 12, fontWeight: 600,
      padding: "3px 10px", borderRadius: 20, display: "inline-block", lineHeight: 1.6,
    }}>{children}</span>
  );
};

const ScoreRing = ({ score, label }) => {
  const c = scoreColor(score);
  const r = 52, cx = 64, cy = 64;
  const circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <div style={{ textAlign: "center" }}>
      <svg width={128} height={128} viewBox="0 0 128 128">
        <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e5e7eb" strokeWidth={10} />
        <circle cx={cx} cy={cy} r={r} fill="none" stroke={c.bar} strokeWidth={10}
          strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
          transform="rotate(-90 64 64)" style={{ transition: "stroke-dasharray 1s ease" }} />
        <text x={cx} y={cy - 6} textAnchor="middle" fontSize={22} fontWeight={700} fill={c.bar}>{score}</text>
        <text x={cx} y={cy + 14} textAnchor="middle" fontSize={11} fill="#6b7280">/100</text>
      </svg>
      <p style={{ margin: "4px 0 0", fontSize: 13, fontWeight: 600, color: "#374151" }}>{label}</p>
    </div>
  );
};

const ProgressBar = ({ label, value, color }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
      <span style={{ fontSize: 13, color: "#374151", fontWeight: 500 }}>{label}</span>
      <span style={{ fontSize: 13, color: "#6b7280" }}>{value}%</span>
    </div>
    <div style={{ height: 7, background: "#f3f4f6", borderRadius: 4, overflow: "hidden" }}>
      <div style={{ height: "100%", width: `${value}%`, background: color, borderRadius: 4, transition: "width 1s ease" }} />
    </div>
  </div>
);

// ── Main App ──────────────────────────────────────────────────────────────────
function App() {
  const [step, setStep] = useState("upload");
  const [file, setFile] = useState(null);
  const [resumeText, setResumeText] = useState("");
  const [targetRole, setTargetRole] = useState(ROLES[0]);
  const [analysis, setAnalysis] = useState(null);
  const [error, setError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [loadingMsg, setLoadingMsg] = useState("");
  const fileRef = useRef();

  const loadingMessages = [
    "Parsing your resume...", "Running ATS keyword scan...",
    "Identifying skill gaps...", "Matching job roles...",
    "Scoring your resume...", "Generating suggestions...",
  ];

  const extractText = (f) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target.result);
      reader.onerror = reject;
      reader.readAsText(f);
    });

  const handleFile = useCallback(async (f) => {
    if (!f) return;
    const validExt = f.name.match(/\.(txt|doc|docx)$/i);
    if (!validExt) {
      setError("Please upload a TXT or DOCX file. (Groq does not support PDF text extraction.)");
      return;
    }
    setError("");
    setFile(f);
    setResumeText(await extractText(f));
  }, []);

  const onDrop = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    handleFile(e.dataTransfer.files[0]);
  }, [handleFile]);

  const buildPrompt = (role) => `
You are an expert ATS resume analyzer and career coach.
Analyze the resume below for the target role: "${role}".

Return ONLY a valid JSON object — no markdown, no code fences, no explanation. Raw JSON only:
{
  "atsScore": <number 0-100>,
  "overallScore": <number 0-100>,
  "scores": {
    "formatting": <number 0-100>,
    "keywords": <number 0-100>,
    "experience": <number 0-100>,
    "skills": <number 0-100>
  },
  "presentSkills": ["skill1", "skill2"],
  "missingSkills": ["skill1", "skill2"],
  "improvements": [
    { "priority": "high", "title": "Short title", "detail": "Actionable suggestion" }
  ],
  "roleMatches": [
    { "role": "Role Name", "match": <number 0-100> }
  ],
  "summary": "Two sentence overall assessment.",
  "keywordGaps": ["keyword1", "keyword2"]
}`;

  const analyze = async () => {
    if (!resumeText) return;
    setStep("analyzing");
    let msgIdx = 0;
    setLoadingMsg(loadingMessages[0]);
    const interval = setInterval(() => {
      msgIdx = (msgIdx + 1) % loadingMessages.length;
      setLoadingMsg(loadingMessages[msgIdx]);
    }, 1800);

    try {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.REACT_APP_GROQ_API_KEY}`,
        },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            {
              role: "system",
              content: "You are a professional resume analyzer. Always respond with valid raw JSON only. No markdown, no code blocks, no extra text.",
            },
            {
              role: "user",
              content: `${buildPrompt(targetRole)}\n\nResume:\n${resumeText}`,
            },
          ],
          max_tokens: 1500,
          temperature: 0.3,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error?.message || "API request failed");
      }

      const data = await res.json();
      const text = data.choices[0].message.content;

      // Robustly extract JSON — handles markdown fences, extra text, smart quotes
      const extractJSON = (raw) => {
        // 1. Strip markdown code fences
        let cleaned = raw.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
        // 2. Replace smart/curly quotes with straight quotes
        cleaned = cleaned
          .replace(/[\u201C\u201D]/g, '"')
          .replace(/[\u2018\u2019]/g, "'");
        // 3. Try parsing the whole string first
        try { return JSON.parse(cleaned); } catch (_) {}
        // 4. Extract first {...} block and try that
        const match = cleaned.match(/\{[\s\S]*\}/);
        if (match) return JSON.parse(match[0]);
        throw new Error("No valid JSON found in response");
      };

      const json = extractJSON(text);
      setAnalysis(json);
      setStep("results");
    } catch (err) {
      console.error(err);
      setError(`Analysis failed: ${err.message}`);
      setStep("upload");
    } finally {
      clearInterval(interval);
    }
  };

  const reset = () => {
    setStep("upload"); setFile(null);
    setResumeText(""); setAnalysis(null); setError("");
  };

  const card = {
    background: "#fff", border: "1px solid #e5e7eb",
    borderRadius: 16, padding: "1.5rem",
  };
  const sectionTitle = {
    fontSize: 15, fontWeight: 600, color: "#111827",
    marginBottom: 14, display: "flex", alignItems: "center", gap: 8,
  };

  // ── Upload ─────────────────────────────────────────────────────────────────
  if (step === "upload") return (
    <div style={{ minHeight: "100vh", background: "#f9fafb", padding: "2rem 1rem" }}>
      <div style={{ maxWidth: 640, margin: "0 auto" }}>

        <div style={{ textAlign: "center", marginBottom: "2rem" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "#f0fdf4", border: "1px solid #bbf7d0",
            borderRadius: 12, padding: "6px 16px", marginBottom: 16,
          }}>
            <span style={{ fontSize: 13, fontWeight: 700, color: "#15803d" }}>
              ⚡ Powered by Groq · LLaMA 3
            </span>
          </div>
          <h1 style={{ fontSize: 30, fontWeight: 800, color: "#111827", margin: "0 0 8px" }}>
            AI Resume Analyzer
          </h1>
          <p style={{ fontSize: 15, color: "#6b7280", margin: 0 }}>
            Get ATS score, skill gaps & AI-powered suggestions in seconds
          </p>
        </div>

        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current.click()}
          style={{
            border: `2px dashed ${dragging ? "#10b981" : file ? "#10b981" : "#d1d5db"}`,
            borderRadius: 16, padding: "2.5rem",
            background: dragging ? "#f0fdf4" : file ? "#f0fdf4" : "#fff",
            cursor: "pointer", textAlign: "center", transition: "all 0.2s", marginBottom: 20,
          }}
        >
          <input ref={fileRef} type="file" accept=".txt,.doc,.docx"
            style={{ display: "none" }} onChange={(e) => handleFile(e.target.files[0])} />
          {file ? (
            <>
              <div style={{ fontSize: 36, marginBottom: 10 }}>✅</div>
              <p style={{ fontWeight: 700, color: "#065f46", margin: "0 0 4px", fontSize: 15 }}>{file.name}</p>
              <p style={{ color: "#6b7280", fontSize: 13, margin: 0 }}>
                {(file.size / 1024).toFixed(1)} KB · Click to change
              </p>
            </>
          ) : (
            <>
              <div style={{ fontSize: 40, marginBottom: 12 }}>📄</div>
              <p style={{ fontWeight: 700, color: "#111827", margin: "0 0 6px", fontSize: 15 }}>
                Drop your resume here
              </p>
              <p style={{ color: "#6b7280", fontSize: 13, margin: "0 0 14px" }}>TXT or DOCX · drag & drop or click</p>
              <span style={{
                background: "#10b981", color: "#fff", fontSize: 13, fontWeight: 700,
                padding: "8px 22px", borderRadius: 8, display: "inline-block",
              }}>Browse files</span>
            </>
          )}
        </div>

        {error && (
          <div style={{
            background: "#fee2e2", color: "#991b1b", borderRadius: 10,
            padding: "10px 14px", fontSize: 13, marginBottom: 16,
          }}>
            ⚠️ {error}
          </div>
        )}

        <div style={{ ...card, marginBottom: 20 }}>
          <p style={{ fontSize: 13, fontWeight: 700, color: "#6b7280", margin: "0 0 10px", letterSpacing: 0.5 }}>
            TARGET ROLE
          </p>
          <select value={targetRole} onChange={(e) => setTargetRole(e.target.value)}
            style={{
              width: "100%", padding: "10px 14px", fontSize: 15,
              border: "1px solid #d1d5db", borderRadius: 10,
              background: "#f9fafb", color: "#111827", cursor: "pointer",
            }}>
            {ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </div>

        <button onClick={analyze} disabled={!file} style={{
          width: "100%", padding: "14px",
          background: file ? "#10b981" : "#e5e7eb",
          color: file ? "#fff" : "#9ca3af",
          border: "none", borderRadius: 12, fontSize: 16, fontWeight: 700,
          cursor: file ? "pointer" : "not-allowed", transition: "all 0.2s",
        }}>
          ⚡ Analyze with Groq
        </button>

        <p style={{ textAlign: "center", fontSize: 12, color: "#9ca3af", marginTop: 14 }}>
          🔒 Resume sent directly to Groq API · Not stored anywhere
        </p>
      </div>
    </div>
  );

  // ── Analyzing ──────────────────────────────────────────────────────────────
  if (step === "analyzing") return (
    <div style={{
      minHeight: "100vh", background: "#f9fafb",
      display: "flex", alignItems: "center", justifyContent: "center",
    }}>
      <div style={{ textAlign: "center", padding: "2rem" }}>
        <div style={{
          width: 72, height: 72, borderRadius: "50%",
          background: "linear-gradient(135deg, #10b981, #059669)",
          display: "flex", alignItems: "center", justifyContent: "center",
          margin: "0 auto 24px", fontSize: 32,
          animation: "spin 1.5s linear infinite",
        }}>⚡</div>
        <style>{`@keyframes spin { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }`}</style>
        <h2 style={{ fontSize: 22, fontWeight: 700, color: "#111827", margin: "0 0 10px" }}>
          Groq is analyzing your resume
        </h2>
        <p style={{ color: "#6b7280", fontSize: 15, margin: "0 0 28px" }}>{loadingMsg}</p>
        <div style={{ height: 4, background: "#e5e7eb", borderRadius: 2, overflow: "hidden", width: 280, margin: "0 auto" }}>
          <div style={{
            height: "100%", width: "60%", background: "#10b981", borderRadius: 2,
            animation: "progress 1.8s ease-in-out infinite",
          }} />
        </div>
        <style>{`@keyframes progress { 0%{transform:translateX(-150%)} 100%{transform:translateX(280px)} }`}</style>
      </div>
    </div>
  );

  // ── Results ────────────────────────────────────────────────────────────────
  if (!analysis) return null;
  const a = analysis;

  return (
    <div style={{ minHeight: "100vh", background: "#f9fafb", padding: "2rem 1rem" }}>
      <div style={{ maxWidth: 700, margin: "0 auto" }}>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem" }}>
          <div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#111827", margin: "0 0 3px" }}>Analysis complete ✦</h2>
            <p style={{ fontSize: 13, color: "#6b7280", margin: 0 }}>
              Target: <strong>{targetRole}</strong> · {file?.name}
            </p>
          </div>
          <button onClick={reset} style={{
            fontSize: 13, padding: "8px 16px", borderRadius: 8,
            border: "1px solid #d1d5db", background: "#fff",
            cursor: "pointer", color: "#374151", fontWeight: 600,
          }}>↺ New analysis</button>
        </div>

        <div style={{ ...card, marginBottom: 16, borderLeft: "4px solid #10b981", borderRadius: 12 }}>
          <p style={{ margin: 0, fontSize: 14, color: "#374151", lineHeight: 1.8 }}>{a.summary}</p>
        </div>

        <div style={{ ...card, marginBottom: 16 }}>
          <p style={sectionTitle}>📊 Resume scores</p>
          <div style={{ display: "flex", justifyContent: "space-around", flexWrap: "wrap", gap: 16, marginBottom: 20 }}>
            <ScoreRing score={a.atsScore}          label="ATS Score"     />
            <ScoreRing score={a.overallScore}      label="Overall Score" />
            <ScoreRing score={a.scores.keywords}   label="Keywords"      />
            <ScoreRing score={a.scores.experience} label="Experience"    />
          </div>
          <div style={{ borderTop: "1px solid #f3f4f6", paddingTop: 16 }}>
            <ProgressBar label="Formatting"       value={a.scores.formatting} color="#6366f1" />
            <ProgressBar label="Skills Coverage"  value={a.scores.skills}     color="#10b981" />
            <ProgressBar label="Keyword Match"    value={a.scores.keywords}   color="#f59e0b" />
            <ProgressBar label="Experience Depth" value={a.scores.experience} color="#3b82f6" />
          </div>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 16 }}>
          <div style={card}>
            <p style={sectionTitle}>✅ Skills found</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {a.presentSkills.map((s) => <Badge key={s} color="green">{s}</Badge>)}
            </div>
          </div>
          <div style={card}>
            <p style={sectionTitle}>❌ Missing skills</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {a.missingSkills.map((s) => <Badge key={s} color="red">{s}</Badge>)}
            </div>
          </div>
        </div>

        <div style={{ ...card, marginBottom: 16 }}>
          <p style={sectionTitle}>🔍 ATS keyword gaps</p>
          <p style={{ fontSize: 13, color: "#6b7280", margin: "0 0 12px" }}>Add these to improve your ATS pass rate:</p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {a.keywordGaps.map((k) => <Badge key={k} color="amber">{k}</Badge>)}
          </div>
        </div>

        <div style={{ ...card, marginBottom: 16 }}>
          <p style={sectionTitle}>💡 Improvement suggestions</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {a.improvements.map((imp, i) => {
              const borderColor = imp.priority === "high" ? "#ef4444" : imp.priority === "medium" ? "#f59e0b" : "#10b981";
              const pill = imp.priority === "high"
                ? { bg: "#fee2e2", text: "#991b1b" }
                : imp.priority === "medium"
                ? { bg: "#fef3c7", text: "#92400e" }
                : { bg: "#d1fae5", text: "#065f46" };
              return (
                <div key={i} style={{ background: "#f9fafb", borderRadius: 10, padding: "12px 14px", borderLeft: `3px solid ${borderColor}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <span style={{
                      fontSize: 11, fontWeight: 800, padding: "2px 8px", borderRadius: 10,
                      background: pill.bg, color: pill.text, textTransform: "uppercase", letterSpacing: 0.5,
                    }}>{imp.priority}</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: "#111827" }}>{imp.title}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13, color: "#6b7280", lineHeight: 1.6 }}>{imp.detail}</p>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ ...card, marginBottom: 24 }}>
          <p style={sectionTitle}>💼 Best role matches</p>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {a.roleMatches.map((rm) => {
              const c2 = scoreColor(rm.match);
              return (
                <div key={rm.role} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <span style={{ fontSize: 14, color: "#111827", fontWeight: 600, minWidth: 160 }}>{rm.role}</span>
                  <div style={{ flex: 1, height: 8, background: "#f3f4f6", borderRadius: 4, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${rm.match}%`, background: c2.bar, borderRadius: 4 }} />
                  </div>
                  <span style={{ fontSize: 13, fontWeight: 700, color: c2.bar, minWidth: 38, textAlign: "right" }}>
                    {rm.match}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <button onClick={reset} style={{
          width: "100%", padding: "13px", background: "transparent", color: "#10b981",
          border: "2px solid #10b981", borderRadius: 12, fontSize: 15, fontWeight: 700, cursor: "pointer",
        }}>
          📄 Analyze another resume
        </button>
      </div>
    </div>
  );
}

export default App;