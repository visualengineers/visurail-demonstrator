import raw_studie3 from "./raw_studie.json";

function _diagramm_studie(raw_studie3, d3, invalidation)
{
// ─── Koordinaten-Lookup aus Point-Features ───────────────────────────────────
const stationCoords = new Map(
  raw_studie3.features
    .filter(f => f.geometry.type === "Point")
    .map(f => {
      const [lon, lat] = f.geometry.coordinates;
      return [f.properties.station_id, { lon, lat }];
    })
);

// ─── Aktions-Lookup: station_schedule enthält jetzt ein "action"-Feld ─────────
// Aufbau: Map<routeId, Map<stationName, action>>
const actionMap = new Map();
for (const line of raw_studie3.lines) {
  const byStation = new Map();
  for (const entry of line.station_schedule) {
    byStation.set(entry.station, entry.action ?? null);
  }
  actionMap.set(line.id, byStation);
}

// ─── Daten direkt aus station_schedule aufbauen ───────────────────────────────
const data = [];
for (const line of raw_studie3.lines) {
  for (const entry of line.station_schedule) {
    const coords = stationCoords.get(entry.station);
    if (!coords) continue;
    data.push({
      route:      line.id,
      label:      line.loco_id,
      name:       entry.station,
      time_min:   entry.arrive_min,
      depart_min: entry.depart_min,
      time:       entry.time,
      action:     entry.action ?? null,
      lat:        coords.lat,
      lon:        coords.lon
    });
  }
}

// ─── Segmente aufbauen ────────────────────────────────────────────────────────
const segments = [];
for (const line of raw_studie3.lines) {
  const sched = line.station_schedule;
  for (let i = 0; i < sched.length; i++) {
    const cur = sched[i];
    if (cur.arrive_min !== cur.depart_min) {
      segments.push({
        type:   "wait",
        route:  line.id,
        name:   cur.station,
        action: cur.action ?? null,
        x1:     cur.arrive_min,
        x2:     cur.depart_min
      });
    }
    if (i < sched.length - 1) {
      const nxt = sched[i + 1];
      segments.push({
        type:     "travel",
        route:    line.id,
        fromName: cur.station,
        toName:   nxt.station,
        x1:       cur.depart_min,
        x2:       nxt.arrive_min
      });
    }
  }
}

// ─── Abfahrts-Datenpunkte ─────────────────────────────────────────────────────
const departData = [];
for (const line of raw_studie3.lines) {
  for (const entry of line.station_schedule) {
    if (entry.arrive_min === entry.depart_min) continue;
    const coords = stationCoords.get(entry.station);
    if (!coords) continue;
    departData.push({
      route:      line.id,
      label:      line.loco_id,
      name:       entry.station,
      time_min:   entry.depart_min,
      arrive_min: entry.arrive_min,
      depart_min: entry.depart_min,
      action:     entry.action ?? null,
      lat:        coords.lat,
      lon:        coords.lon
    });
  }
}

// ─── Layout ───────────────────────────────────────────────────────────────────
const width = 840;
const BASE_HEIGHT = 780;
let height = BASE_HEIGHT;

// Keep the x-axis near the lower edge in both views.
const margin = { top: 40, right: 40, bottom: 40, left: 120 };

const diagramAxisGap = 90;
let xAxisY = height - margin.bottom;
let diagramBottom = xAxisY - diagramAxisGap;

// horizontal distance between y-axis and diagram
const yAxisGap = 50;
const diagramLeft = margin.left + yAxisGap;

const citiesSorted = Array.from(
  d3.group(data, d => d.name),
  ([name, values]) => ({ name, lat: d3.mean(values, d => d.lat) })
)
.sort((a, b) => d3.descending(a.lat, b.lat))
.map(d => d.name);

const x = d3.scaleLinear()
  .domain([0, 7 * 24 * 60])
  .range([diagramLeft, width - margin.right]);

const y = d3.scalePoint()
  .domain(citiesSorted)
  .range([margin.top, diagramBottom])
  .padding(0.5);

const routesList = Array.from(new Set(data.map(d => d.route)));

// Lookup: Alle Routen, die eine Station durchlaufen
const routeIdsByStation = new Map(
  Array.from(
    d3.group(data, d => d.name),
    ([stationName, values]) => [
      stationName,
      Array.from(
        new Set(
          values.map(d => String(d.route))
        )
      )
    ]
  )
);

const color = d3.scaleOrdinal()
  .domain(routesList)
  .range([
    "#377eb8", "#8da0cb", "#66c2a5", "#4daf4a", "#a6d854",
    "#ffd92f", "#ff7f00", "#5C3317", "#f781bf", "#e41a1c",
    "#c2185b", "#984ea3", "#a65628", "#b6992d", "#999999"]);
  //.range([
  //  "#984ea3", "#999999", "#8da0cb", "#377eb8", "#66c2a5",
  //  "#4daf4a", "#a6d854", "#ffd92f", "#ff7f00", "#b6992d",
  //  "#a65628", "#5c3317", "#c2185b", "#e41a1c", "#f781bf"]);


const labelMap = new Map(data.map(d => [d.route, d.label]));

const routes = Array.from(
  d3.group(data, d => d.route),
  ([route, values]) => ({
    route,
    label:  labelMap.get(route) ?? route,
    values: values.sort((a, b) => d3.ascending(a.time_min, b.time_min))
  })
);

// ─── SVG ──────────────────────────────────────────────────────────────────────
const svg = d3.create("svg")
  .attr("viewBox", [0, 0, width, height])
  // Keep circles, fonts and line geometry undistorted (uniform scaling).
  .attr("preserveAspectRatio", "xMidYMax meet")
  .attr("style", "max-width: 100%; height: auto; font-size: 12px; font-family: inherit;");

// Pfeil-Marker (links & rechts) für Beladung / Entladung
svg.append("defs").html(`
  <marker id="arr-right" viewBox="0 0 10 10" refX="8" refY="5"
          markerWidth="5" markerHeight="5" orient="auto">
    <path d="M2 1L8 5L2 9" fill="none" stroke="context-stroke"
          stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </marker>
  <marker id="arr-left" viewBox="0 0 10 10" refX="2" refY="5"
          markerWidth="5" markerHeight="5" orient="auto">
    <path d="M8 1L2 5L8 9" fill="none" stroke="context-stroke"
          stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </marker>
`);

// Gitternetz
svg.append("g")
  .attr("class", "diagram-grid diagram-grid-y")
  .attr("transform", `translate(${margin.left},0)`)
  .call(
    d3.axisLeft(y)
      .tickSize(-(width - diagramLeft - margin.right))
      .tickFormat("")
  )
  .call(g => g.selectAll("path,text").remove())
  .call(g => g.selectAll(".tick")
    .classed("tick", false)
    .classed("d3-grid-tick", true));

svg.append("g")
  .attr("class", "diagram-grid diagram-grid-x")
  .attr("transform", `translate(0,${height - margin.bottom})`)
  .call(
    d3.axisBottom(x)
      .ticks(10)
      .tickSize(-(height - margin.top - margin.bottom))
      .tickFormat("")
  )
  .call(g => g.selectAll("path,text").remove())
  .call(g => g.selectAll(".tick")
    .classed("tick", false)
    .classed("d3-grid-tick", true));

svg.append("style").text(`
  .diagram-grid line {
    stroke: #ddd;
    stroke-opacity: 0.6;
    shape-rendering: crispEdges;
  }

  .diagram-grid-y line {
    stroke-dasharray: 2,3;
  }

  .diagram-grid-x line {
    stroke-dasharray: none;
  }

  .diagram-grid path {
    display: none;
  }

  .d3-grid-tick text {
    display: none;
  }
`);

const container = document.createElement("div");
container.style.position = "relative";
container.appendChild(svg.node());

// ─── Achsen ───────────────────────────────────────────────────────────────────
// The same tick rhythm as the interactive timeline: weekdays + 6h intervals.
const WEEK_MIN = 7 * 24 * 60;
const DAY_MIN = 24 * 60;
const SIX_HOURS_MIN = 6 * 60;

const dayTicks = d3.range(0, WEEK_MIN + 1, DAY_MIN);
const timeTicks = d3.range(0, WEEK_MIN, SIX_HOURS_MIN)
  .filter(m => m % DAY_MIN !== 0);

// The interactive TimeAxis uses a visible baseline. Draw the same here.
svg.append("line")
  .attr("class", "diagram-time-axis-baseline")
  .attr("x1", x(0))
  .attr("x2", x(WEEK_MIN))
  .attr("y1", xAxisY)
  .attr("y2", xAxisY);

// Day boundaries: longer marks pointing upward, bold weekday labels.
svg.append("g")
  .attr("class", "x-axis x-axis-days")
  .attr("transform", `translate(0,${xAxisY})`)
  .call(d3.axisBottom(x)
    .tickValues(dayTicks)
    .tickFormat(m => ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][Math.round(m / DAY_MIN) % 7])
    .tickSize(-24)
    .tickPadding(12))
  .call(g => g.select(".domain").remove())
  .call(g => g.selectAll(".tick")
    .classed("tick", false)
    .classed("d3-axis-tick", true))
  .call(g => g.append("text")
    .attr("x", width - margin.right)
    .attr("y", 32)
    .attr("fill", "currentColor")
    .attr("text-anchor", "end")
    .attr("font-weight", "bold")
    .text("Zeit"));

// Six-hour markers: short, muted marks; label all 6h / 12h / 18h ticks.
svg.append("g")
  .attr("class", "x-axis x-axis-hours")
  .attr("transform", `translate(0,${xAxisY})`)
  .call(d3.axisBottom(x)
    .tickValues(timeTicks)
    .tickFormat(m => `${(m % DAY_MIN) / 60}h`)
    .tickSize(-10)
    .tickPadding(2))
  .call(g => g.select(".domain").remove())
  .call(g => g.selectAll(".tick")
    .classed("tick", false)
    .classed("d3-axis-tick", true));


let hoveredStationName = null;

const yAxis = svg.append("g")
  .attr("class", "y-axis")
  .attr("transform", `translate(${margin.left},0)`)
  .call(d3.axisLeft(y))
  .call(g => g.select(".domain").remove())
  .call(g =>
    g.selectAll(".tick")
      .classed("tick", false)
      .classed("d3-axis-tick", true)
  )
  .call(g =>
    g.append("text")
      .attr("class", "y-axis-label")
      .attr("x", -10)
      .attr("y", margin.top - 15)
      .attr("fill", "currentColor")
      .attr("text-anchor", "end")
      .attr("font-weight", "bold")
      .text("Station")
  );

const stationTicks = yAxis
  .selectAll(".d3-axis-tick")
  .style("cursor", "pointer")

  .attr("data-kind", "station-axis")
  .attr("data-event-context", "diagram")
  .attr(
    "data-event-target",
    stationName => `station.${stationName}`
  )
  .attr("data-value", stationName => stationName)
  .attr(
    "data-station-name",
    stationName => stationName
  )
  .attr(
    "data-route-ids",
    stationName =>
      JSON.stringify(
        routeIdsByStation.get(stationName) ?? []
      )
  )

  .on("mouseenter", (event, stationName) => {
    hoveredStationName = stationName;

    const routeIds =
      routeIdsByStation.get(stationName) ?? [];

    renderHighlight(routeIds);
  })
  .on("mouseleave", () => {
    hoveredStationName = null;
    renderHighlight(null);
  });

stationTicks
  .insert("rect", ":first-child")
  .attr("x", -margin.left)
  .attr("y", -10)
  .attr("width", margin.left)
  .attr("height", 20)
  .attr("fill", "transparent")
  .style("pointer-events", "all");

// ─── Selection-State ──────────────────────────────────────────────────────────
  const selectedRoutes = new Set();

  function routeKey(route) {
    return route == null ? null : String(route);
  }

  function normalizeRouteSet(routes) {
    if (routes == null) {
      return new Set();
    }

    const values =
      routes instanceof Set || Array.isArray(routes)
        ? Array.from(routes)
        : [routes];

    return new Set(
      values
        .map(routeKey)
        .filter(routeId => routeId != null)
    );
  }

  function routeOpacity(
    route,
    hoveredRouteIds,
    defaultOpacity
  ) {
    const routeId = routeKey(route);

    const isHovered = hoveredRouteIds.has(routeId);
    const isSelected = selectedRoutes.has(routeId);

    const hasHover = hoveredRouteIds.size > 0;
    const hasSelection = selectedRoutes.size > 0;

    if (hasHover) {
      return isHovered || isSelected ? 1 : 0.17;
    }

    if (hasSelection) {
      return isSelected ? 1 : 0.17;
    }

    return defaultOpacity;
  }

  function renderHighlight(hoveredRoutes = null) {
    const hoveredRouteIds =
      normalizeRouteSet(hoveredRoutes);

    travelLines.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 0.8)
    );

    waitHaltLines.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 0.8)
    );

    hitPaths.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 0)
    );

    points.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 0.9)
    );

    departPoints.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 0.9)
    );

    legendItems.attr("opacity", d =>
      routeOpacity(d.route, hoveredRouteIds, 1)
    );

    let activeStations = null;

    if (hoveredRouteIds.size > 0) {
      activeStations = new Set(
        data
          .filter(d =>
            hoveredRouteIds.has(routeKey(d.route))
          )
          .map(d => d.name)
      );
    } else if (selectedRoutes.size > 0) {
      activeStations = new Set(
        data
          .filter(d =>
            selectedRoutes.has(routeKey(d.route))
          )
          .map(d => d.name)
      );
    }

   svg
      .selectAll(".y-axis .d3-axis-tick text")
      .style("font-weight", d => {
        if (d === hoveredStationName) return 700;
        if (activeStations?.has(d)) return 600;
        return 400;
      })
      .style(
        "fill",
        d => {
          if (d === hoveredStationName) return "#2564de"; //"#374151";
          if (activeStations?.has(d)) return "#111827";
          return null;
        },
        "important"
      );
  }

  function setExternalRouteState({
    selectedRouteIds = [],
    hoveredRouteId = null
  } = {}) {
    selectedRoutes.clear();

    for (const routeId of selectedRouteIds) {
      const normalizedRouteId = routeKey(routeId);

      if (normalizedRouteId != null) {
        selectedRoutes.add(normalizedRouteId);
      }
    }

    renderHighlight(routeKey(hoveredRouteId));
  }

  function handleExternalRouteStateChange(event) {
    setExternalRouteState(event.detail);
  }

  window.addEventListener(
    "visurail-route-state-change",
    handleExternalRouteStateChange
  );

// ─── Segmente zeichnen ────────────────────────────────────────────────────────
const clipId = `visurail-plot-${Math.random().toString(36).slice(2)}`;
const plotClip = svg.select("defs").append("clipPath")
  .attr("id", clipId).append("rect");
const plotLayer = svg.append("g").attr("clip-path", `url(#${clipId})`);
const segGroup = plotLayer.append("g").attr("fill", "none").attr("stroke-width", 2);

// Fahr-Segmente (diagonal)
const travelSegs = segments.filter(s => s.type === "travel");
const travelLines = segGroup.selectAll(".travel")
  .data(travelSegs).join("line")
    .attr("class", "travel")
    .attr("x1", d => x(d.x1)).attr("y1", d => y(d.fromName))
    .attr("x2", d => x(d.x2)).attr("y2", d => y(d.toName))
    .attr("stroke", d => color(d.route))
    .attr("opacity", 0.8);

// ─── Warte-Segmente ───────────────────────────────────────────────────────────
// Alle Wartesegmente (Halt, Beladung, Entladung) einheitlich als gestrichelte Linie

const waitSegs = segments.filter(s => s.type === "wait");

const waitHaltLines = segGroup.selectAll(".wait-halt")
  .data(waitSegs).join("line")
    .attr("class", "wait-halt")
    .attr("x1", d => x(d.x1)).attr("y1", d => y(d.name))
    .attr("x2", d => x(d.x2)).attr("y2", d => y(d.name))
    .attr("stroke", d => color(d.route))
    .attr("stroke-dasharray", "2,2")
    .attr("opacity", 0.8);

// ─── Hit-Areas ────────────────────────────────────────────────────────────────
const hitPaths = segGroup.selectAll(".hitpath")
  .data(segments).join("line")
    .attr("class", "hitpath")
    .attr("x1", d => x(d.x1))
    .attr("y1", d => d.type === "travel" ? y(d.fromName) : y(d.name))
    .attr("x2", d => x(d.x2))
    .attr("y2", d => d.type === "travel" ? y(d.toName) : y(d.name))
    .attr("stroke", "transparent")
    .attr("stroke-width", 20)
    .style("cursor", "pointer")

    // ─── React logging attributes ───────────────────────────────
    .attr("data-kind", "route")
    .attr("data-event-context", "diagram")
    .attr("data-event-target", d => `route.${d.route}`)
    .attr("data-value", d => d.route)

    .attr("data-route-id", d => d.route)
    .attr("data-route-label", d => labelMap.get(d.route) ?? d.route)
    .attr("data-loco-id", d => labelMap.get(d.route) ?? null)

    .attr("data-action", d => d.action ?? null)
    .attr("data-point-type", d => d.type)
    .attr("data-arrive-min", d => d.x1)
    .attr("data-depart-min", d => d.x2)
    .attr("data-time-min", d => d.x1)

    .attr("data-station-name", d =>
      d.type === "wait" ? d.name : `${d.fromName} → ${d.toName}`
    )

    .on("mouseover", (event, d) => renderHighlight(d.route))
    .on("mouseout",  () => renderHighlight(null))
    //.on("click", (event, d) => {
    //  event.stopPropagation();
    //  toggleRoute(d.route);
    //});

// ─── Punkte ───────────────────────────────────────────────────────────────────
const points = plotLayer.append("g")
  .selectAll("circle").data(data).join("circle")
    .attr("cx", d => x(d.time_min))
    .attr("cy", d => y(d.name))
    .attr("r", 4)
    .attr("fill", d => color(d.route))
    .attr("stroke", "white")
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.9)
    .style("cursor", "pointer")

    // ─── React logging attributes ───────────────────────────────
    .attr("data-kind", "station")
    .attr("data-event-context", "diagram")
    .attr("data-event-target", d => `station.${d.name}`)
    .attr("data-value", d => d.name)

    .attr("data-station-name", d => d.name)
    .attr("data-route-id", d => d.route)
    .attr("data-route-label", d => labelMap.get(d.route) ?? d.route)
    .attr("data-loco-id", d => d.label ?? null)

    .attr("data-time", d => d.time ?? null)
    .attr("data-time-min", d => d.time_min)
    .attr("data-arrive-min", d => d.time_min)
    .attr("data-depart-min", d => d.depart_min)
    .attr("data-action", d => d.action ?? null)
    .attr("data-point-type", "arrival");

const departPoints = plotLayer.append("g")
  .selectAll("circle").data(departData).join("circle")
    .attr("cx", d => x(d.time_min))
    .attr("cy", d => y(d.name))
    .attr("r", 4)
    .attr("fill", d => color(d.route))
    .attr("stroke", "white")
    .attr("stroke-width", 1.5)
    .attr("opacity", 0.9)
    .style("cursor", "pointer")

    // ─── React logging attributes ───────────────────────────────
    .attr("data-kind", "station")
    .attr("data-event-context", "diagram")
    .attr("data-event-target", d => `station.${d.name}`)
    .attr("data-value", d => d.name)

    .attr("data-station-name", d => d.name)
    .attr("data-route-id", d => d.route)
    .attr("data-route-label", d => labelMap.get(d.route) ?? d.route)
    .attr("data-loco-id", d => d.label ?? null)

    .attr("data-time", d => minToTimeStr(d.depart_min))
    .attr("data-time-min", d => d.time_min)
    .attr("data-arrive-min", d => d.arrive_min)
    .attr("data-depart-min", d => d.depart_min)
    .attr("data-action", d => d.action ?? null)
    .attr("data-point-type", "departure");

// ─── Crosshair ────────────────────────────────────────────────────────────────
const crosshairX = svg.append("line")
  .attr("y1", margin.top).attr("y2", height - margin.bottom)
  .attr("stroke", "#aaa").attr("stroke-width", 1)
  .attr("stroke-dasharray", "4,3")
  .style("visibility", "hidden")
  .style("pointer-events", "none");

const crosshairY = svg.append("line")
  .attr("x1", diagramLeft).attr("x2", width - margin.right)
  .attr("stroke", "#aaa").attr("stroke-width", 1)
  .attr("stroke-dasharray", "4,3")
  .style("visibility", "hidden")
  .style("pointer-events", "none");

// Red time marker at the timeline, independent from the subtle grid crosshair.
const timeCursor = svg.append("line")
  .attr("class", "diagram-time-axis-cursor")
  .attr("y1", xAxisY - 18)
  .attr("y2", xAxisY + 27)
  .attr("stroke", "#c00")
  .attr("stroke-width", 2)
  .attr("vector-effect", "non-scaling-stroke")
  .style("visibility", "hidden")
  .style("pointer-events", "none");

// Match the red label displayed above the interactive map timeline.
const timeLabel = svg.append("text")
  .attr("class", "diagram-time-axis-label")
  .attr("y", xAxisY - 30)
  .attr("text-anchor", "middle")
  .attr("font-size", 13)
  .attr("font-weight", 700)
  .attr("fill", "#c00")
  .style("visibility", "hidden")
  .style("pointer-events", "none");

// function toggleRoute(routeId) ... deleted!

function minToTimeStr(m) {
  const days = ['Mo','Di','Mi','Do','Fr','Sa','So'];
  return days[Math.min(Math.floor(m / (24 * 60)), 6)]
    + ' ' + String(Math.floor(m % (24 * 60) / 60)).padStart(2, '0')
    + ':' + String(m % 60).padStart(2, '0');
}

function formatTimelineTime(timeMin) {
  const dayIndex = Math.min(Math.floor(timeMin / (24 * 60)), 6);
  const weekdays = ["Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa.", "So."];
  const hours = String(Math.floor((timeMin % (24 * 60)) / 60)).padStart(2, "0");
  const minutes = String(timeMin % 60).padStart(2, "0");
  return `${weekdays[dayIndex]}, ${hours}:${minutes}`;
}

function showCrosshairAt(cx, cy, timeMin) {
  crosshairX.style("visibility", "visible").attr("x1", cx).attr("x2", cx);
  crosshairY.style("visibility", "visible").attr("y1", cy).attr("y2", cy);
  timeCursor.style("visibility", "visible").attr("x1", cx).attr("x2", cx);
  timeLabel
    .style("visibility", "visible")
    .attr("x", cx)
    .text(formatTimelineTime(timeMin));
}

function hideCrosshair() {
  crosshairX.style("visibility", "hidden");
  crosshairY.style("visibility", "hidden");
  timeLabel.style("visibility", "hidden");
  timeCursor.style("visibility", "hidden");
  renderHighlight(null);
}

// Events auf Ankunfts-Punkten
points
  .on("mouseover", (event, d) => {
    renderHighlight(d.route);
    showCrosshairAt(zoomX(d.time_min), zoomY(d.name), d.time_min);
  })
  .on("mouseout",  () => hideCrosshair())
  //.on("click", (event, d) => { event.stopPropagation(); toggleRoute(d.route); });

// Events auf Abfahrts-Punkten
departPoints
  .on("mouseover", (event, d) => {
    renderHighlight(d.route);
    showCrosshairAt(zoomX(d.time_min), zoomY(d.name), d.time_min);
  })
  .on("mouseout",  () => hideCrosshair())
  //.on("click", (event, d) => { event.stopPropagation(); toggleRoute(d.route); });

//svg.on("click", () => { selectedRoutes.clear(); renderHighlight(null); });

// ─── Legende ──────────────────────────────────────────────────────────────────
const legend = svg.append("g")
  .attr("class", "locomotive-legend")
  .attr("transform", `translate(${width - margin.right + 20}, ${margin.top})`);

const legendItems = legend.selectAll("g")
  .data(routes).join("g")
    .attr("transform", (d, i) => `translate(0,${i * 20})`)
    .style("cursor", "pointer")

    // ─── React logging attributes ───────────────────────────────
    .attr("data-kind", "locomotive")
    .attr("data-event-context", "diagram")
    .attr("data-event-target", d => `locomotive.${d.label}`)
    .attr("data-value", d => d.label)

    .attr("data-loco-id", d => d.label)
    .attr("data-route-id", d => d.route)
    .attr("data-route-label", d => d.label)

    .on("mouseover", (event, d) => renderHighlight(d.route))
    .on("mouseout",  () => renderHighlight(null))
    //.on("click", (event, d) => {
    //  event.stopPropagation();
    //  toggleRoute(d.route);
    //})
    .call(g => g.append("rect")
      .attr("width", margin.right - 30)
      .attr("height", 20)
      .attr("y", -3)
      .attr("fill", "transparent"))
    .call(g => g.append("rect")
      .attr("width", 14)
      .attr("height", 14)
      .attr("fill", d => color(d.route)))
    .call(g => g.append("text")
      .attr("x", 20)
      .attr("y", 11)
      .style("font-size", "10px")
      .text(d => d.label));

// Keep the visual size of labels and tick marks consistent with TimeAxis.scss
// in both solo and side-by-side modes. The viewBox uses uniform scaling.
function updateTimelineDisplayMetrics(availableWidth, availableHeight) {
  const scale = Math.max(0.01, Math.min(
    availableWidth / (width + leftLabelInset),
    availableHeight / height
  ));

    // Limit station marker growth on large displays.
  const markerRadius = Math.min(4, 4.5 / scale);

  points
    .attr("r", markerRadius);

  departPoints
    .attr("r", markerRadius);

  // 13px label, 30px above axis, regardless of the SVG's display scale.
  timeLabel
    .attr("font-size", 13 / scale)
    .attr("y", xAxisY - 30 / scale);

  // Map timeline: major mark 16px above + 8px below the baseline.
  svg.selectAll(".x-axis-days .d3-axis-tick line")
    .attr("y1", -16 / scale)
    .attr("y2", 8 / scale);

  // Map timeline: minor mark 8px above + 2px below the baseline.
  svg.selectAll(".x-axis-hours .d3-axis-tick line")
    .attr("y1", -8 / scale)
    .attr("y2", 2 / scale);

  // Keep labels readable in CSS pixels, irrespective of the SVG scaling.
  svg.selectAll(".x-axis-days .d3-axis-tick text")
    .style("font-size", `${12 / scale}px`)
    .attr("y", 16 / scale);
  svg.selectAll(".x-axis-hours .d3-axis-tick text")
    .style("font-size", `${11 / scale}px`)
    .attr("y", 2 / scale);

  // Show only 12h when less than 72 CSS pixels are available per day.
  // Hide the entire 6h/18h tick, not just its label.
  const dayWidthPx = (x(DAY_MIN) - x(0)) * scale * zoomTransform.k;
  const showOnlyNoon = dayWidthPx < 72;
  svg.selectAll(".x-axis-hours .d3-axis-tick")
    .style("display", minute =>
      (!inX(zoomX(minute)) || (showOnlyNoon && minute % DAY_MIN !== 12 * 60)) ? "none" : null
    );

  timeCursor
    .attr("y1", xAxisY - 18 / scale)
    .attr("y2", xAxisY + 27 / scale);
}

// ─── Responsive vertical layout (no CSS scaleY) ─────────────────────────────
// In split view, align the D3 axis to the actual map TimeAxis baseline.
// In single view (or before TimeAxis is ready), use its standard 50px offset.
// This measures CSS pixels, then converts them into SVG coordinates so the
// baseline stays aligned regardless of the SVG's uniform viewBox scaling.
const FALLBACK_AXIS_BOTTOM_PX = 50;

// Keep station names readable when the SVG is made narrower.
// The left inset grows only as much as the longest label needs.
const MAX_STATION_LABEL_PX = 13;
const MIN_STATION_LABEL_PX = 8.5;
let leftLabelInset = 0;

function measureMaxStationLabelWidthPx(targetFontPx) {
  const labelNodes = yAxis.selectAll(".d3-axis-tick text").nodes();
  return d3.max(labelNodes, node => {
    try {
      // Both measurements are in SVG user units, so their ratio is
      // independent of the viewBox scaling.
      const unitFontSize = parseFloat(window.getComputedStyle(node).fontSize) || 10;
      const unitWidth = node.getComputedTextLength();
      return unitWidth / unitFontSize * targetFontPx;
    } catch {
      return (node.textContent || "").length * targetFontPx * 0.55;
    }
  }) || 0;
}

function getTimelineAxisBottomPx(diagramRect) {
  const mapTimelineLine = document.querySelector(
    ".showcase__views--split .time-axis-line"
  );

  if (mapTimelineLine) {
    const mapLineRect = mapTimelineLine.getBoundingClientRect();
    const mapBaselineY = mapLineRect.top + mapLineRect.height / 2;
    const bottomOffsetPx = diagramRect.bottom - mapBaselineY;

    // This is meaningful only if map and diagram are on the same row.
    if (bottomOffsetPx > 10 && bottomOffsetPx < diagramRect.height / 3) {
      return bottomOffsetPx;
    }
  }

  return FALLBACK_AXIS_BOTTOM_PX;
}

// ─── Diagram zoom: transform coordinates, not text or marker geometry ─────
let zoomTransform = d3.zoomIdentity;
const plotRight = width - margin.right;
const zoomX = minute => zoomTransform.applyX(x(minute));
const zoomY = station => zoomTransform.applyY(y(station));
const inX = px => px >= diagramLeft - 0.01 && px <= plotRight + 0.01;
const inY = py => py >= margin.top - 0.01 && py <= diagramBottom + 0.01;
const plotExtent = () => [[diagramLeft, margin.top], [plotRight, diagramBottom]];

function renderZoom() {
  plotClip.attr("x", diagramLeft).attr("y", margin.top)
    .attr("width", plotRight - diagramLeft)
    .attr("height", Math.max(0, diagramBottom - margin.top));

  travelLines
    .attr("x1", d => zoomX(d.x1)).attr("x2", d => zoomX(d.x2))
    .attr("y1", d => zoomY(d.fromName)).attr("y2", d => zoomY(d.toName));
  waitHaltLines
    .attr("x1", d => zoomX(d.x1)).attr("x2", d => zoomX(d.x2))
    .attr("y1", d => zoomY(d.name)).attr("y2", d => zoomY(d.name));
  hitPaths
    .attr("x1", d => zoomX(d.x1)).attr("x2", d => zoomX(d.x2))
    .attr("y1", d => zoomY(d.type === "travel" ? d.fromName : d.name))
    .attr("y2", d => zoomY(d.type === "travel" ? d.toName : d.name));
  points.attr("cx", d => zoomX(d.time_min)).attr("cy", d => zoomY(d.name));
  departPoints.attr("cx", d => zoomX(d.time_min)).attr("cy", d => zoomY(d.name));

  // Keep the original tick nodes so station selection handlers remain intact.
  yAxis.selectAll(".d3-axis-tick")
    .attr("transform", d => `translate(0,${zoomY(d)})`)
    .style("visibility", d => inY(zoomY(d)) ? null : "hidden")
    .style("pointer-events", d => inY(zoomY(d)) ? null : "none");
  svg.select(".diagram-grid-y").selectAll(".d3-grid-tick")
    .attr("transform", d => `translate(0,${zoomY(d)})`)
    .style("visibility", d => inY(zoomY(d)) ? null : "hidden");
  svg.select(".diagram-grid-x").selectAll(".d3-grid-tick")
    .attr("transform", d => `translate(${zoomX(d)},0)`)
    .style("visibility", d => inX(zoomX(d)) ? null : "hidden");
  svg.selectAll(".x-axis .d3-axis-tick")
    .attr("transform", d => `translate(${zoomX(d)},0)`)
    .style("visibility", d => inX(zoomX(d)) ? null : "hidden");

  // Hover coordinates from the previous viewport are no longer valid.
  crosshairX.style("visibility", "hidden");
  crosshairY.style("visibility", "hidden");
  timeCursor.style("visibility", "hidden");
  timeLabel.style("visibility", "hidden");
  const rect = container.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    updateTimelineDisplayMetrics(rect.width, rect.height);
  }
}

const diagramZoom = d3.zoom()
  .scaleExtent([1, 4])
  .extent(plotExtent)
  .translateExtent(plotExtent())
  .clickDistance(4)
  .filter(event => {
    if (event.button || (event.ctrlKey && event.type !== "wheel")) return false;
    if (event.type !== "wheel" && event.type !== "mousedown") return false;
    const [px, py] = d3.pointer(event, svg.node());
    return inX(px) && inY(py);
  })
  .on("zoom", event => {
    zoomTransform = event.transform;
    renderZoom();
  });

svg.call(diagramZoom)
  .on("dblclick.zoom", null)
  .on("dblclick.visurail-reset", () => {
    svg.call(diagramZoom.transform, d3.zoomIdentity);
  });

// A transparent background ensures dragging works between routes as well.
svg.insert("rect", ":first-child")
  .attr("x", 0).attr("y", 0)
  .attr("width", "100%").attr("height", "100%")
  .attr("fill", "transparent");

// When the panel is narrow (side-by-side), enlarge the *internal* SVG height.
// D3 spreads station positions vertically without distorting texts or circles.
function updateResponsiveLayout() {
  const { width: availableWidth, height: availableHeight } =
    container.getBoundingClientRect();

  if (availableWidth <= 0 || availableHeight <= 0) return;

  // Estimate how much vertical space each station receives, then aim for
  // readable screen-pixel typography without overlapping adjacent labels.
  const stationSpacingPx = Math.max(0, availableHeight - 90) /
    Math.max(1, citiesSorted.length - 1);
  const stationFontPx = Math.min(
    MAX_STATION_LABEL_PX,
    Math.max(MIN_STATION_LABEL_PX, stationSpacingPx * 0.88)
  );

  // A larger font also needs more room on the left. Instead of shifting
  // all x coordinates and rebuilding the axes, extend the SVG viewBox to
  // the left. Route coordinates, hit areas, and timeline positions stay intact.
  const neededLeftPx = measureMaxStationLabelWidthPx(stationFontPx) + 12;
  const desiredFraction = Math.min(0.42, neededLeftPx / availableWidth);
  const nextLeftInset = Math.max(0, Math.min(
    300,
    (desiredFraction * width - margin.left) / (1 - desiredFraction)
  ));

  const viewBoxWidth = width + nextLeftInset;
  const requiredHeight = viewBoxWidth * availableHeight / availableWidth;
  const nextHeight = Math.max(BASE_HEIGHT, requiredHeight);
  const scale = Math.max(0.01, Math.min(
    availableWidth / viewBoxWidth,
    availableHeight / nextHeight
  ));
  const axisBottomPx = getTimelineAxisBottomPx(
    container.getBoundingClientRect()
  );
  const nextXAxisY = nextHeight - axisBottomPx / scale;

  if (
    Math.abs(nextHeight - height) < 0.5 &&
    Math.abs(nextXAxisY - xAxisY) < 0.5 &&
    Math.abs(nextLeftInset - leftLabelInset) < 0.5
  ) {
    renderZoom();
    yAxis.selectAll(".d3-axis-tick text")
      .style("font-size", `${stationFontPx / scale}px`);
    yAxis.select(".y-axis-label")
      .style("font-size", `${11 / scale}px`);
    return;
  }

  leftLabelInset = nextLeftInset;
  height = nextHeight;
  xAxisY = nextXAxisY;
  diagramBottom = xAxisY - diagramAxisGap;

  // Recompute Y positions in diagram coordinates, not through CSS transforms.
  y.range([margin.top, diagramBottom]);
  svg.attr("viewBox", `${-leftLabelInset} 0 ${width + leftLabelInset} ${height}`);

  // Make station labels and the axis title approximately fixed in CSS pixels.
  yAxis.selectAll(".d3-axis-tick text")
    .style("font-size", `${stationFontPx / scale}px`);
  yAxis.select(".y-axis-label")
    .style("font-size", `${11 / scale}px`);

  // Preserve hover/click hit areas across the enlarged label region.
  stationTicks.select("rect")
    .attr("x", -(margin.left + leftLabelInset))
    .attr("width", margin.left + leftLabelInset);

  // Existing axis/station nodes keep their attributes, hover handlers and
  // click hit areas; only their vertical locations are updated.
  yAxis.selectAll(".d3-axis-tick")
    .attr("transform", stationName => `translate(0,${y(stationName)})`);

  svg.select(".diagram-grid-y").selectAll(".d3-grid-tick")
    .attr("transform", stationName => `translate(0,${y(stationName)})`);

  svg.select(".diagram-grid-x")
    .attr("transform", `translate(0,${xAxisY})`)
    .selectAll(".d3-grid-tick line")
    .attr("y2", -(xAxisY - margin.top));

  // Place both temporal axes and the baseline at the new bottom position.
  svg.selectAll(".x-axis")
    .attr("transform", `translate(0,${xAxisY})`);
  svg.select(".diagram-time-axis-baseline")
    .attr("y1", xAxisY).attr("y2", xAxisY);

  // Recompute all route segments and their invisible interactive hit areas.
  travelLines
    .attr("y1", d => y(d.fromName))
    .attr("y2", d => y(d.toName));

  waitHaltLines
    .attr("y1", d => y(d.name))
    .attr("y2", d => y(d.name));

  hitPaths
    .attr("y1", d => d.type === "travel" ? y(d.fromName) : y(d.name))
    .attr("y2", d => d.type === "travel" ? y(d.toName) : y(d.name));

  points.attr("cy", d => y(d.name));
  departPoints.attr("cy", d => y(d.name));

  // Crosshair dimensions, time label; hide any old hover crosshair whose
  // coordinates would otherwise refer to the previous layout.
  crosshairX.attr("y1", margin.top).attr("y2", xAxisY);
  crosshairY.attr("x1", diagramLeft).attr("x2", width - margin.right);
  updateTimelineDisplayMetrics(availableWidth, availableHeight);
  crosshairX.style("visibility", "hidden");
  crosshairY.style("visibility", "hidden");
  timeLabel.style("visibility", "hidden");
  timeCursor.style("visibility", "hidden");
  diagramZoom.translateExtent(plotExtent());
  // Reset on layout changes to keep pan bounds consistent in split/solo mode.
  svg.call(diagramZoom.transform, d3.zoomIdentity);
}

// ResizeObserver also reacts when the split/solo layout changes without a
// window resize. Observable's render and selections remain mounted.
const resizeObserver = typeof ResizeObserver !== "undefined"
  ? new ResizeObserver(updateResponsiveLayout)
  : null;

if (resizeObserver) {
  resizeObserver.observe(container);
} else {
  window.addEventListener("resize", updateResponsiveLayout);
}

invalidation.then(() => {
  window.removeEventListener(
    "visurail-route-state-change",
    handleExternalRouteStateChange
  );
  svg.on(".zoom", null).on(".visurail-reset", null);
  resizeObserver?.disconnect();
  if (!resizeObserver) {
    window.removeEventListener("resize", updateResponsiveLayout);
  }
});

renderHighlight(null);
renderZoom();
updateResponsiveLayout();
return container;
}


export default function define(runtime, observer) {
  const main = runtime.module();

  main.variable(observer("raw_studie3")).define(
    "raw_studie3",
    [],
    () => raw_studie3
  );

  main.variable(observer("diagramm_studie")).define(
    "diagramm_studie",
    ["raw_studie3", "d3", "invalidation"],
    _diagramm_studie
  );

  return main;
}
