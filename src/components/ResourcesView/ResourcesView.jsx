import "./ResourcesView.scss";
import { useEffect, useState } from "react";
import { getLocomotives } from "../../data/datasets";
import {
  ROUTE_COLORS_MAP,
  ROUTE_COLORS_SPACETIME,
} from "../../data/locoRouteColors";
import fundingLogo from "../../assets/EFRE-ESF_logo.png";

function getLocoColor(routeId, condition) {
  const routeColors =
    condition === "spacetime" ? ROUTE_COLORS_SPACETIME : ROUTE_COLORS_MAP;
  return routeColors[routeId] ?? "#999999";
}

function getLocoRouteId(loco) {
  return (
    loco?.route_id ??
    loco?.routeId ??
    loco?.line_id ??
    loco?.lineId ??
    loco?.route ??
    null
  );
}

function normalizeId(value) {
  return value == null || value === "" ? null : String(value);
}

export default function ResourcesView({
  activeDatasetKey,
  selectedRouteIds = [],
  hoveredRoute = null,
  hoveredRouteIds = [],
  onToggleRouteId,
  onRouteHover,
  onRouteLeave,
  onClearRouteSelection,
  condition,
}) {
  const [locomotives, setLocomotives] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const hoveredRouteIdSet = new Set(
    [...hoveredRouteIds, hoveredRoute]
      .filter((routeId) => routeId != null)
      .map(String)
  );

  useEffect(() => {
    let ignore = false;

    async function loadResources() {
      try {
        setLoading(true);
        setError("");
        const locomotiveData = await getLocomotives(activeDatasetKey);
        if (ignore) return;
        setLocomotives(Array.isArray(locomotiveData) ? locomotiveData : []);
      } catch (err) {
        if (ignore) return;
        setLocomotives([]);
        setError(err.message || "Failed to load resources");
      } finally {
        if (!ignore) setLoading(false);
      }
    }

    if (activeDatasetKey) {
      loadResources();
    } else {
      setLocomotives([]);
    }

    return () => {
      ignore = true;
    };
  }, [activeDatasetKey]);

  const normalizedSelectedRouteIds = selectedRouteIds
    .filter((id) => id != null)
    .map(String);
  const hasSelection = normalizedSelectedRouteIds.length > 0;

  function handleLocomotiveClick(routeId) {
    if (!routeId) return;
    onToggleRouteId?.(routeId);
  }

  function handleLocomotiveEnter(routeId) {
    if (!routeId) return;
    onRouteHover?.(routeId);
  }

  function handleLocomotiveLeave(routeId) {
    if (!routeId) return;
    onRouteLeave?.(routeId);
  }

  function handleResetClick() {
    onClearRouteSelection?.();
  }

  return (
    <aside className="resources-view">
      <header className="resources-view__header">
        <h2 className="resources-view__title">Lokomotiven</h2>
      </header>

      {loading && (
        <div className="resources-view__loading">Loading resources...</div>
      )}

      {!loading && error && (
        <div className="resources-view__error">{error}</div>
      )}

      {!loading && !error && (
        <>
          <div className="resources-view__list">
            {locomotives.length === 0 ? (
              <div className="resources-view__empty">No locomotives found.</div>
            ) : (
              locomotives.map((loco) => {
                const routeId = normalizeId(getLocoRouteId(loco));
                const isSelected =
                  routeId != null && normalizedSelectedRouteIds.includes(routeId);
                const isHovered = routeId != null && hoveredRouteIdSet.has(routeId);
                const isVisuallyActive = isSelected || isHovered;

                return (
                  <button
                    type="button"
                    className={`resources-view__card ${
                      isVisuallyActive ? "resources-view__card--selected" : ""
                    }`}
                    key={loco.loco_id}
                    aria-pressed={isSelected}
                    data-route-id={routeId ?? undefined}
                    data-loco-id={loco.loco_id ?? undefined}
                    onClick={() => handleLocomotiveClick(routeId)}
                    onPointerEnter={() => handleLocomotiveEnter(routeId)}
                    onPointerLeave={() => handleLocomotiveLeave(routeId)}
                    disabled={!routeId}
                    title={
                      routeId
                        ? `Route ${routeId}`
                        : "No route assigned to this locomotive"
                    }
                  >
                    <div className="resources-view__row">
                      <span
                        className="resources-view__loco-color"
                        style={{ backgroundColor: getLocoColor(routeId, condition) }}
                      />
                      <span className="resources-view__name">{loco.loco_id}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="resources-view__actions">
            <button
              type="button"
              className="resources-view__reset"
              onClick={handleResetClick}
              disabled={!hasSelection}
              aria-label="Reset locomotive selection"
              title="Reset"
            >
              <span className="resources-view__reset-icon" aria-hidden="true">
                ↻
              </span>
              <span>Reset</span>
            </button>
          </div>
        </>
      )}

      <footer className="resources-view__footer">
        <img
          src={fundingLogo}
          alt="Projektförderung durch EFRE und ESF"
          className="resources-view__funding-logo"
        />
      </footer>
      
    </aside>
  );
}
