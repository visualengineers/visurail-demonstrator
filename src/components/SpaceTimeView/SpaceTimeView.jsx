import { useEffect, useLayoutEffect, useRef } from "react";
import { Runtime } from "@observablehq/runtime";
import * as d3 from "d3";
import { Inspector } from "@observablehq/inspector";
import notebook from "../../observable/space-time/diagrammStudie.js";
//import notebook from "https://api.observablehq.com/d/6efa47cae88da2cb.js?v=4";
import "./SpaceTimeView.scss";

function normalizeId(value) {
  return value == null || value === "" ? null : String(value);
}

function isRouteLinkedKind(kind) {
  return (
    kind === "route" ||
    kind === "locomotive" ||
    kind === "station"
  );
}

function getRouteId(target) {
  return normalizeId(target?.dataset?.routeId);
}

function getRouteIds(target) {
  const serializedRouteIds =
    target?.dataset?.routeIds;

  if (serializedRouteIds) {
    try {
      const parsedRouteIds =
        JSON.parse(serializedRouteIds);

      if (Array.isArray(parsedRouteIds)) {
        return [
          ...new Set(
            parsedRouteIds
              .map(normalizeId)
              .filter((routeId) => routeId != null)
          ),
        ];
      }
    } catch (error) {
      console.error(
        "Could not parse data-route-ids:",
        serializedRouteIds,
        error
      );
    }
  }

  const routeId = getRouteId(target);

  return routeId == null ? [] : [routeId];
}

function getInteractiveTarget(event, container) {
  const target = event.target.closest("[data-kind]");

  if (!target || !container.contains(target)) {
    return null;
  }

  return target;
}

export default function SpaceTimeView({
  selectedRouteIds = [],
  hoveredRoute = null,
  hoveredRouteIds = [],
  viewportResetKey = 0,
  onToggleRouteId,
  onRouteHover,
  onRouteLeave,
  onRouteIdsHover,
  onRouteIdsLeave,
  onClearRouteSelection,
}) {
  const diagramRef = useRef(null);
  const selectedRouteIdsRef = useRef(selectedRouteIds);
  const hoveredRouteRef = useRef(hoveredRoute);

  // Use refs so Observable event listeners do not need to be reattached.
  const callbacksRef = useRef({
    onToggleRouteId,
    onRouteHover,
    onRouteLeave,
    onRouteIdsHover,
    onRouteIdsLeave,
    onClearRouteSelection,
  });
  callbacksRef.current = {
    onToggleRouteId,
    onRouteHover,
    onRouteLeave,
    onRouteIdsHover,
    onRouteIdsLeave,
    onClearRouteSelection,
  };

  const diagramReadyRef = useRef(false);
  const pendingResetRef = useRef(false);
  const automaticResetRef = useRef(false);
  const lastViewportResetKeyRef = useRef(null);
  selectedRouteIdsRef.current = selectedRouteIds;
  hoveredRouteRef.current = hoveredRoute;

  // Observable already supports double-click reset. Reuse it without remount.
  function resetObservableDiagram() {
    const svg = diagramRef.current?.querySelector("svg");
    if (!svg) return false;
    automaticResetRef.current = true;
    try {
      svg.dispatchEvent(
        new MouseEvent("dblclick", {
          bubbles: true,
          cancelable: true,
          view: window,
        })
      );
    } finally {
      automaticResetRef.current = false;
    }
    return true;
  }

  useEffect(() => {
    const container = diagramRef.current;
    if (!container) return;

    const runtime = new Runtime({ d3: () => d3 });
    const inspector = new Inspector(container);
    let disposed = false;

    runtime.module(notebook, (name) => {
      if (name !== "diagramm_studie") return null;
      return {
        pending() {
          inspector.pending();
        },
        fulfilled(value) {
          inspector.fulfilled(value);
          if (disposed) return;
          diagramReadyRef.current = true;
          if (!pendingResetRef.current) return;
          pendingResetRef.current = false;
          if (!resetObservableDiagram()) {
            console.error("Observable diagram reset failed: SVG not found.");
          }
        },
        rejected(error) {
          inspector.rejected(error);
        },
      };
    });

    function handleClick(event) {
      const {
        onToggleRouteId,
        onRouteLeave,
        onRouteIdsLeave,
        onClearRouteSelection,
      } = callbacksRef.current;
      const target = getInteractiveTarget(event, container);

      if (!target) {
        const hadSelection = selectedRouteIdsRef.current.some(
          (routeId) => routeId != null
        );
        if (hadSelection) {
          hoveredRouteRef.current = null;
          onRouteIdsLeave?.();
          onClearRouteSelection?.();
        }
        return;
      }

      const { kind } = target.dataset;
      const routeId = getRouteId(target);
      const routeIds = getRouteIds(target);
      const selectedRouteIdSet = new Set(
        selectedRouteIdsRef.current.filter((id) => id != null).map(String)
      );

      if (kind === "station-axis" && routeIds.length > 0) {
        const allRelatedRoutesSelected = routeIds.every((id) =>
          selectedRouteIdSet.has(id)
        );
        // Select all related routes, or deselect all if already selected.
        // Independently selected routes remain selected when adding a station.
        const routeIdsToToggle = allRelatedRoutesSelected
          ? routeIds.filter((id) => selectedRouteIdSet.has(id))
          : routeIds.filter((id) => !selectedRouteIdSet.has(id));
        for (const id of routeIdsToToggle) onToggleRouteId?.(id);
      } else if (isRouteLinkedKind(kind) && routeId != null) {
        onToggleRouteId?.(routeId);
        // Show selected rather than hovered styling immediately after clicking.
        hoveredRouteRef.current = null;
        onRouteLeave?.(routeId);
      }
    }

    function handleDoubleClick(event) {
      // Programmatic resets should not clear the App selection.
      if (automaticResetRef.current || !event.isTrusted) return;
      if (!(event.target instanceof Element)) return;
      const svg = event.target.closest("svg");
      if (!svg || !container.contains(svg)) return;
      hoveredRouteRef.current = null;
      callbacksRef.current.onClearRouteSelection?.();
    }

    function handlePointerOver(event) {
      const {
        onRouteIdsHover,
        onRouteHover,
      } = callbacksRef.current;
      const target = getInteractiveTarget(
        event,
        container
      );

      if (!target) return;

      const previousInteractiveTarget =
        event.relatedTarget?.closest?.("[data-kind]");

      if (previousInteractiveTarget === target) {
        return;
      }

      const { kind } = target.dataset;

      /*
      * A station-axis label can represent several routes.
      * Send all of them to React for the sidebar hover state.
      */
      if (kind === "station-axis") {
        onRouteIdsHover?.(getRouteIds(target));
        return;
      }

      if (!isRouteLinkedKind(kind)) {
        return;
      }

      const routeId = getRouteId(target);

      if (routeId == null) return;

      onRouteHover?.(routeId);
    }

    function handlePointerOut(event) {
      const {
        onRouteIdsLeave,
        onRouteLeave,
      } = callbacksRef.current;
      const target = getInteractiveTarget(
        event,
        container
      );

      if (!target) return;

      const nextInteractiveTarget =
        event.relatedTarget?.closest?.("[data-kind]");

      if (nextInteractiveTarget === target) {
        return;
      }

      const { kind } = target.dataset;

      if (kind === "station-axis") {
        onRouteIdsLeave?.();
        return;
      }

      if (!isRouteLinkedKind(kind)) {
        return;
      }

      const routeId = getRouteId(target);

      if (routeId == null) return;

      const currentlyHoveredRouteId = normalizeId(
        hoveredRouteRef.current
      );

      if (
        currentlyHoveredRouteId == null ||
        currentlyHoveredRouteId === routeId
      ) {
        onRouteLeave?.(routeId);
      }
    }

    container.addEventListener("click", handleClick, true);
    container.addEventListener("dblclick", handleDoubleClick, true);
    container.addEventListener("pointerover", handlePointerOver, true);
    container.addEventListener("pointerout", handlePointerOut, true);


    return () => {
      container.removeEventListener("click", handleClick, true);
      container.removeEventListener("dblclick", handleDoubleClick, true);
      container.removeEventListener("pointerover", handlePointerOver, true);
      container.removeEventListener("pointerout", handlePointerOut, true);

      disposed = true;

      diagramReadyRef.current =
        false;

      pendingResetRef.current = false;

      automaticResetRef.current =
        false;

      runtime.dispose();
    };
  }, []);

  // Reset requested by App; if Observable is still loading, defer it.
  useLayoutEffect(() => {
    if (lastViewportResetKeyRef.current === viewportResetKey) return undefined;
    lastViewportResetKeyRef.current = viewportResetKey;
    if (!diagramReadyRef.current) {
      pendingResetRef.current = true;
    } else if (!resetObservableDiagram()) {
      console.error("Observable diagram reset failed: SVG not found.");
    }
    return () => {
      if (lastViewportResetKeyRef.current === viewportResetKey) {
        lastViewportResetKeyRef.current = null;
      }
    };
  }, [viewportResetKey]);

  /*
   * Communicate App/sidebar state changes to the Observable notebook.
   *
   * Observable listens for this event and updates its own selectedRoutes set
   * plus renderHighlight(...). React does not directly style the SVG.
   */
  useEffect(() => {
    const activeHoveredRouteIds = [
      ...new Set(
        [hoveredRoute, ...hoveredRouteIds]
          .filter((routeId) => routeId != null)
          .map(String)
      ),
    ];

    window.dispatchEvent(
      new CustomEvent("visurail-route-state-change", {
        detail: {
          selectedRouteIds: selectedRouteIds
            .filter((routeId) => routeId != null)
            .map(String),

          hoveredRouteId: activeHoveredRouteIds[0] ?? null,

          hoveredRouteIds: activeHoveredRouteIds,
        },
      })
    );
  }, [selectedRouteIds, hoveredRoute, hoveredRouteIds]);

  return (
    <section className="space-time-diagram-panel">
      <div
        ref={diagramRef}
        className="space-time-diagram"
      />
    </section>
  );
}