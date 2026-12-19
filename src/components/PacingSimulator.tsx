"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";

type Mode = "batch" | "drip";

interface Slot {
  index: number;
  minuteFromStart: number;
  clockLabel: string;
  jitterSec: number;
  pct: number;
}

function deterministicJitter(idx: number, min: number, max: number): number {
  const spread = Math.max(0, max - min);
  const ratio = ((idx * 37 + 13) % 17) / 16;
  return Math.round(min + ratio * spread);
}

function formatClock(totalMinutes: number): string {
  const m = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  const mm = m % 60;
  return `${String(h).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

export function PacingSimulator() {
  const [mode, setMode] = useState<Mode>("drip");
  const [dailyLimit, setDailyLimit] = useState(10);
  const [minDelay, setMinDelay] = useState(90);
  const [maxDelay, setMaxDelay] = useState(180);
  const [startHour, setStartHour] = useState(10);
  const [copied, setCopied] = useState(false);

  const safeMax = Math.max(minDelay, maxDelay);

  const slots = useMemo<Slot[]>(() => {
    const out: Slot[] = [];
    let elapsedMin = 0;
    for (let i = 0; i < dailyLimit; i += 1) {
      const jitter = i === 0 ? 0 : deterministicJitter(i, minDelay, safeMax);
      if (i > 0) {
        elapsedMin += mode === "drip" ? 60 + jitter / 60 : jitter / 60;
      }
      out.push({
        index: i + 1,
        minuteFromStart: elapsedMin,
        clockLabel: formatClock(startHour * 60 + elapsedMin),
        jitterSec: jitter,
        pct: 0,
      });
    }
    const maxMin = Math.max(1, out[out.length - 1]?.minuteFromStart || 1);
    return out.map((s) => ({
      ...s,
      pct: out.length === 1 ? 0 : (s.minuteFromStart / maxMin) * 100,
    }));
  }, [dailyLimit, minDelay, safeMax, mode, startHour]);

  const totalDurationLabel = useMemo(() => {
    const last = slots[slots.length - 1]?.minuteFromStart || 0;
    if (last < 60) return `${Math.round(last)}m`;
    const h = Math.floor(last / 60);
    const m = Math.round(last % 60);
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  }, [slots]);

  const envSnippet = `DAILY_LIMIT=${dailyLimit}\nBATCH_SIZE=${mode === "batch" ? dailyLimit : 1}\nMIN_DELAY_SEC=${minDelay}\nMAX_DELAY_SEC=${safeMax}`;

  async function copyEnv() {
    await navigator.clipboard.writeText(envSnippet);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="section" id="pacing" aria-labelledby="pacing-h" style={{ ["--h" as string]: 1 }}>
      <div className="wrap">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "flex-end",
            justifyContent: "space-between",
            gap: 16,
            marginBottom: 32,
          }}
        >
          <div>
            <h2 id="pacing-h">
              Space sends with jitter. <span className="muted">Capped at 10 emails a day.</span>
            </h2>
            <p style={{ margin: "12px 0 0", color: "var(--muted)", maxWidth: "56ch" }}>
              Compare single-window batch delivery against hourly drip slots before editing your Fedora config.
            </p>
          </div>

          <div className="ar-seg" role="group" aria-label="Pacing mode">
            <button
              type="button"
              className={mode === "batch" ? "is-active" : ""}
              onClick={() => setMode("batch")}
            >
              Batch mode
            </button>
            <button
              type="button"
              className={mode === "drip" ? "is-active" : ""}
              onClick={() => setMode("drip")}
            >
              Hourly drip
            </button>
          </div>
        </div>

        <div className="ar-tool-grid">
          <div className="ar-panel" style={{ display: "grid", gap: 18, alignContent: "start" }}>
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                <label htmlFor="ar-cap" className="ar-field-label" style={{ marginBottom: 0 }}>
                  Daily quota cap
                </label>
                <span className="ar-mono" style={{ color: "var(--accent)" }}>
                  {dailyLimit} / day
                </span>
              </div>
              <input
                id="ar-cap"
                type="range"
                min={1}
                max={10}
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
                style={{ width: "100%", marginTop: 8, accentColor: "#5ab9fc" }}
              />
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
                <label htmlFor="ar-start" className="ar-field-label" style={{ marginBottom: 0 }}>
                  Start window (IST)
                </label>
                <span className="ar-mono" style={{ color: "var(--ink)" }}>
                  {formatClock(startHour * 60)}
                </span>
              </div>
              <input
                id="ar-start"
                type="range"
                min={6}
                max={20}
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                style={{ width: "100%", marginTop: 8, accentColor: "#5ab9fc" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <div>
                <label htmlFor="ar-min-j" className="ar-field-label">
                  Min jitter (s)
                </label>
                <input
                  id="ar-min-j"
                  type="number"
                  min={10}
                  max={600}
                  value={minDelay}
                  onChange={(e) =>
                    setMinDelay(Math.max(10, Math.min(600, Number(e.target.value) || 10)))
                  }
                  className="ar-input ar-mono"
                />
              </div>
              <div>
                <label htmlFor="ar-max-j" className="ar-field-label">
                  Max jitter (s)
                </label>
                <input
                  id="ar-max-j"
                  type="number"
                  min={minDelay}
                  max={900}
                  value={safeMax}
                  onChange={(e) =>
                    setMaxDelay(Math.max(minDelay, Math.min(900, Number(e.target.value) || minDelay)))
                  }
                  className="ar-input ar-mono"
                />
              </div>
            </div>

            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 8,
                }}
              >
                <span className="ar-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
                  .env pacing block
                </span>
                <button
                  type="button"
                  onClick={() => void copyEnv()}
                  className="btn btn--secondary"
                  style={{ minHeight: 36, height: 36, padding: "0 12px", fontSize: 13 }}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  {copied ? "Copied" : "Copy snippet"}
                </button>
              </div>
              <pre className="ar-code" style={{ padding: "12px 14px" }}>
                {envSnippet}
              </pre>
            </div>
          </div>

          <div
            className="ar-panel"
            style={{ display: "flex", flexDirection: "column", justifyContent: "space-between" }}
          >
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 16 }}>
              <div>
                <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Total window</p>
                <p className="ar-mono" style={{ margin: "4px 0 0", fontSize: 22, color: "var(--ink)" }}>
                  {totalDurationLabel}
                </p>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Finish time</p>
                <p className="ar-mono" style={{ margin: "4px 0 0", fontSize: 22, color: "var(--accent)" }}>
                  {slots[slots.length - 1]?.clockLabel || "--:--"}
                </p>
              </div>
              <div>
                <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Pacing mode</p>
                <p className="ar-mono" style={{ margin: "4px 0 0", fontSize: 22, color: "var(--ink)" }}>
                  {mode === "drip" ? "Drip" : "Batch"}
                </p>
              </div>
            </div>

            <div className="ar-timeline" role="img" aria-label="24-hour dispatch schedule timeline">
              <div className="ar-timeline__rail" />
              {slots.map((slot) => (
                <div
                  key={slot.index}
                  className="ar-slot-node"
                  style={{ left: `calc(28px + ${slot.pct * 0.9}%)` }}
                >
                  <span className="ar-slot-idx">#{slot.index}</span>
                  <div className="ar-slot-dot" />
                  <span className="ar-slot-time">
                    {slot.index === 1 || slot.index === slots.length || slots.length <= 5
                      ? slot.clockLabel
                      : ""}
                  </span>
                </div>
              ))}
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(136px, 1fr))",
                gap: 8,
              }}
            >
              {slots.map((slot) => (
                <div
                  key={slot.index}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "8px 10px",
                    borderRadius: 8,
                    border: "1px solid var(--line)",
                    background: "var(--bg)",
                    fontFamily: "var(--font-mono)",
                    fontSize: 13,
                  }}
                >
                  <span style={{ color: "var(--muted)" }}>#{slot.index}</span>
                  <span style={{ color: "var(--ink)" }}>{slot.clockLabel}</span>
                  <span style={{ color: "var(--accent)" }}>
                    {slot.index === 1 ? "0s" : `+${slot.jitterSec}s`}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
