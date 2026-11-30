import { useMemo } from "react";
import schematicPositions from "../../data/loco_positions_5min_minified.json";
import geographicPositions from "../../data/loco_positions_geo_5min_minified.json";
import { ROUTE_COLORS_MAP } from "../../data/locoRouteColors";
import "./LocomotiveLayer.scss";

const POSITION_DATASETS = {
  schematic: schematicPositions,
  geographic: geographicPositions,
};

const POSITIONS_BY_TIME = Object.fromEntries(
  Object.entries(POSITION_DATASETS).map(
    ([variant, dataset]) => [
      variant,
      new Map(
        dataset.times.map((entry) => [
          entry.time_min,
          entry,
        ])
      ),
    ]
  )
);

function snapToFiveMinutes(timeMin) {
  return Math.round(timeMin / 5) * 5;
}

function clampTimeMin(timeMin, dataset) {
  const min =
    dataset.metadata?.time_min_min ??
    dataset.metadata?.week_start_min ??
    0;

  const max =
    dataset.metadata?.time_min_max ??
    dataset.metadata?.week_end_min ??
    10075;

  return Math.max(min, Math.min(max, timeMin));
}

export default function LocomotiveLayer({
  variant = "schematic",
  timeMin = 0,
  visible = true,
  selectedRouteIds = [],
  hoveredRouteIds = [],
}) {
  const dataset = POSITION_DATASETS[variant];
  const positionsByTime = POSITIONS_BY_TIME[variant];

  const snappedTimeMin = useMemo(() => {
    const numericTimeMin = Number.isFinite(Number(timeMin))
      ? Number(timeMin)
      : 0;

    return clampTimeMin(
      snapToFiveMinutes(numericTimeMin),
      dataset
    );
  }, [timeMin, dataset]);

  const activeRouteIdSet = useMemo(() => {
    return new Set([
      ...selectedRouteIds.map(String),
      ...hoveredRouteIds.map(String),
    ]);
  }, [selectedRouteIds, hoveredRouteIds]);

  const hasActiveRoutes = activeRouteIdSet.size > 0;
const locomotives = useMemo(() => {
  return positionsByTime.get(snappedTimeMin)?.locomotives ?? [];
}, [snappedTimeMin, positionsByTime]);

  if (!visible) return null;

  return (
    <g className="locomotive-layer" data-kind="locomotive-layer">
      {locomotives.map((loco) => {
        const routeId = String(loco.line_id ?? "");
        const color = ROUTE_COLORS_MAP[routeId] ?? "#ff00ff";
        const isMuted = hasActiveRoutes && !activeRouteIdSet.has(routeId);

        return (
          <g
            key={loco.loco_id}
            className={`locomotive-marker${isMuted ? " is-muted" : " is-active"}`}
            transform={`translate(${loco.x} ${loco.y})`}
            style={{ "--loco-color": color }}
            opacity={isMuted ? 0.18 : 1}
            data-kind="locomotive"
            data-value={loco.loco_id}
            data-loco-id={loco.loco_id}
            data-loco-type={loco.loco_type}
            data-line-id={routeId}
            data-route-id={routeId}
            data-mode={loco.mode}
            data-station={loco.station ?? ""}
            data-from-station={loco.from_station ?? ""}
            data-to-station={loco.to_station ?? ""}
            data-trasse-id={loco.trasse_id ?? ""}
            data-time-min={snappedTimeMin}
          >
            <circle
              className="locomotive-marker__inner"
              r="22"
              fill={color}
              stroke="#ffffff"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
            <title>
              {loco.loco_id}
              {loco.mode === "station"
                ? ` at ${loco.station}`
                : ` from ${loco.from_station} to ${loco.to_station}`}
            </title>
          </g>
        );
      })}
    </g>
  );
}
