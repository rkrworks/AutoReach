"use client";

import { useMemo, useState } from "react";
import { Check, Clock, Copy, Layers, ShieldCheck } from "lucide-react";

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
    <section id="pacing" className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-emerald-400">
            Deliverability Engine
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Interactive Pacing Simulator
          </h2>
          <p className="mt-2 max-w-xl text-sm text-zinc-400">
            Model how AutoReach spaces sends with randomized anti-spam jitter. Strictly capped at 10 emails/day across SQLite and Redis.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-line bg-panel p-1">
          <button
            type="button"
            onClick={() => setMode("batch")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === "batch" ? "bg-emerald-500 text-obsidian" : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Batch Mode
          </button>
          <button
            type="button"
            onClick={() => setMode("drip")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              mode === "drip" ? "bg-emerald-500 text-obsidian" : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Hourly Drip
          </button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="surface-card space-y-5 p-5 lg:col-span-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Daily Quota Cap</span>
              <span className="font-mono text-emerald-300">{dailyLimit} / day</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={dailyLimit}
              onChange={(e) => setDailyLimit(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500"
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-400">Start Window (IST)</span>
              <span className="font-mono text-zinc-200">{formatClock(startHour * 60)}</span>
            </div>
            <input
              type="range"
              min={6}
              max={20}
              value={startHour}
              onChange={(e) => setStartHour(Number(e.target.value))}
              className="mt-2 w-full accent-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-zinc-400">Min Jitter (s)</label>
              <input
                type="number"
                min={10}
                max={600}
                value={minDelay}
                onChange={(e) => setMinDelay(Math.max(10, Math.min(600, Number(e.target.value) || 10)))}
                className="surface-input mt-1 font-mono"
              />
            </div>
            <div>
              <label className="text-xs text-zinc-400">Max Jitter (s)</label>
              <input
                type="number"
                min={minDelay}
                max={900}
                value={safeMax}
                onChange={(e) => setMaxDelay(Math.max(minDelay, Math.min(900, Number(e.target.value) || minDelay)))}
                className="surface-input mt-1 font-mono"
              />
            </div>
          </div>

          <div className="rounded-lg border border-line bg-obsidian p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] text-zinc-400">.env pacing snippet</span>
              <button
                type="button"
                onClick={copyEnv}
                className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300"
              >
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
            </div>
            <pre className="font-mono text-xs leading-relaxed text-zinc-300">{envSnippet}</pre>
          </div>
        </div>

        <div className="surface-card flex flex-col justify-between p-5 lg:col-span-8">
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg border border-line bg-obsidian/70 p-3">
              <p className="text-[11px] text-zinc-500">Total Window</p>
              <p className="mt-1 font-mono text-lg font-semibold text-white">{totalDurationLabel}</p>
            </div>
            <div className="rounded-lg border border-line bg-obsidian/70 p-3">
              <p className="text-[11px] text-zinc-500">Finish Time</p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-400">
                {slots[slots.length - 1]?.clockLabel || "--:--"}
              </p>
            </div>
            <div className="rounded-lg border border-line bg-obsidian/70 p-3">
              <p className="text-[11px] text-zinc-500">Safety Profile</p>
              <p className="mt-1 inline-flex items-center gap-1 font-mono text-sm font-semibold text-emerald-300">
                <ShieldCheck className="h-4 w-4" />
                {mode === "drip" ? "Stealth" : "Balanced"}
              </p>
            </div>
          </div>

          <div className="my-8">
            <div className="mb-2 flex justify-between font-mono text-[11px] text-zinc-500">
              <span>{slots[0]?.clockLabel}</span>
              <span>{mode === "drip" ? "Hourly systemd / jittered slots" : "Single batch w/ anti-spam jitter"}</span>
              <span>{slots[slots.length - 1]?.clockLabel}</span>
            </div>
            <div className="relative h-24 rounded-lg border border-line bg-obsidian px-4">
              <div className="absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-line" />
              {slots.map((slot) => (
                <div
                  key={slot.index}
                  className="group absolute top-1/2 -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `calc(16px + ${slot.pct * 0.92}%)` }}
                >
                  <div className="h-4 w-4 rounded-full border-2 border-emerald-400 bg-obsidian shadow-[0_0_12px_rgba(16,185,129,0.5)] transition group-hover:scale-125" />
                  <span className="absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-zinc-300">
                    #{slot.index}
                  </span>
                  <span className="absolute left-1/2 top-6 -translate-x-1/2 whitespace-nowrap font-mono text-[10px] text-zinc-500">
                    {slot.clockLabel}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {slots.slice(0, 10).map((slot) => (
              <div
                key={slot.index}
                className="flex items-center justify-between rounded-md border border-line/80 bg-obsidian/60 px-2.5 py-1.5 font-mono text-[11px]"
              >
                <span className="text-zinc-400">#{slot.index}</span>
                <span className="text-zinc-100">{slot.clockLabel}</span>
                <span className="text-emerald-400/80">
                  {slot.index === 1 ? "0s" : `+${slot.jitterSec}s`}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
