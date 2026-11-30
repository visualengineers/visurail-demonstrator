import { useId, useState } from "react";
import "./ResearchPanel.scss";

// Vorläufige Ergebnisdaten aus den bisherigen Auswertungsfolien.
// WICHTIG: Zuordnung der Modellkontraste T1–T4 zu den Aufgabenarten
// vor Veröffentlichung mit der Statistik-Auswertung abgleichen.
const TASK_RESULTS = [
  {
    id: "endhaltestelle",
    label: "Endhaltestelle finden",
    preference: { map: 41, equal: 33, diagram: 26 },
    durationRatio: "0,909",
    durationP: "0,1526",
    durationFinding: "Kein statistisch signifikanter Zeitunterschied.",
  },
  {
    id: "position",
    label: "Position zu einem Zeitpunkt bestimmen",
    preference: { map: 41, equal: 26, diagram: 33 },
    durationRatio: "1,067",
    durationP: "0,2223",
    durationFinding: "Kein statistisch signifikanter Zeitunterschied.",
  },
  {
    id: "umleitung",
    label: "Umleitung finden",
    preference: { map: 100, equal: 0, diagram: 0 },
    durationRatio: "0,274",
    durationP: "< 0,0001",
    durationFinding: "Mit der Karte war die Bearbeitungszeit deutlich kürzer.",
  },
  {
    id: "anschlussfahrt",
    label: "Anschlussfahrt suchen",
    preference: { map: 30, equal: 37, diagram: 33 },
    durationRatio: "1,143",
    durationP: "0,0418",
    durationFinding: "Das Diagramm zeigte einen kleinen Zeitvorteil.",
  },
];

// Relative Anteile der Fixationsdauer je AOI (in %, aus den Abbildungen abgelesen).
// Wegen Rundung können Zeilensummen geringfügig von 100 % abweichen.
// Alle vier Aufgabenarten sind durch Fixationsanteile abgedeckt.
const FIXATIONS = [
  {
    id: "endhaltestelle",
    label: "Endhaltestelle finden",
    map: { task: 47, locos: 20, main: 30, time: 3 },
    diagram: { task: 42, locos: 19, main: 37, time: 1 },
    finding: "Bei beiden Darstellungen entfiel ein großer Anteil der Fixationsdauer auf die Aufgabenstellung.",
  },
  {
    id: "position",
    label: "Position zu einem Zeitpunkt bestimmen",
    map: { task: 41, locos: 12, main: 18, time: 29 },
    diagram: { task: 45, locos: 13, main: 28, time: 14 },
    finding: "Auf die Zeitachse entfielen bei der Karte 29 %, beim Diagramm 14 % der Fixationsdauer.",
  },
  {
    id: "umleitung",
    label: "Umleitung finden",
    map: { task: 37, locos: 4, main: 58, time: 0 },
    diagram: { task: 22, locos: 3, main: 76, time: 0 },
    finding: "Auf die Hauptvisualisierung entfielen bei der Karte 58 %, beim Diagramm 76 % der Fixationsdauer.",
  },
  {
    id: "anschlussfahrt",
    label: "Anschlussfahrt suchen",
    map: { task: 22, locos: 11, main: 62, time: 5 },
    diagram: { task: 27, locos: 14, main: 58, time: 1 },
    finding: "Bei der Anschlussfahrt entfiel in beiden Darstellungen der größte Anteil der Fixationsdauer auf die Hauptvisualisierung (Karte: 62 %, Diagramm: 58 %).",
  },
];

const AREAS = [
  { id: "task", label: "Aufgabe" },
  { id: "locos", label: "Lokomotiven" },
  { id: "main", label: "Visualisierung" },
  { id: "time", label: "Zeitachse" },
];

function Accordion({ id, title, eyebrow, variant = "result", open, onToggle, children }) {
  return (
    <section className={`research-panel__accordion research-panel__accordion--${variant}${open ? " is-open" : ""}`}>
      <h3 className="research-panel__accordion-heading">
        <button
          type="button"
          id={`${id}-heading`}
          className="research-panel__accordion-trigger"
          aria-controls={`${id}-content`}
          aria-expanded={open}
          onClick={onToggle}
        >
          {variant === "study" && (
            <svg
              className="research-panel__study-icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v5" />
              <path d="M12 8h.01" />
            </svg>
          )}
          <span className="research-panel__accordion-label">
            <span className="research-panel__accordion-eyebrow">{eyebrow}</span>
            <span className="research-panel__accordion-title">{title}</span>
          </span>
          <span className="research-panel__chevron" aria-hidden="true">⌄</span>
        </button>
      </h3>
      <div
        id={`${id}-content`}
        className="research-panel__accordion-content"
        role="region"
        aria-labelledby={`${id}-heading`}
        hidden={!open}
      >
        {children}
      </div>
    </section>
  );
}

function FamiliarityResult() {
  return (
    <div className="research-panel__section-body">
      <p>
        Die schematische Kartendarstellung war allen Teilnehmenden vertraut, das Weg-Zeit-Diagramm den wenigsten.
      </p>
      <div className="research-panel__bars" aria-label="Vertrautheit mit den Darstellungen">
        {[
          { name: "Schematische Karte", count: 27, percent: 100, style: "map" },
          { name: "Diagramm", count: 3, percent: (3 / 27) * 100, style: "diagram" },
        ].map((item) => (
          <div className="research-panel__bar-group" key={item.name}>
            <div className="research-panel__bar-caption">
              <span>{item.name}</span>
              <strong>{item.count} Personen</strong>
            </div>
            <div className="research-panel__track">
              <div
                className={`research-panel__fill research-panel__fill--${item.style}`}
                style={{ width: `${item.percent}%` }}
              />
            </div>
          </div>
        ))}
      </div>
      <p className="research-panel__note">
        Anzahl der Personen, die mit der jeweiligen Darstellungsform vertraut waren (N = 27).
      </p>
    </div>
  );
}

function PreferenceBar({ values }) {
  const segments = [
    { key: "map", label: "Karte" },
    { key: "equal", label: "Beide gleich" },
    { key: "diagram", label: "Diagramm" },
  ];

  return (
    <>
      <div
        className="research-panel__preference"
        role="img"
        aria-label={`Karte ${values.map} Prozent; beide gleich ${values.equal} Prozent; Diagramm ${values.diagram} Prozent`}
      >
        {segments.map(({ key }) => {
          const value = values[key];
          return value > 0 ? (
            <div
              className={`research-panel__preference-segment research-panel__preference-segment--${key}`}
              style={{ width: `${value}%` }}
              key={key}
              aria-hidden="true"
            >
              {value >= 22 && <span>{value} %</span>}
            </div>
          ) : null;
        })}
      </div>
      <div className="research-panel__legend">
        {segments.map(({ key, label }) => (
          <span className="research-panel__legend-item" key={key}>
            <span className={`research-panel__swatch research-panel__swatch--${key}`} aria-hidden="true" />
            {label}
          </span>
        ))}
      </div>
    </>
  );
}

function PerformanceResult() {
  const [taskId, setTaskId] = useState("umleitung");
  const result = TASK_RESULTS.find((item) => item.id === taskId) ?? TASK_RESULTS[0];

  return (
    <div className="research-panel__section-body">
      <p>
        Die Unterschiede zwischen schematischer Karte und Diagramm waren abhängig von der jeweiligen Aufgabenart.
      </p>
      <label className="research-panel__select-label" htmlFor="research-performance-task">
        Aufgabenart
      </label>
      <select
        id="research-performance-task"
        className="research-panel__select"
        value={taskId}
        onChange={(event) => setTaskId(event.target.value)}
      >
        {TASK_RESULTS.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>

      <div className="research-panel__result-block">
        <h4>Subjektiv einfachere Darstellung</h4>
        <PreferenceBar values={result.preference} />
        <p className="research-panel__note">Einschätzung nach Bearbeitung (N = 27).</p>
      </div>

      <div className="research-panel__result-block">
        <h4>Bearbeitungszeit</h4>
        <p className="research-panel__result-statement">{result.durationFinding}</p>
        <p className="research-panel__note">
          Modelliertes Zeitverhältnis Karte / Diagramm: {result.durationRatio};
          {" "}p = {result.durationP} (Holm-korrigiert).
          Ein Verhältnis unter 1 spricht für eine kürzere Zeit mit der Karte.
        </p>
      </div>
      <p className="research-panel__note">
        Insgesamt zeigte das gemischte Modell eine Interaktion zwischen
        Aufgabenart und Darstellung (p &lt; 0,001).
      </p>
    </div>
  );
}

function FixationBar({ label, values }) {
  const total = AREAS.reduce((sum, area) => sum + values[area.id], 0);
  return (
    <div className="research-panel__fixation-row">
      <span className="research-panel__fixation-name">{label}</span>
      <div
        className="research-panel__fixation-bar"
        role="img"
        aria-label={`${label}: ${AREAS.map((area) => `${area.label} ${values[area.id]} Prozent`).join(", ")}`}
      >
        {AREAS.map((area) => (
          <div
            key={area.id}
            className={`research-panel__fixation-segment research-panel__fixation-segment--${area.id}`}
            style={{ width: `${total > 0 ? (values[area.id] / total) * 100 : 0}%` }}
            title={`${area.label}: ${values[area.id]} %`}
            aria-hidden="true"
          />
        ))}
      </div>
    </div>
  );
}

function EyeTrackingResult() {
  const [taskId, setTaskId] = useState("umleitung");
  const result = FIXATIONS.find((item) => item.id === taskId) ?? FIXATIONS[0];

  return (
    <div className="research-panel__section-body">
      <p>
        Eye-Tracking erfasste die Fixationsdauer in vier Anwendungsbereichen
        und die Blickwechsel zwischen ihnen.
      </p>
      <label className="research-panel__select-label" htmlFor="research-eye-task">
        Aufgabenart
      </label>
      <select
        id="research-eye-task"
        className="research-panel__select"
        value={taskId}
        onChange={(event) => setTaskId(event.target.value)}
      >
        {FIXATIONS.map((item) => (
          <option key={item.id} value={item.id}>{item.label}</option>
        ))}
      </select>

      <div className="research-panel__result-block">
        <h4>Anteil an der Fixationsdauer</h4>
        <div className="research-panel__fixation-chart">
          <FixationBar label="Karte" values={result.map} />
          <FixationBar label="Diagramm" values={result.diagram} />
        </div>
        <div className="research-panel__legend research-panel__legend--areas">
          {AREAS.map((area) => (
            <span className="research-panel__legend-item" key={area.id}>
              <span className={`research-panel__swatch research-panel__swatch--${area.id}`} aria-hidden="true" />
              {area.label}
            </span>
          ))}
        </div>
        <p className="research-panel__result-statement">{result.finding}</p>
        <p className="research-panel__note">
          Deskriptive, gerundete Anteile aus der Auswertung; keine absoluten Fixationszeiten.
        </p>
      </div>

      <div className="research-panel__result-block">
        <h4>Blickwechsel zwischen Bereichen</h4>
        <p>
          Bei Anschlussfahrten war der Übergang von der Zeitachse zur
          Hauptvisualisierung in der Kartenbedingung stärker ausgeprägt
          (Differenz Karte − Diagramm: +0,56).
        </p>
        <p className="research-panel__note">
          Das Beispiel stammt aus der AOI-Differenzmatrix. Eine statistische
          Absicherung dieses einzelnen Unterschieds liegt hier noch nicht vor.
        </p>
      </div>
    </div>
  );
}

function StudyInfo() {
  return (
    <div className="research-panel__section-body research-panel__study">
      <div className="research-panel__facts">
        <div><strong>28</strong><span>Teilnehmende</span></div>
        <div><strong>27</strong><span>gültige Datensätze</span></div>
      </div>
      <h4>Forschungsziel</h4>
      <p>
        Im Projekt <a href="https://www.htw-dresden.de/hochschule/fakultaeten/info-math/forschung/mimig/projekte/vesba" target="_blank"
        >VESBA</a> der HTW Dresden wurde untersucht, wie sich eine
        schematische Karte und ein Weg-Zeit-Diagramm für Lokalisations- und
        Planungsaufgaben im Zugverkehr eignen und wie sie die Interaktions-
        und Suchstrategien beeinflussen.
      </p>
      <h4>Studiendesign</h4>
      <p>
        Die Teilnehmenden bearbeiteten vier Aufgabenarten mit beiden
        Darstellungen: Endhaltestelle finden, Position zu einem Zeitpunkt bestimmen,
        Umleitung finden und Anschlussfahrt suchen.
      </p>
      <h4>Erhobene Daten</h4>
      <ul>
        <li>Demografische Angaben</li>
        <li>Aufgabenleistung, insbesondere Bearbeitungszeiten</li>
        <li>Augenbewegungen (Eye Tracking)</li>
        <li>Interaktionen (Klicks) auf der Benutzeroberfläche</li>
        <li>Subjektive Bewertung der Darstellungen</li>
      </ul>
    </div>
  );
}

export default function ResearchPanel() {
  const uniqueId = useId();
  const [openSection, setOpenSection] = useState(null);

  function toggle(section) {
    setOpenSection((current) => (current === section ? null : section));
  }

  return (
    <aside className="research-panel" aria-label="Forschungsergebnisse">
      <header className="research-panel__header">
        <h2>Forschung</h2>
        <p>Ergebnisse der VESBA-Nutzerstudie zu Karte und Weg-Zeit-Diagramm.</p>
      </header>
      <div className="research-panel__content">
        {/* Hintergrund zuerst, damit die Ergebnisse anschließend eingeordnet werden können. */}
        <Accordion
          id={`${uniqueId}-study`}
          variant="study"
          eyebrow="Projekt VESBA"
          title="Über die Studie"
          open={openSection === "study"}
          onToggle={() => toggle("study")}
        >
          <StudyInfo />
        </Accordion>

        <div className="research-panel__section-divider" aria-hidden="true" />

        <Accordion
          id={`${uniqueId}-familiarity`}
          eyebrow="Ergebnis 1"
          title="Vertrautheit mit den Darstellungen"
          open={openSection === "familiarity"}
          onToggle={() => toggle("familiarity")}
        >
          <FamiliarityResult />
        </Accordion>
        <Accordion
          id={`${uniqueId}-performance`}
          eyebrow="Ergebnis 2"
          title="Subjektive Bewertung und Bearbeitungszeit"
          open={openSection === "performance"}
          onToggle={() => toggle("performance")}
        >
          <PerformanceResult />
        </Accordion>
        <Accordion
          id={`${uniqueId}-eye`}
          eyebrow="Ergebnis 3"
          title="Visuelle Aufmerksamkeit und Blickwechsel"
          open={openSection === "eye"}
          onToggle={() => toggle("eye")}
        >
          <EyeTrackingResult />
        </Accordion>

      </div>
    </aside>
  );
}
