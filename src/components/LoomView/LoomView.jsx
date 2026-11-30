import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import Panzoom from "@panzoom/panzoom";
import LocomotiveLayer from "./LocomotiveLayer";
import "./LoomView.scss";
import stationRoutes from "../../data/station_routes.json";
import schematicSvg from "../../data/15_routes_final.svg?raw";
import geographicSvg from "../../data/15_routes_geo.svg?raw";

const MAP_CONFIG = {
  schematic: {
    svgText: schematicSvg,
    viewBox: "0 0 3010 4020",
  },
  geographic: {
    svgText: geographicSvg,
    viewBox: "0 0 3371.28 4020",
  },
};

const MIN_SCALE = 1;
const MAX_SCALE = 8;

const SvgMap = memo(function SvgMap({ svgText }) {
  return (
    <div
      className="loom-view__svg-map"
      style={{ width: "100%", height: "100%" }}
      dangerouslySetInnerHTML={{ __html: svgText }}
    />
  );
});

function buildStationRouteIndex() {
  return new Map(
    Object.entries(stationRoutes).map(
      ([station, routeIds]) => [station, new Set(routeIds)]
    )
  );
}

const stationToRouteIds = buildStationRouteIndex();

export default function LoomView({
  variant = "schematic",
  selectedRouteIds = [],
  hoveredRoute = null,
  hoveredRouteIds = [],
  onToggleRouteId,
  onSetSelectedRouteIds,
  onClearRouteSelection,
  onRouteIdsHover,
  onRouteIdsLeave,
  routeSelectionClearKey = 0,
  viewportResetKey = 0,
  timeMin = 0,
}) {
  const mapConfig = MAP_CONFIG[variant];
  const loomRef = useRef(null);
  const canvasRef = useRef(null);
  const panzoomRef = useRef(null);
  const didPanRef = useRef(false);

  const selectedRouteIdsRef = useRef(new Set());
  const selectedStationNamesRef = useRef(new Set());
  const hoveredRouteIdsRef = useRef(new Set());
  const externalHoveredRouteIdsRef = useRef(new Set());
  const hoveredStationNameRef = useRef(null);
  const hoverKeyRef = useRef(null);
  const [hoveredRouteIdsForLocos, setHoveredRouteIdsForLocos] = useState([]);

  const applyVisualStateRef = useRef(null);
  const resetViewRef = useRef(null);
  const lastViewportResetKeyRef = useRef(null);
  const lastRouteSelectionClearKeyRef = useRef(routeSelectionClearKey);
  const panEndTimeoutRef = useRef(null);

  // Keep one Panzoom instance; reset it without remounting the SVG.
  useLayoutEffect(() => {
    const container = loomRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return undefined;

    function getFitTransform() {
      const availableWidth = container.clientWidth;
      const availableHeight = container.clientHeight;

      const contentWidth = canvas.offsetWidth;
      const contentHeight = canvas.offsetHeight;

      if (
        !availableWidth ||
        !availableHeight ||
        !contentWidth ||
        !contentHeight
      ) {
        return { scale: 1, x: 0, y: 0 };
      }

      const padding = 12;

      // Scale uniformly so the entire map fits.
      const scale = Math.min(
        1,
        (availableWidth - 2 * padding) / contentWidth,
        (availableHeight - 2 * padding) / contentHeight
      );

      const safeScale = Math.max(0.01, scale);

      // Panzoom uses a centered transform origin for HTML elements.
      const x = (availableWidth - contentWidth) / (2 * safeScale);
      const y = (availableHeight - contentHeight) / (2 * safeScale);

      return { scale: safeScale, x, y };
    }

    const initialFit = getFitTransform();

    const panzoom = Panzoom(canvas, {
      minScale: initialFit.scale,
      maxScale: MAX_SCALE,
      startScale: initialFit.scale,
      startX: initialFit.x,
      startY: initialFit.y,
      canvas: true,
      cursor: "grab",

      handleStartEvent: (event) => {
        const isMousePointer =
          event.pointerType === "mouse" ||
          event.type === "mousedown";

        if (!isMousePointer) event.preventDefault();
        event.stopPropagation();
      },
    });

    panzoomRef.current = panzoom;

    function resetView(animate = false) {
      const fit = getFitTransform();

      panzoom.setOptions({ minScale: fit.scale });
      panzoom.zoom(fit.scale, { animate: false });
      panzoom.pan(fit.x, fit.y, {
        animate,
        relative: false,
      });
    }

    resetViewRef.current = resetView;

    // Wheel zoom around the pointer, constrained to the original scale limits.
    function handleWheel(event) {
      event.preventDefault();
      event.stopPropagation();

      const currentScale = panzoom.getScale();
      const zoomFactor = event.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextScale = Math.min(
        MAX_SCALE,
        Math.max(
          getFitTransform().scale,
          currentScale * zoomFactor
        )
      );
      if (nextScale === currentScale) return;

      const canvasRect = canvas.getBoundingClientRect();
      const focalX = Math.min(
        canvasRect.right,
        Math.max(canvasRect.left, event.clientX)
      );
      const focalY = Math.min(
        canvasRect.bottom,
        Math.max(canvasRect.top, event.clientY)
      );
      panzoom.zoomToPoint(
        nextScale,
        { clientX: focalX, clientY: focalY },
        { animate: false }
      );
    }

    function handleDoubleClick(event) {
      event.preventDefault();
      resetView(true);
    }

    function handlePanStart() {
      didPanRef.current = false;
    }

    function handlePan() {
      didPanRef.current = true;
    }

    function handlePanEnd() {
      // Keep this guard so a drag is not also interpreted as a route click.
      if (panEndTimeoutRef.current !== null) {
        window.clearTimeout(panEndTimeoutRef.current);
      }
      panEndTimeoutRef.current = window.setTimeout(() => {
        didPanRef.current = false;
        panEndTimeoutRef.current = null;
      }, 0);
    }

    function handleResize() {
      resetView(false);
    }

    container.addEventListener("wheel", handleWheel, { passive: false });
    container.addEventListener("dblclick", handleDoubleClick);
    canvas.addEventListener("panzoomstart", handlePanStart);
    canvas.addEventListener("panzoompan", handlePan);
    canvas.addEventListener("panzoomend", handlePanEnd);
    const resizeObserver = new ResizeObserver(() => {
      resetView(false);
    });

    resizeObserver.observe(container);

    return () => {
      container.removeEventListener("wheel", handleWheel);
      container.removeEventListener("dblclick", handleDoubleClick);
      canvas.removeEventListener("panzoomstart", handlePanStart);
      canvas.removeEventListener("panzoompan", handlePan);
      canvas.removeEventListener("panzoomend", handlePanEnd);
      resizeObserver.disconnect();
      if (panEndTimeoutRef.current !== null) {
        window.clearTimeout(panEndTimeoutRef.current);
        panEndTimeoutRef.current = null;
      }
      didPanRef.current = false;
      resetViewRef.current = null;
      panzoom.destroy();
      panzoomRef.current = null;
    };
  }, []);

  // Explicit viewport reset from App; keep existing Panzoom/SVG mounted.
  useLayoutEffect(() => {
    if (lastViewportResetKeyRef.current === viewportResetKey) return undefined;
    lastViewportResetKeyRef.current = viewportResetKey;
    resetViewRef.current?.(false);
    return () => {
      if (lastViewportResetKeyRef.current === viewportResetKey) {
        lastViewportResetKeyRef.current = null;
      }
    };
  }, [viewportResetKey]);

  // Route/station hover, selection and highlighting
  useEffect(() => {
    const container = loomRef.current;
    if (!container) return;

    function getStationName(target) {
      return target.dataset.stationName ?? target.dataset.value ?? null;
    }

    function getRouteIdsForStationName(stationName) {
      if (!stationName) return new Set();

      const fromIndex = stationToRouteIds.get(stationName);
      if (fromIndex?.size) return new Set(fromIndex);

      return new Set();
    }

    function getRouteIdsForTarget(target) {
      if (!target) return new Set();

      const { kind, routeId } = target.dataset;

      if (kind === "route" && routeId) {
        return new Set([routeId]);
      }

      if (kind === "station") {
        return getRouteIdsForStationName(
          getStationName(target)
        );
      }

      return new Set();
    }

    function getActiveRouteIds() {
      const activeRouteIds = new Set();

      selectedRouteIdsRef.current.forEach((id) =>
        activeRouteIds.add(id)
      );

      hoveredRouteIdsRef.current.forEach((id) =>
        activeRouteIds.add(id)
      );

      externalHoveredRouteIdsRef.current.forEach((id) =>
        activeRouteIds.add(id)
      );

      selectedStationNamesRef.current.forEach((stationName) => {
        getRouteIdsForStationName(stationName).forEach((id) =>
          activeRouteIds.add(id)
        );
      });

      return activeRouteIds;
    }

    // helper to render hovered/selected routes on top of the SVG
    function bringActiveElementsToFront(activeRouteIds) {
      if (!activeRouteIds.size) return;

      const svg = container.querySelector("svg");
      if (!svg) return;

      let foregroundGroup = svg.querySelector("#loom-active-element-layer");

      if (!foregroundGroup) {
        foregroundGroup = document.createElementNS(
          "http://www.w3.org/2000/svg",
          "g"
        );
        foregroundGroup.setAttribute("id", "loom-active-element-layer");
        foregroundGroup.setAttribute("data-injected-layer", "active-elements");
        svg.appendChild(foregroundGroup);
      }

      function routeSelectorFor(routeIds) {
        return [...routeIds]
          .map(
            (routeId) =>
              `[data-kind="route"][data-route-id="${CSS.escape(routeId)}"]`
          )
          .join(",");
      }

      const routeSelector = routeSelectorFor(activeRouteIds);
      if (!routeSelector) return;

      const activeRouteEls = [...container.querySelectorAll(routeSelector)];

      const activeOutlines = activeRouteEls.filter((el) =>
        el.classList.contains("route-outline")
      );

      const activeVisibleRoutes = activeRouteEls.filter(
        (el) =>
          !el.classList.contains("route-outline") &&
          !el.classList.contains("interactive-route-hitarea")
      );

      const activeRouteHitareas = activeRouteEls.filter((el) =>
        el.classList.contains("interactive-route-hitarea")
      );

      const activeStationEls = [
        ...container.querySelectorAll('[data-kind="station"]'),
      ].filter((el) => {
        const stationName =
          el.dataset.stationName ?? el.dataset.value ?? null;

        if (!stationName) return false;

        const stationRouteIds = getRouteIdsForStationName(stationName);

        return [...stationRouteIds].some((routeId) =>
          activeRouteIds.has(routeId)
        );
      });

      const activeStationVisuals = activeStationEls.filter(
        (el) => !el.classList.contains("interactive-station-hitarea")
      );

      const activeStationHitareas = activeStationEls.filter((el) =>
        el.classList.contains("interactive-station-hitarea")
      );

      // SVG render order: later = visually on top.
      // Keep hitareas last for interaction, but station hitareas after route hitareas
      // so stations remain clickable where they overlap routes.
      [
        ...activeOutlines,
        ...activeVisibleRoutes,
        ...activeStationVisuals,
        ...activeRouteHitareas,
        ...activeStationHitareas,
      ].forEach((el) => {
        foregroundGroup.appendChild(el);
      });
    }

    function applyVisualState() {
      const activeRouteIds = getActiveRouteIds();

      const hasActiveStation =
        selectedStationNamesRef.current.size > 0 ||
        hoveredStationNameRef.current != null;

      const isFiltering = activeRouteIds.size > 0 || hasActiveStation;

      const liveRouteEls = [
        ...container.querySelectorAll('[data-kind="route"][data-route-id]'),
      ];

      const liveStationEls = [
        ...container.querySelectorAll('[data-kind="station"]'),
      ];

      liveRouteEls.forEach((el) => {
        const routeId = el.dataset.routeId;
        const isActive = routeId && activeRouteIds.has(routeId);

        const isSelected =
          routeId &&
          (selectedRouteIdsRef.current.has(routeId) ||
            [...selectedStationNamesRef.current].some((stationName) =>
              getRouteIdsForStationName(stationName).has(routeId)
            ));

        const isHovered =
          routeId &&
          (
            hoveredRouteIdsRef.current.has(routeId) ||
            externalHoveredRouteIdsRef.current.has(routeId)
          );

        el.classList.toggle("is-active", Boolean(isActive));
        el.classList.toggle("is-muted", isFiltering && !isActive);
        el.classList.toggle("is-selected", Boolean(isSelected));
        el.classList.toggle("is-hovered", Boolean(isHovered));
      });

      liveStationEls.forEach((el) => {
        const stationName = getStationName(el);
        const stationRouteIds = getRouteIdsForStationName(stationName);

        const belongsToActiveRoute = [...stationRouteIds].some((routeId) =>
          activeRouteIds.has(routeId)
        );

        const isSelected =
          stationName && selectedStationNamesRef.current.has(stationName);

        const isHovered =
          stationName && hoveredStationNameRef.current === stationName;

        const isActive = belongsToActiveRoute || isSelected || isHovered;

        el.classList.toggle("is-active", Boolean(isActive));
        el.classList.toggle("is-muted", isFiltering && !isActive);
        el.classList.toggle("is-selected", Boolean(isSelected));
        el.classList.toggle("is-hovered", Boolean(isHovered));
      });

      bringActiveElementsToFront(activeRouteIds);
    }

    applyVisualStateRef.current = applyVisualState;

    function getInteractiveTarget(event) {
      const path = event.composedPath?.() ?? [];

      for (const item of path) {
        if (!(item instanceof Element)) continue;
        if (!container.contains(item)) continue;

        const target = item.closest?.("[data-kind]");
        if (!target || !container.contains(target)) continue;

        const kind = target.dataset.kind;
        if (kind === "route" || kind === "station" || kind === "locomotive") {
          return target;
        }
      }

      if (event.target instanceof Element) {
        const target = event.target.closest("[data-kind]");

        if (target && container.contains(target)) {
          const kind = target.dataset.kind;
          if (kind === "route" || kind === "station") {
            return target;
          }
        }
      }

      return null;
    }

    function handlePointerMove(event) {
      const target = getInteractiveTarget(event);

      if (!target) {
        if (hoverKeyRef.current !== null) {
          hoverKeyRef.current = null;
          hoveredRouteIdsRef.current = new Set();
          hoveredStationNameRef.current = null;

          setHoveredRouteIdsForLocos([]);
          onRouteIdsLeave?.();

          applyVisualState();
        }

        return;
      }

      const kind = target.dataset.kind;

      if (kind === "locomotive") {
        return;
      }

      const stationName =
        kind === "station"
          ? getStationName(target)
          : null;

      const routeId =
        kind === "route"
          ? target.dataset.routeId
          : null;

      const hoverKey =
        kind === "route"
          ? `route:${routeId}`
          : `station:${stationName}`;

      if (hoverKeyRef.current === hoverKey) return;

      hoverKeyRef.current = hoverKey;
      hoveredStationNameRef.current = null;
      hoveredRouteIdsRef.current = new Set();

      if (kind === "route" && routeId) {
        hoveredRouteIdsRef.current.add(routeId);
      }

      if (kind === "station" && stationName) {
        hoveredStationNameRef.current = stationName;
        hoveredRouteIdsRef.current =
          getRouteIdsForTarget(target);
      }

      const hoveredRouteIds = [
        ...hoveredRouteIdsRef.current,
      ];

      // Used for locomotives inside the map.
      setHoveredRouteIdsForLocos(hoveredRouteIds);

      // Used by App and therefore by the sidebar.
      onRouteIdsHover?.(hoveredRouteIds);

      applyVisualState();
    }

    function handlePointerLeave() {
      hoverKeyRef.current = null;
      hoveredRouteIdsRef.current = new Set();
      hoveredStationNameRef.current = null;

      setHoveredRouteIdsForLocos([]);
      onRouteIdsLeave?.();

      applyVisualState();
    }

    function handleClick(event) {
      if (didPanRef.current) return;
      const target = getInteractiveTarget(event);

      // Background clicks clear the selection and its visual highlighting.
      if (!target) {
        const hadSelection =
          selectedRouteIdsRef.current.size > 0 ||
          selectedStationNamesRef.current.size > 0;
        selectedRouteIdsRef.current.clear();
        selectedStationNamesRef.current.clear();
        applyVisualState();
        if (hadSelection) onClearRouteSelection?.();
        return;
      }

      const { kind } = target.dataset;
      if (kind === "locomotive") {
        // Preserve the existing behavior: do not select routes from map markers.
        event.preventDefault();
        event.stopPropagation();
        return;
      }

      if (kind === "route") {
        const routeId = target.dataset.routeId;
        if (!routeId) return;
        // App is the single source of truth for selected routes.
        onToggleRouteId?.(routeId);
        return;
      }

      if (kind === "station") {
        const stationName = getStationName(target);
        if (!stationName) return;

        const relatedRouteIds = [...getRouteIdsForTarget(target)].map(String);
        if (relatedRouteIds.length === 0) return;

        const currentSelectedRouteIds = [...selectedRouteIdsRef.current].map(String);
        const currentSelectedRouteIdSet = new Set(currentSelectedRouteIds);
        const allRelatedRoutesAlreadySelected = relatedRouteIds.every(
          (routeId) => currentSelectedRouteIdSet.has(routeId)
        );
        const nextSelectedRouteIdSet = new Set(currentSelectedRouteIds);

        if (allRelatedRoutesAlreadySelected) {
          relatedRouteIds.forEach((routeId) => nextSelectedRouteIdSet.delete(routeId));
        } else {
          relatedRouteIds.forEach((routeId) => nextSelectedRouteIdSet.add(routeId));
        }

        // Station selection updates the shared route state (not a separate list).
        selectedStationNamesRef.current.clear();
        onSetSelectedRouteIds?.([...nextSelectedRouteIdSet]);
      }
    }

    container.addEventListener("pointermove", handlePointerMove, true);
    container.addEventListener("pointerleave", handlePointerLeave, true);
    container.addEventListener("click", handleClick, true);

    applyVisualState();

    return () => {
      container.removeEventListener("pointermove", handlePointerMove, true);
      container.removeEventListener("pointerleave", handlePointerLeave, true);
      container.removeEventListener("click", handleClick, true);

      applyVisualStateRef.current = null;
    };
  }, [
    onToggleRouteId,
    onSetSelectedRouteIds,
    onClearRouteSelection,
    onRouteIdsHover,
    onRouteIdsLeave,
  ]);

  // Synchronize route selections coming from App / ResourcesView.
  useLayoutEffect(() => {
    selectedRouteIdsRef.current =
      new Set(selectedRouteIds);

    applyVisualStateRef.current?.();
  }, [selectedRouteIds]);

  useLayoutEffect(() => {
    externalHoveredRouteIdsRef.current = new Set(
      [hoveredRoute, ...hoveredRouteIds]
        .filter((id) => id != null)
        .map(String)
    );

    applyVisualStateRef.current?.();
  }, [hoveredRoute, hoveredRouteIds]);

  // Clear internal hover/station state only on an explicit reset signal.
  useLayoutEffect(() => {
    if (
      lastRouteSelectionClearKeyRef.current ===
      routeSelectionClearKey
    ) {
      return;
    }

    lastRouteSelectionClearKeyRef.current =
      routeSelectionClearKey;

    selectedRouteIdsRef.current.clear();
    selectedStationNamesRef.current.clear();
    hoveredRouteIdsRef.current.clear();
    hoveredStationNameRef.current = null;
    hoverKeyRef.current = null;

    setHoveredRouteIdsForLocos([]);
    applyVisualStateRef.current?.();
  }, [routeSelectionClearKey]);

  return (
    <section className="loom-view-panel">
      <div ref={loomRef} className="loom-view">
        <div className="loom-view__stage">
          <div
            ref={canvasRef}
            className="loom-view__canvas"
          >
            <SvgMap svgText={mapConfig.svgText} />

            <svg
              className="locomotive-overlay"
              viewBox={mapConfig.viewBox}
              preserveAspectRatio="xMidYMid meet"
              aria-hidden="true"
            >
            <LocomotiveLayer
              variant={variant}
              timeMin={timeMin}
              selectedRouteIds={selectedRouteIds}
              hoveredRouteIds={[
                ...new Set(
                  [
                    ...hoveredRouteIdsForLocos,
                    ...hoveredRouteIds,
                    hoveredRoute,
                  ]
                    .filter((id) => id != null)
                    .map(String)
                ),
              ]}
            />
            </svg>
          </div>
        </div>
      </div>
    </section>
  );
}