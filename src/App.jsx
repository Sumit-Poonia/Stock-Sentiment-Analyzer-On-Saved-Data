import { useState, useRef, useMemo, useEffect } from "react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine, BarChart, Bar, Legend, Cell,
} from "recharts";
import dashboard from "./dashboard_data.json";

// ── Design tokens ───────────────────────────────────────────────
const INK      = "#0B0E11";
const PANEL    = "#12161B";
const PANEL_2  = "#181D24";
const HAIRLINE = "#262C34";
const PAPER    = "#EDEAE2";
const PAPER_DIM = "#8B9199";
const UP       = "#33C481";
const DOWN     = "#FF5C5C";
const AMBER    = "#E8A33D";
const SIGNAL   = "#7C8CFF";

const FONT_DISPLAY = "'Fraunces', Georgia, serif";
const FONT_BODY    = "'Inter', -apple-system, sans-serif";
const FONT_MONO    = "'IBM Plex Mono', 'DM Mono', monospace";

const verdictColor = (v) => (v === "Bullish" ? UP : v === "Bearish" ? DOWN : PAPER_DIM);

function Glyph({ verdict, size = 8 }) {
  return (
    <span style={{
      display: "inline-block", width: size, height: size, borderRadius: "50%",
      background: verdictColor(verdict), flexShrink: 0,
    }} />
  );
}

function StatBlock({ eyebrow, value, sub, color }) {
  return (
    <div style={{ padding: "16px 20px", borderRight: `1px solid ${HAIRLINE}`, flex: 1, minWidth: 150 }}>
      <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, textTransform: "uppercase", letterSpacing: 1.4 }}>{eyebrow}</p>
      <p style={{ margin: "8px 0 2px", fontFamily: FONT_DISPLAY, fontSize: 27, fontWeight: 600, color: color || PAPER, lineHeight: 1 }}>{value}</p>
      {sub && <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 11.5, color: PAPER_DIM }}>{sub}</p>}
    </div>
  );
}

const TooltipCard = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: PANEL_2, border: `1px solid ${HAIRLINE}`, borderRadius: 4, padding: "10px 14px", fontFamily: FONT_MONO, fontSize: 12 }}>
      <p style={{ margin: "0 0 6px", color: PAPER_DIM }}>{label}</p>
      {payload.map((p) => (
        <p key={p.name} style={{ margin: "2px 0", color: p.color }}>
          {p.name}: <strong>{typeof p.value === "number" ? p.value.toFixed(3) : p.value}</strong>
        </p>
      ))}
    </div>
  );
};

function SectionLabel({ n, children }) {
  return (
    <div style={{ display: "flex", alignItems: "baseline", gap: 10, margin: "0 0 14px" }}>
      <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: AMBER, letterSpacing: 1 }}>{n}</span>
      <h3 style={{ margin: 0, fontFamily: FONT_BODY, fontSize: 14.5, fontWeight: 600, color: PAPER }}>{children}</h3>
    </div>
  );
}

const TABS = [
  { id: "overview", label: "Charts" },
  { id: "correlation", label: "Correlation" },
  { id: "ml", label: "ML Model" },
  { id: "news", label: "Articles" },
];

// ── Search bar, reused on both the landing screen and the results header ──
function SearchBar({ value, onChange, onSubmit, autoFocus, size = "large", placeholder }) {
  const large = size === "large";
  return (
    <form
      onSubmit={(e) => { e.preventDefault(); onSubmit(value); }}
      style={{ display: "flex", gap: 8, width: "100%" }}
    >
      <input
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value.toUpperCase())}
        placeholder={placeholder || "Enter ticker symbol, e.g. AAPL"}
        style={{
          flex: 1,
          background: PANEL,
          border: `1px solid ${HAIRLINE}`,
          borderRadius: 6,
          padding: large ? "14px 16px" : "9px 12px",
          fontFamily: FONT_MONO,
          fontSize: large ? 16 : 13,
          letterSpacing: 1,
          color: PAPER,
          outline: "none",
        }}
        onFocus={(e) => (e.target.style.borderColor = AMBER)}
        onBlur={(e) => (e.target.style.borderColor = HAIRLINE)}
      />
      <button
        type="submit"
        style={{
          background: AMBER,
          border: "none",
          borderRadius: 6,
          padding: large ? "14px 22px" : "9px 16px",
          fontFamily: FONT_MONO,
          fontWeight: 600,
          fontSize: large ? 14 : 12.5,
          color: INK,
          cursor: "pointer",
          letterSpacing: 0.5,
          whiteSpace: "nowrap",
        }}
      >
        {large ? "Analyze →" : "Search"}
      </button>
    </form>
  );
}

export default function App() {
  const symbols = dashboard.symbols;
  const [query, setQuery] = useState("");
  const [symbol, setSymbol] = useState(null);      // currently displayed ticker, null = no results yet
  const [status, setStatus] = useState("idle");    // idle | loading | error
  const [errorSym, setErrorSym] = useState("");
  const [tab, setTab] = useState("overview");
  const timerRef = useRef(null);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const runSearch = (raw) => {
    const sym = raw.trim().toUpperCase();
    if (!sym) return;
    setStatus("loading");
    clearTimeout(timerRef.current);
    // brief, honest delay — this is reading a precomputed model result, not calling
    // a live API, but a beat here reads as "running the analysis" rather than a snap-cut
    timerRef.current = setTimeout(() => {
      if (dashboard.data[sym]) {
        setSymbol(sym);
        setTab("overview");
        setStatus("idle");
      } else {
        setErrorSym(sym);
        setStatus("error");
      }
    }, 550);
  };

  const data = symbol ? dashboard.data[symbol] : null;
  const ss = data?.stock_summary;
  const changeColor = ss?.change >= 0 ? UP : DOWN;

  const fiData = useMemo(() => {
    if (!data?.ml) return [];
    const labels = { compound: "Compound", positive: "Positive", negative: "Negative", neutral: "Neutral", change_pct: "Price Δ%" };
    return Object.entries(data.ml.feature_importance).map(([k, v]) => ({
      feature: labels[k] || k, importance: +(v * 100).toFixed(1),
    }));
  }, [data]);

  // ── Landing screen: nothing loaded yet, just the search ──
  if (!data) {
    return (
      <div style={{ background: INK, minHeight: "100%", fontFamily: FONT_BODY, color: PAPER, display: "flex", alignItems: "center", justifyContent: "center", padding: 24 }}>
        <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
        <div style={{ maxWidth: 480, width: "100%", textAlign: "center" }}>
          <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 11, color: AMBER, letterSpacing: 2, textTransform: "uppercase" }}>
            Offline-Trained Research Desk
          </p>
          <h1 style={{ margin: "8px 0 12px", fontFamily: FONT_DISPLAY, fontSize: 32, fontWeight: 600, letterSpacing: -0.3 }}>
            Sentiment &amp; Price Terminal
          </h1>
          <p style={{ margin: "0 0 28px", fontSize: 14, color: PAPER_DIM, lineHeight: 1.5 }}>
            Type a ticker to run the trained model against it. Nothing loads until you ask for it.
          </p>

          <SearchBar value={query} onChange={setQuery} onSubmit={runSearch} autoFocus size="large" />

          {status === "loading" && (
            <p style={{ marginTop: 16, fontFamily: FONT_MONO, fontSize: 12.5, color: PAPER_DIM }}>
              Running sentiment + price model for {query || "…"}
            </p>
          )}
          {status === "error" && (
            <p style={{ marginTop: 16, fontFamily: FONT_MONO, fontSize: 12.5, color: DOWN }}>
              "{errorSym}" wasn't part of the training set.
            </p>
          )}

          <div style={{ marginTop: 28, paddingTop: 22, borderTop: `1px solid ${HAIRLINE}` }}>
            <p style={{ margin: "0 0 10px", fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, letterSpacing: 1, textTransform: "uppercase" }}>
              Trained tickers
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {symbols.map((s) => (
                <button
                  key={s}
                  onClick={() => { setQuery(s); runSearch(s); }}
                  style={{
                    display: "flex", alignItems: "center", gap: 6,
                    background: PANEL, border: `1px solid ${HAIRLINE}`, borderRadius: 20,
                    padding: "6px 14px", cursor: "pointer",
                    fontFamily: FONT_MONO, fontSize: 12.5, color: PAPER,
                  }}
                >
                  <Glyph verdict={dashboard.data[s].verdict} size={6} />
                  {s}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Results screen ──
  return (
    <div style={{ background: INK, minHeight: "100%", fontFamily: FONT_BODY, color: PAPER }}>
      <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600&family=Inter:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500;600&display=swap" rel="stylesheet" />

      {/* Compact header with a search bar to look up another ticker */}
      <div style={{ borderBottom: `1px solid ${HAIRLINE}`, background: PANEL }}>
        <div style={{ maxWidth: 900, margin: "0 auto", padding: "14px 24px", display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
          <button
            onClick={() => { setSymbol(null); setQuery(""); setStatus("idle"); }}
            style={{ background: "none", border: "none", color: PAPER_DIM, fontFamily: FONT_MONO, fontSize: 12.5, cursor: "pointer", padding: 0 }}
          >
            ← new search
          </button>
          <div style={{ flex: 1, minWidth: 220, maxWidth: 340 }}>
            <SearchBar value={query} onChange={setQuery} onSubmit={runSearch} size="small" placeholder="Look up another ticker…" />
          </div>
          {status === "error" && (
            <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: DOWN }}>"{errorSym}" not in training set</span>
          )}
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "24px" }}>
        {/* Company header */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 600 }}>
            {data.symbol}
            <span style={{ fontFamily: FONT_BODY, fontSize: 14, fontWeight: 400, color: PAPER_DIM, marginLeft: 12 }}>
              {data.company}
            </span>
          </h2>
          <span style={{
            fontFamily: FONT_MONO, fontSize: 12, padding: "5px 12px", borderRadius: 20,
            border: `1px solid ${verdictColor(data.verdict)}55`, color: verdictColor(data.verdict),
          }}>
            {data.verdict === "Bullish" ? "▲" : data.verdict === "Bearish" ? "▼" : "◆"} {data.verdict}
          </span>
        </div>

        {/* Stat strip */}
        <div style={{ display: "flex", flexWrap: "wrap", border: `1px solid ${HAIRLINE}`, borderRadius: 6, marginBottom: 24, background: PANEL }}>
          <StatBlock eyebrow="Sentiment" value={data.overall_compound.toFixed(3)} sub="avg compound" color={verdictColor(data.verdict)} />
          <StatBlock eyebrow="Articles" value={data.total_articles} sub={`last ${data.chart_days}d window`} />
          {ss && <>
            <StatBlock eyebrow="Last Close" value={`$${ss.latest_close}`} sub={`${ss.change >= 0 ? "+" : ""}${ss.change} (${ss.change_pct}%)`} color={changeColor} />
            <StatBlock eyebrow="Range" value={`$${ss.low_90d}`} sub={`↑ $${ss.high_90d}`} />
          </>}
        </div>

        {/* Tabs */}
        <div style={{ display: "flex", gap: 2, marginBottom: 22, borderBottom: `1px solid ${HAIRLINE}` }}>
          {TABS.map((t) => (
            <button key={t.id} onClick={() => setTab(t.id)} style={{
              padding: "9px 18px", border: "none", background: "transparent",
              fontFamily: FONT_MONO, fontSize: 12.5, letterSpacing: 0.4,
              color: tab === t.id ? PAPER : PAPER_DIM,
              borderBottom: tab === t.id ? `2px solid ${AMBER}` : "2px solid transparent",
              cursor: "pointer", textTransform: "uppercase",
            }}>
              {t.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <>
            <div style={{ marginBottom: 32 }}>
              <SectionLabel n="01">Daily Sentiment Score</SectionLabel>
              <ResponsiveContainer width="100%" height={190}>
                <BarChart data={data.timeline} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke={HAIRLINE} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={{ stroke: HAIRLINE }} />
                  <YAxis domain={[-1, 1]} tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={false} />
                  <Tooltip content={<TooltipCard />} />
                  <ReferenceLine y={0} stroke={HAIRLINE} />
                  <Bar dataKey="compound" name="Compound" radius={[2, 2, 0, 0]}>
                    {data.timeline.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.compound >= 0 ? UP : DOWN} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {data.timeline.some((d) => d.close !== null) && (
              <div style={{ marginBottom: 32 }}>
                <SectionLabel n="02">Sentiment vs Close Price</SectionLabel>
                <ResponsiveContainer width="100%" height={210}>
                  <LineChart data={data.timeline.filter((d) => d.close !== null)} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke={HAIRLINE} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={{ stroke: HAIRLINE }} />
                    <YAxis yAxisId="left" tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <YAxis yAxisId="right" orientation="right" domain={[-1, 1]} tick={{ fontSize: 10, fill: SIGNAL, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <Tooltip content={<TooltipCard />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontFamily: FONT_MONO }} />
                    <Line yAxisId="left" type="monotone" dataKey="close" name="Close" stroke={PAPER} strokeWidth={1.75} dot={false} />
                    <Line yAxisId="right" type="monotone" dataKey="compound" name="Sentiment" stroke={SIGNAL} strokeWidth={1.75} dot={false} strokeDasharray="4 3" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}

            <div>
              <SectionLabel n="03">Positive vs Negative Breakdown</SectionLabel>
              <ResponsiveContainer width="100%" height={170}>
                <BarChart data={data.timeline} margin={{ left: -20 }}>
                  <CartesianGrid strokeDasharray="2 4" stroke={HAIRLINE} vertical={false} />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={{ stroke: HAIRLINE }} />
                  <YAxis tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                  <Tooltip content={<TooltipCard />} />
                  <Legend wrapperStyle={{ fontSize: 11, fontFamily: FONT_MONO }} />
                  <Bar dataKey="positive" name="Positive" fill={UP} radius={[2, 2, 0, 0]} />
                  <Bar dataKey="negative" name="Negative" fill={DOWN} radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}

        {tab === "correlation" && (
          <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
            {["same_day", "next_day"].map((key) => {
              const d = data.correlation[key];
              const title = key === "same_day" ? "Same-Day Correlation" : "Next-Day Correlation";
              return (
                <div key={key} style={{ flex: 1, minWidth: 260, border: `1px solid ${HAIRLINE}`, borderRadius: 6, padding: 18, background: PANEL }}>
                  <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, textTransform: "uppercase", letterSpacing: 1.2 }}>{title}</p>
                  {!d ? (
                    <p style={{ margin: "10px 0 0", fontSize: 13, color: PAPER_DIM }}>Not enough overlapping data points.</p>
                  ) : (
                    <>
                      <div style={{ display: "flex", alignItems: "baseline", gap: 8, margin: "10px 0 6px" }}>
                        <span style={{ fontFamily: FONT_DISPLAY, fontSize: 30, fontWeight: 600, color: d.r > 0.15 ? UP : d.r < -0.15 ? DOWN : PAPER_DIM }}>
                          {d.r > 0 ? "+" : ""}{d.r}
                        </span>
                        <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PAPER_DIM }}>Pearson r</span>
                      </div>
                      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10 }}>
                        <span style={{ fontFamily: FONT_MONO, fontSize: 11, background: PANEL_2, padding: "2px 8px", borderRadius: 4, color: PAPER_DIM }}>R² {d.r_squared}</span>
                        <span style={{ fontFamily: FONT_MONO, fontSize: 11, background: PANEL_2, padding: "2px 8px", borderRadius: 4, color: PAPER_DIM }}>{d.strength}</span>
                        <span style={{
                          fontFamily: FONT_MONO, fontSize: 11, padding: "2px 8px", borderRadius: 4,
                          background: d.significant ? `${UP}22` : PANEL_2, color: d.significant ? UP : PAPER_DIM,
                        }}>{d.significant ? "significant" : "not significant"}</span>
                      </div>
                      <p style={{ margin: 0, fontSize: 12.5, color: PAPER_DIM, lineHeight: 1.5 }}>{d.interpretation}</p>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {tab === "ml" && (
          !data.ml ? (
            <p style={{ color: PAPER_DIM, fontSize: 14 }}>Not enough overlapping history to train a model for this symbol.</p>
          ) : (() => {
            const { lr, rf } = data.ml;
            const predHistory = data.ml.prediction_history.slice(-20);
            return (
              <>
                <p style={{ margin: "0 0 20px", fontSize: 12.5, color: PAPER_DIM, fontFamily: FONT_MONO }}>
                  trained on {data.ml.n_samples} days of full historical sentiment + price data for {data.symbol}
                </p>

                <SectionLabel n="01">Tomorrow's Prediction</SectionLabel>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
                  {[
                    { label: "Logistic Regression", pred: lr.next_day_pred, prob: lr.next_day_prob, acc: lr.cv_accuracy },
                    { label: "Random Forest", pred: rf.next_day_pred, prob: rf.next_day_prob, acc: rf.cv_accuracy },
                  ].map((m) => {
                    const isUp = m.pred.includes("Up");
                    const isBest = m.label === data.ml.best_model;
                    return (
                      <div key={m.label} style={{
                        flex: 1, minWidth: 190, borderRadius: 6, padding: 16,
                        background: PANEL, border: `1px solid ${isBest ? (isUp ? UP : DOWN) : HAIRLINE}`,
                      }}>
                        <p style={{ margin: "0 0 6px", fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, textTransform: "uppercase", letterSpacing: 1 }}>
                          {m.label} {isBest && "· best"}
                        </p>
                        <p style={{ margin: "0 0 4px", fontFamily: FONT_DISPLAY, fontSize: 26, fontWeight: 600, color: isUp ? UP : DOWN }}>
                          {m.pred}
                        </p>
                        <p style={{ margin: 0, fontFamily: FONT_MONO, fontSize: 12, color: PAPER_DIM }}>
                          conf {m.prob}% · cv acc {(m.acc * 100).toFixed(1)}%
                        </p>
                      </div>
                    );
                  })}
                </div>

                <SectionLabel n="02">Cross-Validation Accuracy (5-Fold)</SectionLabel>
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginBottom: 28 }}>
                  {[
                    { label: "Logistic Regression", scores: lr.cv_scores, mean: lr.cv_accuracy, std: lr.cv_std },
                    { label: "Random Forest", scores: rf.cv_scores, mean: rf.cv_accuracy, std: rf.cv_std },
                  ].map((m) => (
                    <div key={m.label} style={{ flex: 1, minWidth: 190, background: PANEL, border: `1px solid ${HAIRLINE}`, borderRadius: 6, padding: "14px 16px" }}>
                      <p style={{ margin: "0 0 6px", fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, textTransform: "uppercase", letterSpacing: 1 }}>{m.label}</p>
                      <p style={{ margin: "0 0 4px", fontFamily: FONT_DISPLAY, fontSize: 22, fontWeight: 600, color: SIGNAL }}>{(m.mean * 100).toFixed(1)}%</p>
                      <p style={{ margin: "0 0 8px", fontFamily: FONT_MONO, fontSize: 11.5, color: PAPER_DIM }}>± {(m.std * 100).toFixed(1)}%</p>
                      <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                        {m.scores.map((s, i) => (
                          <span key={i} style={{ fontFamily: FONT_MONO, fontSize: 10.5, padding: "2px 6px", borderRadius: 3, background: PANEL_2, color: PAPER_DIM }}>
                            f{i + 1} {(s * 100).toFixed(0)}%
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <SectionLabel n="03">Feature Importance (Random Forest)</SectionLabel>
                <ResponsiveContainer width="100%" height={160} style={{ marginBottom: 28 }}>
                  <BarChart data={fiData} layout="vertical" margin={{ left: 60 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke={HAIRLINE} horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 10, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} unit="%" />
                    <YAxis type="category" dataKey="feature" tick={{ fontSize: 10.5, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={false} width={90} />
                    <Tooltip formatter={(v) => [`${v}%`, "Importance"]} contentStyle={{ background: PANEL_2, border: `1px solid ${HAIRLINE}` }} />
                    <Bar dataKey="importance" name="Importance %" fill={SIGNAL} radius={[0, 3, 3, 0]} />
                  </BarChart>
                </ResponsiveContainer>

                <SectionLabel n="04">Prediction vs Actual (Last 20 Days)</SectionLabel>
                <p style={{ margin: "-8px 0 12px", fontFamily: FONT_MONO, fontSize: 11.5, color: PAPER_DIM }}>1 = up · 0 = down</p>
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={predHistory} margin={{ left: -20 }}>
                    <CartesianGrid strokeDasharray="2 4" stroke={HAIRLINE} vertical={false} />
                    <XAxis dataKey="date" tick={{ fontSize: 9.5, fill: PAPER_DIM, fontFamily: FONT_MONO }} tickLine={false} axisLine={{ stroke: HAIRLINE }} />
                    <YAxis domain={[-0.1, 1.1]} ticks={[0, 1]} tick={{ fontSize: 10.5, fill: PAPER_DIM, fontFamily: FONT_MONO }} axisLine={false} tickLine={false} />
                    <Tooltip content={<TooltipCard />} />
                    <Legend wrapperStyle={{ fontSize: 11, fontFamily: FONT_MONO }} />
                    <Line type="stepAfter" dataKey="actual" name="Actual" stroke={PAPER} strokeWidth={1.75} dot={{ r: 2.5 }} />
                    <Line type="stepAfter" dataKey="lr_pred" name="LR" stroke={SIGNAL} strokeWidth={1.5} dot={false} strokeDasharray="4 3" />
                    <Line type="stepAfter" dataKey="rf_pred" name="RF" stroke={UP} strokeWidth={1.5} dot={false} strokeDasharray="2 2" />
                  </LineChart>
                </ResponsiveContainer>
              </>
            );
          })()
        )}

        {tab === "news" && (
          <div>
            {data.recent_articles.map((a, i) => (
              <div key={i} style={{ display: "flex", gap: 12, padding: "12px 0", borderBottom: `1px solid ${HAIRLINE}` }}>
                <Glyph verdict={a.sentiment} size={7} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 13.5, fontWeight: 500, color: PAPER, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {a.title}
                  </p>
                  <p style={{ margin: "3px 0 0", fontFamily: FONT_MONO, fontSize: 11, color: PAPER_DIM }}>
                    {a.source} · {a.date}
                  </p>
                </div>
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: verdictColor(a.sentiment), flexShrink: 0 }}>
                  {a.compound > 0 ? "+" : ""}{a.compound.toFixed(3)}
                </span>
              </div>
            ))}
          </div>
        )}

        <p style={{ marginTop: 40, fontFamily: FONT_MONO, fontSize: 10.5, color: PAPER_DIM, textAlign: "center", letterSpacing: 0.5 }}>
          MODEL TRAINED OFFLINE ON HISTORICAL CSV DATA · NO LIVE API CALLS · EDUCATIONAL USE ONLY
        </p>
      </div>
    </div>
  );
}
