const VIEW_OPTIONS = [
  { id: "geographic", label: "Geografische Karte", icon: "geographic" },
  { id: "schematic", label: "Karte", icon: "schematic" },
  { id: "diagram", label: "Weg-Zeit-Diagramm", icon: "diagram" },
];

function ViewIcon({ type }) {
  // Inline SVG keeps the demo independent of additional icon libraries.
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
  };

  if (type === "diagram") {
    return (
      <svg {...common}>
        <path d="M3 4v16h18" />
        <path d="m5 16 4-4 3 2 4-7 4 2" />
      </svg>
    );
  }

  if (type === "split") {
    return (
      <svg {...common}>
        <rect x="2.5" y="4" width="19" height="16" rx="2" />
        <path d="M12 4v16M5.5 9h3M5.5 12h3M15 9l2-2 2 2M15 15l2-2 2 2" />
      </svg>
    );
  }

  if (type === "geographic") {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c-3 3-3 15 0 18M12 3c3 3 3 15 0 18" />
      </svg>
    );
  }

  return (
    <svg {...common}>
      <path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2z" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  );
}

export default function ViewSwitcher({
  value,
  activeViews = [],
  onChange,
  onReset,
}) {
  const isSplit = value === "split";

  return (
    <div
      className="showcase-view-switcher"
      role="group"
      aria-label="Ansicht auswählen"
    >
      {/* Visualization selection */}
      {VIEW_OPTIONS.map((option) => {
        const isActive = activeViews.includes(option.id);

        return (
          <button
            key={option.id}
            type="button"
            className={`showcase-view-switcher__button ${
              isActive ? "is-active" : ""
            }`}
            aria-pressed={isActive}
            title={option.label}
            onClick={() => onChange?.(option.id)}
          >
            <ViewIcon type={option.icon} />
            <span>{option.label}</span>
          </button>
        );
      })}

      {/* Separate visualization selection from layout mode */}
      <span
        className="showcase-view-switcher__separator"
        aria-hidden="true"
      />

      {/* Side-by-Side toggle */}
      <button
        type="button"
        className={`showcase-view-switcher__button ${
          isSplit ? "is-active" : ""
        }`}
        aria-pressed={isSplit}
        title={
          isSplit
            ? "Zur Einzelansicht wechseln"
            : "Zwei Visualisierungen nebeneinander anzeigen"
        }
        onClick={() => onChange?.("split")}
      >
        <ViewIcon type="split" />
        <span>Side-by-Side</span>
      </button>

      {/* Separate layout mode from reset */}
      <span
        className="showcase-view-switcher__separator"
        aria-hidden="true"
      />

      {/* Reset visualization state */}
      <button
        type="button"
        className="showcase-view-switcher__reset"
        title="Visualisierungen, Auswahl und Zeit zurücksetzen"
        aria-label="Visualisierungen zurücksetzen"
        onClick={onReset}
      >
        ↺
      </button>
    </div>
  );
}