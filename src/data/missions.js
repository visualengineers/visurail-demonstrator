/**
 * VisuRail – Missionsdefinitionen
 *
 * Ähnlich zu tasks.js aus der Studie:
 * - tasks[] enthalten type, locomotive, question, options, correctAnswer
 * - questionHighlights werden aus den Aufgabenmetadaten ergänzt
 *
 * Neu für den Demonstrator:
 * - mehrere Missionen möglich (MISSIONS[])
 * - zusammenhängende Leitstellennachrichten und Missionsabschluss
 * - aufgabenspezifische, zweistufige Hilfestellung
 *
 * Versuche, Antworten und Fortschritt werden im UI-State verwaltet.
 */

function getTimeHighlightTerms(time) {
  if (!time) return [];
  const [day, ...rest] = time.split(" ");
  const clockTime = rest.join(" ");
  return [
    day && { text: day, type: "time" },
    clockTime && { text: clockTime, type: "time" },
  ].filter(Boolean);
}

function getQuestionHighlights(task) {
  return [
    task.locomotive && { text: task.locomotive, type: "locomotive" },
    task.blockedConnection && {
      text: task.blockedConnection,
      type: "blockedConnection",
    },
    task.section && { text: task.section, type: "section" },
    task.station && { text: task.station, type: "station" },
    ...getTimeHighlightTerms(task.time),
    task.blockedConnection && {
      text: "Nutze nur bereits bestehende Verbindungen zwischen den Stationen.",
      type: "instruction",
    },
  ].filter(Boolean);
}

function addQuestionHighlightsToMissions(missions) {
  return missions.map((mission) => ({
    ...mission,
    tasks: mission.tasks.map((task) => ({
      ...task,
      questionHighlights: getQuestionHighlights(task),
    })),
  }));
}

const RAW_MISSIONS = [
  {
    id: "mission_lindau",
    label: "Transportauftrag nach Lindau",
    title: "Gütertransport nach Lindau",
    introduction:
      "Du übernimmst die Rolle einer Eisenbahnplanerin bzw. eines Eisenbahnplaners. " +
      "Eine Gütersendung soll nach Lindau transportiert werden. Sie befindet sich " +
      "bereits auf einem Güterzug mit der Lok Vectron Dual 02. Prüfe den " +
      "Transportverlauf, organisiere die Weiterbeförderung und reagiere auf Störungen.",
    tasks: [
      {
        id: "mission_lindau_1",
        label: "Endhaltestelle bestimmen",
        sourceTaskId: "T1_3", // unveränderte Antwort aus der Studie
        type: "multiple_choice",
        locomotive: "Vectron Dual 02",
        dispatchMessage:
          "Wir haben einen neuen Transportauftrag: Eine Gütersendung muss nach " +
          "**Lindau** gebracht werden. Sie befindet sich momentan auf einem Güterzug " +
          "mit der Lok **Vectron Dual 02**. Prüfe bitte zunächst, wo diese Lok " +
          "ihre Fahrt beendet.",
        question: "Zu welcher Endhaltestelle fährt Lok Vectron Dual 02?",
        options: ["Wustermark", "Trier", "Rheine"],
        correctAnswer: "Wustermark",
        feedback: {
          correct:
            "Richtig! Vectron Dual 02 endet in Wustermark. Da Lindau nicht auf " +
            "dieser Fahrt liegt, benötigen wir eine weitere Verbindung.",
          incorrect: [
            "Das ist noch nicht die Endhaltestelle von Vectron Dual 02. " +
              "Verfolge die Strecke der Lok bis zu ihrem Ende.",
            "Wähle Vectron Dual 02 in der Lokliste aus und prüfe den Endpunkt " +
              "ihrer Route. Er liegt westlich von Berlin.",
          ],
          afterHints:
            "Du kannst es noch einmal versuchen oder dir die Lösung anzeigen lassen.",
          solution:
            "Die gesuchte Endhaltestelle ist Wustermark. Die Gütersendung " +
            "muss auf ihrem Weg nach Lindau deshalb auf einen anderen Zug wechseln.",
        },
      },
      {
        id: "mission_lindau_2",
        label: "Zugposition bestimmen",
        sourceTaskId: "T2_5", // geprüft: Donnerstag, 06:00 Uhr -> Kassel
        type: "multiple_choice",
        locomotive: "Vectron Dual 02",
        time: "Do 06:00 Uhr",
        dispatchMessage:
          "**Vectron Dual 02** fährt also nicht bis **Lindau**. Wir müssen die " +
          "Gütersendung deshalb unterwegs auf einen anderen Zug umladen. " +
          "Für unsere Transportübersicht benötigen wir zunächst den " +
          "planmäßigen Standort der Lok am **Donnerstag um 06:00 Uhr**. " +
          "Kannst du das überprüfen?",
        question:
          "Welche Station erreicht Lok Vectron Dual 02 am Do um 06:00 Uhr?",
        options: ["Kassel", "Neuseddin", "Freiburg im Breisgau"],
        correctAnswer: "Kassel",
        feedback: {
          correct:
            "Richtig! Vectron Dual 02 erreicht um 06:00 Uhr Kassel. " +
            "Damit kommt Kassel als möglicher Umladebahnhof infrage.",
          incorrect: [
            "Diese Station erreicht Vectron Dual 02 nicht zum angegebenen " +
              "Zeitpunkt. Achte auf den Wochentag und die Uhrzeit.",
            "Wähle Vectron Dual 02 aus, stelle die Zeitachse auf Donnerstag, " +
              "06:00 Uhr und prüfe die Position am Streckennetz.",
          ],
          afterHints:
            "Du kannst die Position erneut prüfen oder dir die Lösung anzeigen lassen.",
          solution:
            "Am Donnerstag um 06:00 Uhr erreicht Vectron Dual 02 Kassel. " +
            "Dort könnten wir eine Umladung prüfen.",
        },
      },
      {
        id: "mission_lindau_3",
        label: "Anschlussfahrt bestimmen",
        sourceTaskId: "T4_3", 
        type: "multiple_choice",
        locomotive: "Vectron Dual 02",
        station: "Kassel",
        destination: "Lindau",
        dispatchMessage:
          "Gut, **Vectron Dual 02** befindet sich also in **Kassel**. Das könnte ein " +
          "geeigneter Ort sein, um unsere Gütersendung auf einen anderen Zug " +
          "umzuladen. Prüfe bitte, ob es von **Kassel** aus eine passende " +
          "Anschlussfahrt nach **Lindau** gibt.",
        question:
          "Welche Lok könnte die Gütersendung von Kassel nach Lindau weitertransportieren?",
        options: ["TRAXX Heavy 01", "TRAXX Heavy 03", "TRAXX 02"],
        correctAnswer: "TRAXX 02",
        feedback: {
          correct:
            "Richtig! TRAXX 02 fährt über Kassel nach Lindau. " +
            "Damit haben wir eine passende Anschlussfahrt gefunden.",
          incorrect: [
            "Diese Lok ist nicht die gesuchte Weiterfahrt nach Lindau. " +
              "Vergleiche die Strecken der angebotenen Loks.",
            "Prüfe besonders die Endhaltestellen der drei Loks. " +
              "Die gesuchte Verbindung führt von Kassel nach Lindau.",
          ],
          afterHints:
            "Du kannst weiter suchen oder dir die passende Anschlussfahrt anzeigen lassen.",
          solution:
            "Die passende Anschlussfahrt ist TRAXX 02. Diese Lok fährt " +
            "über Kassel nach Lindau.",
        },
      },
      {
        id: "mission_lindau_4",
        label: "Umleitung finden",
        sourceTaskId: "T3_1", // unveränderte Optionen/Antwort aus der Studie
        type: "multiple_choice",
        locomotive: "TRAXX 02",
        blockedConnection: "Kassel - Bebra",
        dispatchMessage:
          "Sehr gut! Wir haben eine passende Anschlussfahrt gefunden. " +
          "Allerdings gibt es eine neue Störungsmeldung: Die Verbindung " +
          "zwischen **Kassel** und **Bebra** ist gesperrt. Davon ist die geplante " +
          "Weiterfahrt mit **TRAXX 02** betroffen. Finde eine alternative " +
          "Streckenführung, die den gesperrten Abschnitt umgeht.",
        question:
          "Die Verbindung Kassel - Bebra ist gesperrt. Über welche Strecke " +
          "könnte TRAXX 02 umgeleitet werden? Nutze nur bereits bestehende " +
          "Verbindungen zwischen den Stationen.",
        options: [
          "Kassel, Halle (Saale), Erfurt, Bebra",
          "Kassel, Frankfurt am Main, Bebra",
          "Kassel, Magdeburg, Bebra",
        ],
        correctAnswer: "Kassel, Halle (Saale), Erfurt, Bebra",
        feedback: {
          correct:
            "Richtig! Über Halle (Saale) und Erfurt lässt sich die gesperrte " +
            "Verbindung Kassel–Bebra im dargestellten Streckennetz umgehen.",
          incorrect: [
            "Diese Umleitung ist nicht die gesuchte Strecke. Prüfe, ob " +
              "alle aufeinanderfolgenden Stationen durch bestehende " +
              "Verbindungen verbunden sind.",
            "Suche vom Ausgangspunkt Kassel aus zunächst eine Verbindung " +
              "über Halle (Saale) und anschließend über Erfurt nach Bebra.",
          ],
          afterHints:
            "Du kannst die Strecken noch einmal vergleichen oder die Lösung anzeigen lassen.",
          solution:
            "Eine mögliche Umleitung ist Kassel → Halle (Saale) → Erfurt → " +
            "Bebra. Damit wird die gesperrte Direktverbindung umgangen.",
        },
      },
    ],
    completion: {
      dispatchMessage:
        "Vielen Dank für deine Unterstützung! Wir haben den bisherigen " +
        "Transportverlauf geprüft, Kassel als möglichen Umladebahnhof " +
        "identifiziert, eine Anschlussfahrt gefunden und eine Umleitung " +
        "für die gesperrte Strecke untersucht.",
      researchTitle: "Was sagt unsere Forschung?",
      researchText:
        "Du hast vier typische Planungsaufgaben gelöst. Wie unterscheiden " +
        "sich Kartenvisualisierung und Weg-Zeit-Diagramm bei solchen Aufgaben? " +
        "Entdecke die Ergebnisse unserer Studie.",
      researchActionLabel: "Forschung entdecken",
      researchView: "research",
    },
  },
];

export const MISSIONS = addQuestionHighlightsToMissions(RAW_MISSIONS);

/**
 * Reine Auswertungsfunktion; keine Zustandsspeicherung.
 *
 * wrongAttempts = Anzahl falscher Versuche VOR dieser Abgabe.
 * - 1. Fehler: kurze Rückmeldung
 * - 2. Fehler: konkreter Hinweis
 * - ab 3. Fehler: Lösung anzeigen / überspringen anbieten
 * - richtig: Aufgabe kann unabhängig von den früheren Versuchen weitergehen
 *
 * Der UI-State verwaltet selectedAnswer, wrongAttempts und activeTaskIndex.
 */
export function getMissionTaskFeedback(task, selectedAnswer, wrongAttempts = 0) {
  if (!task || task.type !== "multiple_choice") {
    throw new Error("Unbekannter oder nicht unterstützter Aufgabentyp.");
  }

  if (!task.options.includes(selectedAnswer)) {
    return {
      status: "invalid",
      wrongAttempts,
      message: "Bitte wähle zunächst eine der angebotenen Antworten aus.",
      canContinue: false,
      canRevealSolution: false,
      canSkip: false,
    };
  }

  if (selectedAnswer === task.correctAnswer) {
    return {
      status: "correct",
      wrongAttempts,
      message: task.feedback.correct,
      canContinue: true,
      canRevealSolution: false,
      canSkip: false,
    };
  }

  const nextWrongAttempts = wrongAttempts + 1;
  if (nextWrongAttempts <= task.feedback.incorrect.length) {
    return {
      status: "incorrect",
      helpLevel: nextWrongAttempts,
      wrongAttempts: nextWrongAttempts,
      message: task.feedback.incorrect[nextWrongAttempts - 1],
      canContinue: false,
      canRetry: true,
      canRevealSolution: false,
      canSkip: false,
    };
  }

  return {
    status: "solution_available",
    helpLevel: task.feedback.incorrect.length,
    wrongAttempts: nextWrongAttempts,
    message: task.feedback.afterHints,
    canContinue: false,
    canRetry: true,
    canRevealSolution: true,
    canSkip: true,
  };
}

/** Die UI ruft dies erst nach Klick auf „Lösung anzeigen“ auf. */
export function revealMissionTaskSolution(task) {
  return {
    status: "solution_revealed",
    correctAnswer: task.correctAnswer,
    message: task.feedback.solution,
    canContinue: true,
  };
}
