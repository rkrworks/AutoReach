import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { HeroWindow } from "@/components/HeroWindow";
import { PacingSimulator } from "@/components/PacingSimulator";
import { FedoraInstallGen } from "@/components/FedoraInstallGen";
import { TasteRuntime } from "@/components/TasteRuntime";

const DIAGRAM_SPEC = JSON.stringify({
  layout: "lanes",
  alt: "CSV leads enter AutoReach, which deduplicates in SQLite or Redis, runs spam checks, and dispatches through Gmail SMTP",
  ground: "dots",
  input: { label: "contacts.csv", icon: "ui:file-spreadsheet", sub: "Leads queue" },
  core: { label: "AutoReach", icon: "ui:terminal" },
  lanes: [
    { label: "Deduplicated", icon: "sqlite", done: true, sub: "SQLite / Redis" },
    { label: "Spam checked", icon: "ui:shield-check", done: true, sub: "Score linter" },
    { label: "Dispatched", icon: "gmail", done: true, sub: "Max 10 / day" },
  ],
});

export default function HomePage() {
  return (
    <>
      {/*
        type: software
        deal: hero centred, nav nav-centre, close close-word, footer footer-dark, rhythm space, buttons pill, mark dots, palette blue-black-cornflower, type instrument, ground sage, effect grain-gradient
        moments: counter-rolls (#architecture), pinned-chapters (#workflow)
      */}
      <Navbar active="home" />

      <main id="top">
        {/* Screen 1: Centred hero with live AutoReach command window over grain-gradient */}
        <section className="hero hero--centred" data-enter="" aria-labelledby="hero-h">
          <div className="wrap">
            <div className="hero-text">
              <div className="hero__c">
                <a className="pill" href="#setup">
                  <span>AutoReach 2.0</span>
                  <span className="muted">Fedora daemon + Vercel Cron</span>
                </a>
                <h1 id="hero-h">
                  Outreach with hard daily caps
                </h1>
                <p className="hero__lead">
                  A zero-dependency Fedora systemd agent and Next.js command center. Capped at 10 emails a day with anti-spam jitter.
                </p>
                <div className="btn-row">
                  <Link className="btn btn--primary" href="/dashboard">
                    Open Command Center
                  </Link>
                  <a className="btn btn--secondary" href="#pacing">
                    See pacing
                  </a>
                </div>
              </div>
              <HeroWindow />
            </div>
          </div>
        </section>

        {/* Screen 2: Counter-rolls facts + pulsing lanes diagram + real full-color stack icons */}
        <section
          className="section"
          id="architecture"
          aria-labelledby="arch-h"
          style={{ ["--h" as string]: 1 }}
        >
          <div className="wrap">
            <div style={{ marginBottom: 32 }}>
              <h2 id="arch-h">
                Two runtimes, one daily cap.{" "}
                <span className="muted">Local SQLite or cloud Redis.</span>
              </h2>
              <p style={{ margin: "12px 0 0", color: "var(--muted)", maxWidth: "58ch" }}>
                Run the Python agent on your Linux laptop, or trigger daily batches from Vercel Cron at 04:30 UTC (10:00 AM IST).
              </p>
            </div>

            <div className="ar-stats" data-moment="counter-rolls" data-moment-opts='{"duration":700,"stagger":60}'>
              <div className="ar-stat-item">
                <p className="t-stat">10</p>
                <p className="ar-stat-label">emails per day hard cap</p>
              </div>
              <div className="ar-stat-item">
                <p className="t-stat">0</p>
                <p className="ar-stat-label">external Python packages</p>
              </div>
              <div className="ar-stat-item">
                <p className="t-stat">3</p>
                <p className="ar-stat-label">storage adapters supported</p>
              </div>
              <div className="ar-stat-item">
                <p className="t-stat">8765</p>
                <p className="ar-stat-label">local HTTP bridge port</p>
              </div>
            </div>

            <div className="panel ar-dg-panel" style={{ ["--p-h" as string]: "320px" }}>
              <div
                className="dg"
                data-diagram={DIAGRAM_SPEC}
                data-icon-base="/assets/icons"
              />
            </div>

            <div className="ar-stack-strip" aria-label="Supported stack">
              <span className="ar-stack-chip">
                <img className="ic ic-24" src="/assets/icons/fedora.svg" alt="Fedora" width="24" height="24" />
                Fedora
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24" src="/assets/icons/python.svg" alt="Python" width="24" height="24" />
                Python
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24 ic-wide" src="/assets/icons/sqlite.svg" alt="SQLite" width="44" height="20" style={{ background: "#e9edf3", borderRadius: 4, padding: "2px 4px" }} />
                SQLite
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24" src="/assets/icons/nextjs.svg" alt="Next.js" width="24" height="24" />
                Next.js
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24" src="/assets/icons/typescript.svg" alt="TypeScript" width="24" height="24" />
                TypeScript
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24 ic-tall" src="/assets/icons/upstash.svg" alt="Upstash" width="18" height="24" />
                Upstash
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24 ic-ink" src="/assets/icons/vercel.svg" alt="Vercel" width="24" height="21" />
                Vercel
              </span>
              <span className="ar-stack-chip">
                <img className="ic ic-24 ic-land" src="/assets/icons/gmail.svg" alt="Gmail" width="24" height="19" />
                Gmail SMTP
              </span>
            </div>
          </div>
        </section>

        {/* Screens 3-4: Pinned chapters walkthrough (live 2H on desktop, clean stacked rows on mobile) */}
        <section
          className="section"
          id="workflow"
          data-moment="pinned-chapters"
          aria-labelledby="workflow-h"
        >
          <div className="wrap mo-pc__grid">
            <div className="mo-pc__text">
              <h2 id="workflow-h">How a batch ships</h2>
              <ol className="mo-pc__steps" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                <li className="mo-pc__step">
                  <h3>Import and deduplicate leads</h3>
                  <p>
                    Drop a contacts.csv file in the Command Center or let the Fedora agent sync rows into SQLite with unique email constraints.
                  </p>
                  <figure className="mo-pc__visual">
                    <div className="ar-ch-card">
                      <div>
                        <p className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                          contacts.csv → queue
                        </p>
                        <div style={{ marginTop: 14 }}>
                          <div className="ar-ch-row">
                            <span>alex@example-ai-startup.com</span>
                            <span className="ar-badge ar-badge--accent">pending</span>
                          </div>
                          <div className="ar-ch-row">
                            <span>tan@example-university.edu</span>
                            <span className="ar-badge ar-badge--accent">pending</span>
                          </div>
                          <div className="ar-ch-row">
                            <span>sarah@example-devtools.io</span>
                            <span className="ar-badge ar-badge--ok">sent</span>
                          </div>
                          <div className="ar-ch-row">
                            <span>rohan@example-cloud.dev</span>
                            <span className="ar-badge ar-badge--accent">pending</span>
                          </div>
                        </div>
                      </div>
                      <p className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                        4 validated · 0 duplicates skipped
                      </p>
                    </div>
                  </figure>
                </li>

                <li className="mo-pc__step">
                  <h3>Lint templates for spam risk</h3>
                  <p>
                    Insert variables like company and hook, preview rendered emails against a real queued lead, and check trigger words before sending.
                  </p>
                  <figure className="mo-pc__visual">
                    <div className="ar-ch-card">
                      <div>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <span className="ar-mono" style={{ fontSize: 13, color: "var(--muted)" }}>
                            Deliverability check
                          </span>
                          <span className="ar-badge ar-badge--ok">96 / 100</span>
                        </div>
                        <div style={{ height: 6, borderRadius: 99, background: "var(--bg)", marginTop: 14, overflow: "hidden" }}>
                          <div style={{ width: "96%", height: "100%", background: "#5ab9fc" }} />
                        </div>
                        <div style={{ marginTop: 16 }}>
                          <div className="ar-ch-row">
                            <span>Subject length</span>
                            <span style={{ color: "#6ee7b7" }}>48 chars</span>
                          </div>
                          <div className="ar-ch-row">
                            <span>Trigger phrases</span>
                            <span style={{ color: "#6ee7b7" }}>None found</span>
                          </div>
                          <div className="ar-ch-row">
                            <span>Link density</span>
                            <span style={{ color: "#6ee7b7" }}>1 plain URL</span>
                          </div>
                        </div>
                      </div>
                      <p className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                        Plain-text body · 138 words
                      </p>
                    </div>
                  </figure>
                </li>

                <li className="mo-pc__step">
                  <h3>Dispatch within the daily cap</h3>
                  <p>
                    Dry-run renders exact payloads first. Live mode sends over Gmail SMTP SSL with retry tracking, lockfiles, and audit logs.
                  </p>
                  <figure className="mo-pc__visual">
                    <div className="ar-ch-card">
                      <div>
                        <p className="ar-mono" style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
                          Dispatch log · today
                        </p>
                        <div style={{ marginTop: 14 }}>
                          <div className="ar-ch-row">
                            <span className="ar-mono">04:30:12 · DevFlow Labs</span>
                            <span className="ar-badge ar-badge--ok">sent</span>
                          </div>
                          <div className="ar-ch-row">
                            <span className="ar-mono">04:32:18 · Caldera Labs</span>
                            <span className="ar-badge ar-badge--accent">queued</span>
                          </div>
                          <div className="ar-ch-row">
                            <span className="ar-mono">04:34:41 · Systems &amp; AI Lab</span>
                            <span className="ar-badge ar-badge--accent">queued</span>
                          </div>
                        </div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontFamily: "var(--font-mono)" }}>
                        <span style={{ color: "var(--muted)" }}>Quota remaining: 9 / 10</span>
                        <span style={{ color: "var(--accent)" }}>CRON_SECRET locked</span>
                      </div>
                    </div>
                  </figure>
                </li>
              </ol>
            </div>
            <div className="mo-pc__visuals" />
          </div>
        </section>

        {/* Screen 5: Interactive Pacing Simulator */}
        <PacingSimulator />

        {/* Screen 6: Interactive Fedora systemd Setup Generator */}
        <FedoraInstallGen />
      </main>

      {/* Screen 7: Close-word + dark footer directory */}
      <footer className="footer closing footer--dark" id="contact">
        <div className="wrap">
          <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 24 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "flex-end",
                justifyContent: "space-between",
                gap: 24,
              }}
            >
              <div>
                <h2 style={{ margin: 0 }}>Start sending inside hard limits</h2>
                <p style={{ margin: "12px 0 0", color: "var(--muted)", maxWidth: "48ch" }}>
                  Try the live Command Center in demo mode or clone the repository for Fedora Linux.
                </p>
              </div>
              <Link className="btn btn--primary" href="/dashboard">
                Open Command Center
              </Link>
            </div>
            <p className="close__word" aria-hidden="true">
              AutoReach
            </p>
          </div>

          <div
            style={{
              borderTop: "1px solid var(--line)",
              paddingTop: 28,
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
              gap: 24,
            }}
          >
            <div>
              <p className="nav__logo" style={{ marginBottom: 8 }}>
                <span className="mark" data-mark="dots" aria-hidden="true" />
                AutoReach
              </p>
              <p style={{ margin: 0, fontSize: 14, color: "var(--muted)" }}>
                Kaushik Ram Ravuru · CBIT Hyderabad
              </p>
            </div>

            <div>
              <h3 style={{ fontSize: 14, fontWeight: 500, margin: "0 0 10px" }}>Platform</h3>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, fontSize: 14 }}>
                <li><a href="#architecture" className="muted">Architecture</a></li>
                <li><a href="#workflow" className="muted">Workflow</a></li>
                <li><a href="#pacing" className="muted">Pacing simulator</a></li>
                <li><a href="#setup" className="muted">Fedora setup</a></li>
              </ul>
            </div>

            <div>
              <h3 style={{ fontSize: 14, fontWeight: 500, margin: "0 0 10px" }}>Links</h3>
              <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 8, fontSize: 14 }}>
                <li><Link href="/dashboard" className="muted">Command Center</Link></li>
                <li>
                  <a href="https://github.com/rkrworks/AutoReach" target="_blank" rel="noreferrer" className="muted">
                    GitHub repository
                  </a>
                </li>
              </ul>
            </div>

            <div style={{ alignSelf: "end", fontSize: 13, color: "var(--muted)" }}>
              <p style={{ margin: "0 0 6px" }}>AutoReach · 2026</p>
              <details className="credits">
                <summary style={{ cursor: "pointer" }}>Icon notices</summary>
                <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted)" }}>
                  Product names and logos are trademarks of their owners.
                </p>
              </details>
            </div>
          </div>
        </div>
      </footer>

      <TasteRuntime />
    </>
  );
}
