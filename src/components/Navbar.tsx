import Link from "next/link";

interface NavbarProps {
  active?: "home" | "dashboard";
}

export function Navbar({ active = "home" }: NavbarProps) {
  return (
    <header className="nav nav--centre">
      <div className="wrap nav__bar">
        <a className="skip-link" href="#top">
          Skip to content
        </a>
        <Link className="nav__logo" href="/">
          <span className="mark" data-mark="dots" aria-hidden="true" />
          AutoReach
        </Link>

        <nav className="nav__links" aria-label="Main">
          <div className="nav__item">
            <a className="nav__link" href={active === "home" ? "#architecture" : "/#architecture"}>
              Architecture
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={active === "home" ? "#workflow" : "/#workflow"}>
              Workflow
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={active === "home" ? "#pacing" : "/#pacing"}>
              Pacing
            </a>
          </div>
          <div className="nav__item">
            <a className="nav__link" href={active === "home" ? "#setup" : "/#setup"}>
              Fedora
            </a>
          </div>
        </nav>

        <div className="nav__actions">
          <a
            className="nav__link"
            href="https://github.com/rkrworks/AutoReach"
            target="_blank"
            rel="noreferrer"
          >
            Source
          </a>
          {active === "home" ? (
            <Link className="btn btn--primary" href="/dashboard">
              Open Command Center
            </Link>
          ) : (
            <Link className="btn btn--secondary" href="/">
              View showcase
            </Link>
          )}
        </div>

        <button className="nav__toggle" type="button" aria-expanded="false" aria-label="Menu">
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path
              d="M2 5h14M2 13h14"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
    </header>
  );
}
