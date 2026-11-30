import { useEffect, useState } from "react";
import {
  MISSIONS,
  getMissionTaskFeedback,
  revealMissionTaskSolution,
} from "../../data/missions";
import "./MissionPanel.scss";

function FeedbackIcon({ status }) {
  const isCorrect = status === "correct";
  const isHint = status === "incorrect" || status === "solution_available";

  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <circle cx="12" cy="12" r="9" />
      {isCorrect ? (
        <path d="M8 12.5l2.6 2.6L16.5 9" />
      ) : isHint ? (
        <>
          <path d="M12 7.5v5.5" />
          <path d="M12 16.5h.01" />
        </>
      ) : (
        <>
          <path d="M12 10.5v6" />
          <path d="M12 7.5h.01" />
        </>
      )}
    </svg>
  );
}

/** Nachricht der Leitstelle – kompakte Chat-Darstellung. */
function DispatchMessage({ children }) {
  return (
    <div className="mission-panel__chat">
      <div className="mission-panel__chat-sender">
        <span className="mission-panel__chat-avatar" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M5 12a7 7 0 0 1 14 0" />
            <rect x="3.5" y="11" width="3.5" height="7" rx="1.5" />
            <rect x="17" y="11" width="3.5" height="7" rx="1.5" />
            <path d="M20 18c0 2-2.5 3-6 3" />
            <circle cx="13" cy="21" r="1" />
          </svg>
        </span>
        <span>Leitstelle</span>
      </div>
      <div className="mission-panel__message">
      <FormattedText text={children} />
    </div>
    </div>
  );
}

function FormattedText({ text = "" }) {
  return text.split(/(\*\*.*?\*\*)/g).map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index}>{part.slice(2, -2)}</strong>
    ) : (
      part
    )
  );
}

/**
 * Seitenpanel für eine geführte VisuRail-Mission.
 *
 * Props:
 * - missionId: ID aus MISSIONS (optional, Standard: erste Mission)
 * - onOpenResearch(view): z. B. (view) => setActiveTab(view)
 * - onExit(): optionaler Rückweg zur freien Erkundung
 *
 * Missionsdaten und Antwortprüfung kommen aus missions.js.
 * Der Komponenten-State gehört ausdrücklich nicht in missions.js.
 */
export default function MissionSidePanel({
  missionId = "mission_lindau",
  onOpenResearch,
  onExit,
}) {
  const mission = MISSIONS.find((item) => item.id === missionId) ?? MISSIONS[0];

  const [taskIndex, setTaskIndex] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState("");
  const [wrongAttempts, setWrongAttempts] = useState(0);
  const [feedback, setFeedback] = useState(null);
  const [history, setHistory] = useState([]);

  // Ein Wechsel zu einer anderen Mission beginnt mit deren erster Aufgabe.
  useEffect(() => {
    setTaskIndex(0);
    setSelectedAnswer("");
    setWrongAttempts(0);
    setFeedback(null);
    setHistory([]);
  }, [mission.id]);

  const completed = taskIndex >= mission.tasks.length;
  const task = completed ? null : mission.tasks[taskIndex];
  const canContinue = feedback?.canContinue === true;
  const canReveal = feedback?.canRevealSolution === true;
  const canSkip = feedback?.canSkip === true;

  function handleSubmit(event) {
    event.preventDefault();
    if (!task || canContinue) return;

    const result = getMissionTaskFeedback(task, selectedAnswer, wrongAttempts);
    setWrongAttempts(result.wrongAttempts);
    setFeedback(result);
  }

  function handleRevealSolution() {
    if (!task || !canReveal) return;
    const result = revealMissionTaskSolution(task);
    setFeedback(result);
    setSelectedAnswer(result.correctAnswer);
  }

  function advanceTask(skipped = false) {
    if (!task || (!canContinue && !skipped)) return;
    if (skipped && !canSkip) return;

    setHistory((previous) => [
      ...previous,
      {
        id: task.id,
        label: task.label,
        answer: skipped ? task.correctAnswer : selectedAnswer,
        resolution: skipped
          ? "Übersprungen (richtige Lösung für die Fortsetzung übernommen)"
          : feedback.status === "solution_revealed"
            ? "Lösung angezeigt"
            : "Selbst gelöst",
      },
    ]);

    setTaskIndex((index) => index + 1);
    setSelectedAnswer("");
    setWrongAttempts(0);
    setFeedback(null);
  }

  function restart() {
    setTaskIndex(0);
    setSelectedAnswer("");
    setWrongAttempts(0);
    setFeedback(null);
    setHistory([]);
  }

  return (
    <aside className="mission-panel" aria-label="Leitstelle – Planungsmission">
      <header className="mission-panel__header">
        <div>
          <p className="mission-panel__eyebrow">PLANUNGSMISSION</p>
          <h2>Leitstelle</h2>
        </div>
        <span className="mission-panel__count">
          {completed ? "Abgeschlossen" : `${taskIndex + 1} von ${mission.tasks.length}`}
        </span>
      </header>

      <div
        className="mission-panel__progress"
        role="progressbar"
        aria-label="Missionsfortschritt"
        aria-valuemin={0}
        aria-valuemax={mission.tasks.length}
        aria-valuenow={taskIndex}
      >
        {mission.tasks.map((item, index) => (
          <span
            key={item.id}
            className={index < taskIndex ? "is-complete" : index === taskIndex && !completed ? "is-active" : ""}
          />
        ))}
      </div>

      <div className="mission-panel__content" aria-live="polite" aria-atomic="false">
        <p className="mission-panel__mission-name">{mission.label}</p>

        {history.length > 0 && (
          <details className="mission-panel__history">
            <summary>Bisherige Ergebnisse ({history.length})</summary>
            <ol>
              {history.map((entry) => (
                <li key={entry.id}>
                  <strong>{entry.label}:</strong> {entry.answer}
                  <small>{entry.resolution}</small>
                </li>
              ))}
            </ol>
          </details>
        )}

        {completed ? (
          <section className="mission-panel__end">
            <DispatchMessage>{mission.completion.dispatchMessage}</DispatchMessage>
            <h3>{mission.completion.researchTitle}</h3>
            <p>{mission.completion.researchText}</p>
            {typeof onOpenResearch === "function" ? (
              <button
                type="button"
                className="mission-panel__button mission-panel__button--primary"
                onClick={() => onOpenResearch(mission.completion.researchView)}
              >
                {mission.completion.researchActionLabel}
              </button>
            ) : (
              <p className="mission-panel__secondary-text">
                Öffne den Bereich „Forschung“ über die Hauptnavigation.
              </p>
            )}
            <button
              type="button"
              className="mission-panel__button mission-panel__button--secondary"
              onClick={restart}
            >
              Mission erneut starten
            </button>
          </section>
        ) : (
          <section className="mission-panel__task" key={task.id}>
            <p className="mission-panel__step-label">Aufgabe {taskIndex + 1}: {task.label}</p>
            <DispatchMessage>{task.dispatchMessage}</DispatchMessage>

            <form onSubmit={handleSubmit} className="mission-panel__form">
              <fieldset disabled={canContinue}>
                <legend>{task.question}</legend>
                <div className="mission-panel__answers">
                  {task.options.map((option) => (
                    <label className="mission-panel__option" key={option}>
                      <input
                        type="radio"
                        name={`answer-${task.id}`}
                        value={option}
                        checked={selectedAnswer === option}
                        onChange={() => setSelectedAnswer(option)}
                      />
                      <span>{option}</span>
                    </label>
                  ))}
                </div>
              </fieldset>

              {feedback && (
                <div
                  className={`mission-panel__feedback mission-panel__feedback--${feedback.status}`}
                  role="status"
                >
                  <span className="mission-panel__feedback-icon" aria-hidden="true">
                    <FeedbackIcon status={feedback.status} />
                  </span>
                  <div className="mission-panel__feedback-copy">
                    <span className="mission-panel__sr-only">
                      {feedback.status === "correct" ? "Richtig! " :
                        feedback.status === "incorrect" ? "Hinweis: " :
                          feedback.status === "solution_revealed" ? "Lösung: " :
                            feedback.status === "solution_available" ? "Weitere Optionen: " :
                              "Rückmeldung: "}
                    </span>
                    <p>{feedback.message}</p>
                    {feedback.status === "incorrect" && (
                      <small>Hilfestufe {feedback.helpLevel} von 2 · Versuche es erneut.</small>
                    )}
                  </div>
                </div>
              )}

              {!canContinue && (
                <button
                  type="submit"
                  className="mission-panel__button mission-panel__button--primary"
                  disabled={!selectedAnswer}
                >
                  Antwort senden
                </button>
              )}
            </form>

            {canReveal && (
              <button
                type="button"
                className="mission-panel__button mission-panel__button--secondary"
                onClick={handleRevealSolution}
              >
                Lösung anzeigen
              </button>
            )}

            {canSkip && (
              <button
                type="button"
                className="mission-panel__text-button"
                onClick={() => advanceTask(true)}
              >
                Aufgabe überspringen
              </button>
            )}

            {canContinue && (
              <button
                type="button"
                className="mission-panel__button mission-panel__button--primary"
                onClick={() => advanceTask(false)}
              >
                {taskIndex === mission.tasks.length - 1
                  ? "Mission abschließen"
                  : "Nächster Auftrag"}
              </button>
            )}
          </section>
        )}
      </div>

      {typeof onExit === "function" && (
        <footer className="mission-panel__footer">
          <button type="button" className="mission-panel__text-button" onClick={onExit}>
            Mission verlassen
          </button>
        </footer>
      )}
    </aside>
  );
}
