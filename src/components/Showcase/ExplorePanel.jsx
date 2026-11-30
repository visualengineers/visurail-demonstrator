import "./ExplorePanel.scss";

const EXPLORATION_IDEAS = [
  {
    icon: "route",
    title: "Streckenverläufe untersuchen",
    description:
      "Wähle Lokomotiven in der Liste oder die Strecken der Lokomotiven direkt in der Visualisierung aus. An welchen Stationen halten sie und wann?",
  },
  {
    icon: "station",
    title: "Gemeinsame Stationen entdecken",
    description:
      "Wähle eine Station aus, um alle dort verlaufenden Strecken hervorzuheben. Welche Stationen sind besonders stark in das Streckennetz eingebunden?",
  },
  {
    icon: "zoom",
    title: "Das Streckennetz im Detail betrachten",
    description:
      "Zoome mit dem Mausrad in die Visualisierungen hinein und verschiebe den sichtbaren Ausschnitt mit gedrückter Maustaste. So kannst du auch dicht beieinanderliegende Strecken und Haltepunkte genauer untersuchen.",
  },
  {
    icon: "play",
    title: "Lokomotivbewegungen verfolgen",
    description:
      "Verschiebe den Zeitregler der Karten oder starte die Wiedergabe. Beobachte, wie sich die Lokomotiven im Laufe der Woche durch das Streckennetz bewegen.",
  },
  {
    icon: "clock",
    title: "Fahrpläne erkunden",
    description:
      "Überfahre die farbigen Punkte im Weg-Zeit-Diagramm, um Ankunfts- und Abfahrtszeiten abzulesen. Wann und wo legen die Lokomotiven längere Zwischenhalte ein?",
  },
  {
    icon: "split",
    title: "Visualisierungen vergleichen",
    description:
      "Betrachte zwei der drei Visualisierungen nebeneinander und wähle Strecken aus. Welche räumlichen und zeitlichen Zusammenhänge kannst du jeweils besser erkennen?",
  },
];

function ExploreIcon({ type }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: "false",
  };

  switch (type) {
    case "route":
      return (
        <svg {...common}>
          <circle cx="6" cy="18" r="2.5" />
          <circle cx="18" cy="6" r="2.5" />
          <path d="M6 15.5V9a3 3 0 0 1 3-3h6.5" />
          <path d="M8.5 18H15a3 3 0 0 0 3-3V8.5" />
        </svg>
      );

    case "station":
      return (
        <svg {...common}>
          <path d="M3 5l9 7 9-7M3 19l9-7 9 7" />
          <circle cx="12" cy="12" r="3" fill="white" />
        </svg>
      );

    case "zoom":
      return (
        <svg {...common}>
          <circle cx="10" cy="10" r="6.5" />
          <path d="m15 15 5 5M7 10h6M10 7v6" />
        </svg>
      );

    case "play":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="m10 8 6 4-6 4z" />
        </svg>
      );

    case "clock":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 6v6l4 2" />
        </svg>
      );

    case "split":
      return (
        <svg {...common}>
          <rect x="2.5" y="4" width="19" height="16" rx="2" />
          <path d="M12 4v16M5.5 9h3M5.5 12h3M15 9l2-2 2 2M15 15l2-2 2 2" />
        </svg>
      );

    case "info":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5" />
          <circle cx="12" cy="7.5" r=".6" fill="currentColor" />
        </svg>
      );

    default:
      return null;
  }
}

export default function ExplorePanel() {
  return (
    <section className="explore-panel" aria-label="Freie Erkundung">
      <header className="explore-panel__header">
        <p className="explore-panel__eyebrow">
          FREIE ERKUNDUNG
        </p>
        <h2>Erkunden</h2>
      </header>

      <div className="explore-panel__content">
        <p className="explore-panel__description">
          Entdecke das Streckennetz und die Fahrpläne der
          Lokomotiven. Probiere die verfügbaren Interaktionen
          aus und finde heraus, welche Informationen sich in
          den unterschiedlichen Visualisierungen besonders
          gut erkennen lassen.
        </p>

        <ul className="explore-panel__ideas">
          {EXPLORATION_IDEAS.map((idea) => (
            <li
              className="explore-panel__idea"
              key={idea.icon}
            >
              <span className="explore-panel__icon">
                <ExploreIcon type={idea.icon} />
              </span>

              <div className="explore-panel__idea-content">
                <h3>{idea.title}</h3>
                <p>{idea.description}</p>
              </div>
            </li>
          ))}
        </ul>

        <div className="explore-panel__note">
          <span className="explore-panel__icon">
            <ExploreIcon type="info" />
          </span>

          <p>
            Mit einem Klick auf eine freie Fläche kannst du
            deine Streckenauswahl aufheben. Über den
            Reset-Button in der oberen Leiste stellst du
            den Ausgangszustand wieder her.
          </p>
        </div>
      </div>
    </section>
  );
}