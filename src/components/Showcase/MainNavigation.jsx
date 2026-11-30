const SECTIONS = [
  { id: "explore", label: "Erkunden" },
  { id: "missions", label: "Planspiel" },
  { id: "research", label: "Forschung" },
];

export default function MainNavigation({ value, onChange }) {
  return (
    <nav className="showcase-navigation" aria-label="Hauptnavigation">
      {SECTIONS.map((section) => (
        <button
          key={section.id}
          type="button"
          className={`showcase-navigation__button ${value === section.id ? "is-active" : ""}`}
          aria-current={value === section.id ? "page" : undefined}
          onClick={() => onChange?.(section.id)}
        >
          {section.label}
        </button>
      ))}
    </nav>
  );
}
