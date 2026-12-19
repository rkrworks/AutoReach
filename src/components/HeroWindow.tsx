"use client";

export function HeroWindow() {
  return (
    <div
      className="hero__window ar-hero-frame"
      data-ar-fx="grain-gradient"
      data-fx-seed="7"
      role="img"
      aria-label="AutoReach command center preview showing queued leads, spam check score, and draft email ready for dispatch"
    >
      <div className="ly-piece ar-win" aria-hidden="true">
        <div className="ar-win__bar">
          <span className="ar-win__dots">
            <i />
            <i />
            <i />
          </span>
          <span style={{ color: "#e9edf3", fontWeight: 500, whiteSpace: "nowrap" }}>AutoReach</span>
          <span>·</span>
          <span style={{ whiteSpace: "nowrap" }}>3/10 today</span>
          <span style={{ flex: 1 }} />
          <span className="ar-win__meta-hide">DRY_RUN=true · SQLite</span>
        </div>

        <div className="ar-win__body">
          <div className="ar-win__queue">
            <div className="ar-win__row is-on">
              <b>Caldera Labs</b>
              <time>10:00</time>
              <span>alex@example-ai-startup.com</span>
            </div>
            <div className="ar-win__row">
              <b>Systems &amp; AI Lab</b>
              <time>11:02</time>
              <span>tan@example-university.edu</span>
            </div>
            <div className="ar-win__row">
              <b>DevFlow Labs</b>
              <time>Sent</time>
              <span>sarah@example-devtools.io</span>
            </div>
            <div className="ar-win__row">
              <b>PatchGrid</b>
              <time>12:04</time>
              <span>rohan@example-cloud.dev</span>
            </div>
          </div>

          <div className="ar-win__draft" data-ar-steps="">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                paddingBottom: 10,
                borderBottom: "1px solid rgba(233,237,243,0.08)",
              }}
            >
              <span style={{ fontSize: 15, fontWeight: 500, color: "#e9edf3" }}>
                6-Week Summer Sprint (AI Engineering Intern) - Caldera Labs
              </span>
              <span className="ar-chip-ok" data-step="">
                Score 96/100
              </span>
            </div>

            <p
              data-step=""
              style={{
                margin: 0,
                fontSize: 14,
                lineHeight: 1.55,
                color: "#c9d2e0",
                maxWidth: "60ch",
              }}
            >
              Hi Alex, I came across Caldera Labs and liked your local inference engine and developer
              tooling. I have a full-time window from May 17 to July 14, 2027, for a focused 6-week
              engineering sprint.
            </p>

            <div
              data-step=""
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                marginTop: 4,
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 32,
                  padding: "0 14px",
                  borderRadius: 999,
                  background: "#5ab9fc",
                  color: "#0a0d14",
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                Dry-run batch
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 32,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: "1px solid rgba(233,237,243,0.16)",
                  color: "#e9edf3",
                  fontSize: 13,
                  fontWeight: 500,
                }}
              >
                Edit template
              </span>
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  marginLeft: "auto",
                  fontFamily: "var(--font-mono)",
                  fontSize: 13,
                  color: "#8891a1",
                }}
              >
                jitter +124s
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
