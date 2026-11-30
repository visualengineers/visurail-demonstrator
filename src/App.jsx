import { useCallback, useEffect, useState } from "react";
import "./App.scss";
import logo from "./assets/vesba_logo_black.png";

import LoomView from "./components/LoomView/LoomView";
import SpaceTimeView from "./components/SpaceTimeView/SpaceTimeView";
import ResourcesView from "./components/ResourcesView/ResourcesView";
import TimeAxis from "./components/TimeAxis/TimeAxis";

import TopBar from "./components/Showcase/TopBar";
import ContextPanel from "./components/Showcase/ContextPanel";

const ACTIVE_DATASET_KEY = "study_routes";
const MAX_SELECTED_ROUTES = 15;
const TIME_STEP_MIN = 5;
const WEEK_END_MIN = 10075;
const PLAYBACK_INTERVAL_MS = 15;

const INITIAL_VIEW = "split";
const INITIAL_SECTION = "missions";

const VIEW_OPTIONS = [
  { id: "geographic", label: "Geografische Karte" },
  { id: "schematic", label: "Schematische Karte" },
  { id: "diagram", label: "Weg-Zeit-Diagramm" },
];

const INITIAL_SPLIT_VIEWS = ["schematic", "diagram"];

export default function App() {
  const [viewMode, setViewMode] = useState(INITIAL_VIEW);
  const [splitViews, setSplitViews] = useState(INITIAL_SPLIT_VIEWS);
  const [splitViewOrder, setSplitViewOrder] = useState(INITIAL_SPLIT_VIEWS);
  const [section, setSection] = useState(INITIAL_SECTION);

  // Shared interaction state for map, diagram and resources sidebar.
  const [selectedRouteIds, setSelectedRouteIds] = useState([]);
  const [hoveredRoute, setHoveredRoute] = useState(null);
  const [hoveredRouteIds, setHoveredRouteIds] = useState([]);
  const [routeSelectionClearKey, setRouteSelectionClearKey] = useState(0);
  const [viewportResetKey, setViewportResetKey] = useState(0);

  const [selectedTimeMin, setSelectedTimeMin] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const isSplit = viewMode === "split";

  const activeViews = isSplit
    ? splitViews
    : [viewMode];

  const showMap = activeViews.some(
    (view) => view === "schematic" || view === "geographic"
  );

  // Time playback is available whenever a map is visible.
  useEffect(() => {
    if (!isPlaying || !showMap) return;

    const intervalId = window.setInterval(() => {
      setSelectedTimeMin((previousTimeMin) =>
        Math.min(
          previousTimeMin + TIME_STEP_MIN,
          WEEK_END_MIN
        )
      );
    }, PLAYBACK_INTERVAL_MS);

    return () => window.clearInterval(intervalId);
  }, [isPlaying, showMap]);

  // Stop playback at the end of the week.
  useEffect(() => {
    if (selectedTimeMin >= WEEK_END_MIN) {
      setIsPlaying(false);
    }
  }, [selectedTimeMin]);

  const handleTogglePlayback = useCallback(() => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (selectedTimeMin >= WEEK_END_MIN) {
      setSelectedTimeMin(0);
    }
    setIsPlaying(true);
  }, [isPlaying, selectedTimeMin]);

  const handleTimePreview = useCallback((selection) => {
    setSelectedTimeMin(selection.timeMin);
  }, []);

  const handleTimeSelect = useCallback((selection) => {
    setSelectedTimeMin(selection.timeMin);
  }, []);

  const handleRouteHover = useCallback((routeId) => {
    if (routeId == null) return;
    setHoveredRouteIds([]);
    setHoveredRoute(String(routeId));
  }, []);

  const handleRouteLeave = useCallback((routeId) => {
    setHoveredRoute((current) => {
      if (current == null) return null;
      if (routeId != null && String(current) !== String(routeId)) return current;
      return null;
    });
  }, []);

  const handleRouteIdsHover = useCallback((routeIds) => {
    const uniqueIds = [
      ...new Set((routeIds ?? []).filter((id) => id != null).map(String)),
    ];
    setHoveredRoute(null);
    setHoveredRouteIds(uniqueIds);
  }, []);

  const handleRouteIdsLeave = useCallback(() => {
    setHoveredRouteIds([]);
  }, []);

  const handleToggleRouteId = useCallback((routeId) => {
    if (routeId == null) return;
    const id = String(routeId);

    setSelectedRouteIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((selectedId) => selectedId !== id);
      }
      if (previous.length >= MAX_SELECTED_ROUTES) return previous;
      return [...previous, id];
    });
  }, []);

  const handleSetSelectedRouteIds = useCallback((routeIds) => {
    const uniqueIds = [
      ...new Set((routeIds ?? []).filter((id) => id != null).map(String)),
    ];
    setSelectedRouteIds(uniqueIds.slice(0, MAX_SELECTED_ROUTES));
  }, []);

  const handleClearRouteSelection = useCallback(() => {
    setSelectedRouteIds([]);
    setHoveredRoute(null);
    setHoveredRouteIds([]);
    setRouteSelectionClearKey((key) => key + 1);
  }, []);

  const handleResetVisualization = useCallback(() => {
    // Restore the default visualization setup.
    setViewMode(INITIAL_VIEW);
    setSplitViews([...INITIAL_SPLIT_VIEWS]);
    setSplitViewOrder([...INITIAL_SPLIT_VIEWS]);

    // Clear interaction state.
    handleClearRouteSelection();
    setViewportResetKey((key) => key + 1);

    // Reset time and playback.
    setSelectedTimeMin(0);
    setIsPlaying(false);
  }, [handleClearRouteSelection]);

  const handleChangeView = useCallback((nextView) => {
    const validViews = VIEW_OPTIONS.map((option) => option.id);

    if (nextView !== "split" && !validViews.includes(nextView)) {
      return;
    }

    if (nextView === "split") {
      if (viewMode === "split") {
        // Return to the left visualization.
        setViewMode(splitViews[0]);
      } else {
        // Keep the current visualization and add a second one.
        const secondView =
          splitViews.find((view) => view !== viewMode) ??
          validViews.find((view) => view !== viewMode);

        setSplitViews([viewMode, secondView]);
        setSplitViewOrder([viewMode, secondView]);
        setViewMode("split");
      }
    } else if (viewMode === "split" && splitViews.includes(nextView)) {
      // Hide the clicked visualization and keep the remaining one.
      const remainingView = splitViews.find((view) => view !== nextView);

      setViewMode(remainingView);

    } else if (viewMode === "split") {

      // Identify the visualization that has been active longest.
      const oldestView = splitViewOrder[0];

      // Replace it without changing the position of the remaining view.
      setSplitViews((previous) =>
        previous.map((view) =>
          view === oldestView ? nextView : view
        )
      );

      // Update activation order independently of spatial order.
      setSplitViewOrder((previous) => [
        ...previous.filter((view) => view !== oldestView),
        nextView,
      ]);
    } else {
      // Switch between individual visualizations.
      if (viewMode === nextView) return;

      setViewMode(nextView);
    }

    // Clear hover state and pause playback.
    setHoveredRoute(null);
    setHoveredRouteIds([]);
    setIsPlaying(false);

    // Keep selected routes and time position.
  }, [viewMode, splitViews, splitViewOrder]);

  function renderVisualization(view, panelIndex) {
    if (view === "diagram") {
      return (
        <SpaceTimeView
          key={`diagram-${panelIndex}`}
          selectedRouteIds={selectedRouteIds}
          hoveredRoute={hoveredRoute}
          hoveredRouteIds={hoveredRouteIds}
          viewportResetKey={viewportResetKey}
          onToggleRouteId={handleToggleRouteId}
          onRouteHover={handleRouteHover}
          onRouteLeave={handleRouteLeave}
          onRouteIdsHover={handleRouteIdsHover}
          onRouteIdsLeave={handleRouteIdsLeave}
          onClearRouteSelection={handleClearRouteSelection}
        />
      );
    }

    return (
      <LoomView
        key={`loom-${panelIndex}-${view}`}
        variant={view}
        selectedRouteIds={selectedRouteIds}
        hoveredRoute={hoveredRoute}
        hoveredRouteIds={hoveredRouteIds}
        onToggleRouteId={handleToggleRouteId}
        onSetSelectedRouteIds={handleSetSelectedRouteIds}
        onClearRouteSelection={handleClearRouteSelection}
        onRouteIdsHover={handleRouteIdsHover}
        onRouteIdsLeave={handleRouteIdsLeave}
        routeSelectionClearKey={routeSelectionClearKey}
        viewportResetKey={viewportResetKey}
        timeMin={selectedTimeMin}
      />
    );
  }

  return (
    <div className="showcase showcase--without-timeline">
      <aside className="showcase__sidebar" aria-label="Lokomotiven">
        <div className="showcase__brand">
          <img className="showcase__logo" src={logo} alt="vesba" />
          <span className="showcase__brand-name">VisuRail</span>
        </div>

        <div className="showcase__resources">
          <ResourcesView
            activeDatasetKey={ACTIVE_DATASET_KEY}
            selectedRouteIds={selectedRouteIds}
            hoveredRoute={hoveredRoute}
            hoveredRouteIds={hoveredRouteIds}
            onToggleRouteId={handleToggleRouteId}
            onRouteHover={handleRouteHover}
            onRouteLeave={handleRouteLeave}
            onClearRouteSelection={handleClearRouteSelection}
            condition={viewMode === "diagram" ? "spacetime" : "map"}
          />
        </div>
      </aside>

      <TopBar
        viewMode={viewMode}
        activeViews={activeViews}
        onViewChange={handleChangeView}
        onReset={handleResetVisualization}
        section={section}
        onSectionChange={setSection}
      />

      <main
        className="showcase__workspace"
        aria-label="Visualisierung"
      >
        <div
          className={`showcase__views ${
            isSplit ? "showcase__views--split" : ""
          }`}
        >
          {activeViews.map((view, panelIndex) => {
            const isMap = view !== "diagram";

            return (
              <div
                key={`panel-${panelIndex}`}
                className={`showcase__view ${
                  isMap
                    ? "showcase__view--schematic"
                    : "showcase__view--diagram"
                }`}
                aria-label={
                  VIEW_OPTIONS.find(
                    (option) => option.id === view
                  )?.label
                }
              >

                {isMap ? (
                  <>
                    <div className="showcase__schematic-canvas">
                      {renderVisualization(view, panelIndex)}
                    </div>

                    <div className="showcase__timeline showcase__timeline--inline">
                      <TimeAxis
                        selectedTimeMin={selectedTimeMin}
                        isPlaying={isPlaying}
                        onTogglePlayback={handleTogglePlayback}
                        onTimePreview={handleTimePreview}
                        onTimeSelect={handleTimeSelect}
                      />
                    </div>
                  </>
                ) : (
                  <div className="showcase__view-canvas">
                    {renderVisualization(view, panelIndex)}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </main>

      <aside className="showcase__context" aria-label="Informationen und Aufgaben">
       <ContextPanel
          section={section}
          onSectionChange={setSection}
        />
      </aside>
    </div>
  );
}
