import MissionSidePanel from "./MissionPanel";
import ResearchPanel from "./ResearchPanel";
import ExplorePanel from "./ExplorePanel";

export default function ContextPanel({
  section = "missions",
  onSectionChange,
}) {
  const activeSection = ["explore", "missions", "research"].includes(section)
    ? section
    : "missions";

  return (
    <>
      {/* Freie Erkundung als eigenständige Komponente. */}
      {activeSection === "explore" && (
        <ExplorePanel />
      )}

      {/* Mission bleibt gemountet, damit der Fortschritt
          beim Tab-Wechsel erhalten bleibt. */}
      <div
        className="mission-panel-host"
        hidden={activeSection !== "missions"}
      >
        <MissionSidePanel
          missionId="mission_lindau"
          onOpenResearch={(targetSection) =>
            onSectionChange?.(targetSection || "research")
          }
          onExit={() => onSectionChange?.("explore")}
        />
      </div>

      {/* Forschungspanel als eigenständige Komponente. */}
      <div
        className="research-panel-host"
        hidden={activeSection !== "research"}
      >
        <ResearchPanel />
      </div>
    </>
  );
}