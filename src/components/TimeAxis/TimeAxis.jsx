import { useEffect, useMemo, useRef, useState } from "react";
import "./TimeAxis.scss";

const AXIS_PADDING = 24;
const SNAP_MINUTES = 5;
const SNAP_MS = SNAP_MINUTES * 60 * 1000;

const ONE_HOUR = 60 * 60 * 1000;
const ONE_DAY = 24 * ONE_HOUR;
const ONE_WEEK = 7 * ONE_DAY;

// Monday, arbitrary reference week
const WEEK_START = new Date(2026, 0, 5, 0, 0, 0, 0).getTime();
const WEEK_END = WEEK_START + ONE_WEEK;

// Last selectable time must be Sunday, 23:55
const LAST_SELECTABLE_TIME = WEEK_END - SNAP_MS;

function timeMinToTimestamp(timeMin) {
  const numericTimeMin = Number.isFinite(Number(timeMin))
    ? Number(timeMin)
    : 0;

  const snappedTimeMin =
    Math.round(numericTimeMin / SNAP_MINUTES) * SNAP_MINUTES;

  const timestamp = WEEK_START + snappedTimeMin * 60 * 1000;

  return Math.max(WEEK_START, Math.min(LAST_SELECTABLE_TIME, timestamp));
}

function getStartOfLocalDay(timestamp) {
  const d = new Date(timestamp);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getAlignedLocalStepStart(timestamp, stepMs) {
  const dayStart = getStartOfLocalDay(timestamp);

  if (stepMs >= ONE_DAY) {
    return dayStart;
  }

  const offsetWithinDay = timestamp - dayStart;
  const alignedOffset = Math.floor(offsetWithinDay / stepMs) * stepMs;

  return dayStart + alignedOffset;
}

function chooseTickConfig(usableAxisWidth) {
  const pixelsPerDay = usableAxisWidth / 7;

  return {
    major: ONE_DAY,
    minor: pixelsPerDay < 72
      ? 12 * ONE_HOUR
      : 6 * ONE_HOUR,
  };
}

function formatWeekday(timestamp) {
  return new Date(timestamp).toLocaleDateString("de-DE", {
    weekday: "short",
  });
}

function formatMinorTick(timestamp) {
  const hour = new Date(timestamp).getHours();
  return `${hour}h`;
}

export default function TimeAxis({
  onTimeSelect,
  onTimePreview,
  selectedTimeMin = 0,
  isPlaying = false,
  onTogglePlayback,
}) {
  const wrapperRef = useRef(null);
  const trackRef = useRef(null);

  const start = WEEK_START;
  const end = WEEK_END;

  const [selectedTime, setSelectedTime] = useState(() =>
    timeMinToTimestamp(selectedTimeMin)
  );

  const [axisWidth, setAxisWidth] = useState(0);
  const [trackLeftInWrapper, setTrackLeftInWrapper] = useState(0);

  const draggingRef = useRef(false);
  const [isDragging, setIsDragging] = useState(false);

  const usableAxisWidth = Math.max(
    1,
    (axisWidth || 1) - 2 * AXIS_PADDING
  );

  useEffect(() => {
    if (draggingRef.current) return;

    setSelectedTime(timeMinToTimestamp(selectedTimeMin));
  }, [selectedTimeMin]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const track = trackRef.current;

    if (!wrapper || !track) return;

    const updateMetrics = () => {
      const nextWidth = track.clientWidth;

      if (nextWidth > 0) {
        setAxisWidth(nextWidth);
      }

      const wrapperRect = wrapper.getBoundingClientRect();
      const trackRect = track.getBoundingClientRect();

      setTrackLeftInWrapper(trackRect.left - wrapperRect.left);
    };

    updateMetrics();

    let observer;

    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(updateMetrics);
      observer.observe(wrapper);
      observer.observe(track);
    } else {
      window.addEventListener("resize", updateMetrics);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      } else {
        window.removeEventListener("resize", updateMetrics);
      }
    };
  }, []);

  const { majorTicks, minorTicks } = useMemo(() => {
    const { major, minor } = chooseTickConfig(usableAxisWidth);

    const firstMinor = getAlignedLocalStepStart(start, minor);
    const firstMajor = getAlignedLocalStepStart(start, major);

    const nextMajorTicks = [];
    const nextMinorTicks = [];
    const majorTimes = new Set();

    for (let t = firstMajor; t <= end; t += major) {
      majorTimes.add(t);

      const x =
        AXIS_PADDING + ((t - start) / ONE_WEEK) * usableAxisWidth;

      nextMajorTicks.push({
        time: t,
        x,
        label: formatWeekday(t),
      });
    }

    for (let t = firstMinor; t <= end; t += minor) {
      if (majorTimes.has(t)) continue;

      const x =
        AXIS_PADDING + ((t - start) / ONE_WEEK) * usableAxisWidth;

      nextMinorTicks.push({
        time: t,
        x,
        label: formatMinorTick(t),
      });
    }

    return {
      majorTicks: nextMajorTicks,
      minorTicks: nextMinorTicks,
    };
  }, [start, end, usableAxisWidth]);

  function updateSelectedTimeFromClientX(clientX) {
    if (!trackRef.current) return null;

    const rect = trackRef.current.getBoundingClientRect();
    if (rect.width <= 0) return null;

    const x = clientX - rect.left;

    const clampedX = Math.max(
      AXIS_PADDING,
      Math.min(rect.width - AXIS_PADDING, x)
    );

    const rawTime =
      start + ((clampedX - AXIS_PADDING) / usableAxisWidth) * ONE_WEEK;

    const snappedTime = Math.round(rawTime / SNAP_MS) * SNAP_MS;

    const clampedTime = Math.max(
      start,
      Math.min(LAST_SELECTABLE_TIME, snappedTime)
    );

    setSelectedTime(clampedTime);

    return clampedTime;
  }

  // Information needed to synchronize the visualization with the selected time.
  function getTimeSelectionPayload(timeMs) {
    const timeMin = Math.round((timeMs - WEEK_START) / (60 * 1000));
    const timeLabel = new Date(timeMs).toLocaleString("de-DE", {
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
    });

    return { timeMs, timeMin, timeLabel };
  }

  function notifyTimePreview(timeMs) {
    onTimePreview?.(getTimeSelectionPayload(timeMs));
  }

  function notifyTimeSelect(timeMs) {
    onTimeSelect?.(getTimeSelectionPayload(timeMs));
  }

  function handlePointerDown(e) {
    draggingRef.current = true;
    setIsDragging(true);

    e.currentTarget.setPointerCapture(e.pointerId);

    const previewTime = updateSelectedTimeFromClientX(e.clientX);

    if (previewTime !== null) {
      notifyTimePreview(previewTime);
    }
  }

  function handlePointerMove(e) {
    if (!draggingRef.current) return;

    const previewTime =
      updateSelectedTimeFromClientX(e.clientX);

    if (previewTime !== null) {
      notifyTimePreview(previewTime);
    }
  }

  function handlePointerUp(e) {
    if (!draggingRef.current) return;

    const finalSelectedTime = updateSelectedTimeFromClientX(e.clientX);

    draggingRef.current = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (finalSelectedTime !== null) {
      notifyTimeSelect(finalSelectedTime);
    }
  }

  function handlePointerCancel(e) {
    if (!draggingRef.current) return;

    draggingRef.current = false;
    setIsDragging(false);

    if (
      e.currentTarget.hasPointerCapture(
        e.pointerId
      )
    ) {
      e.currentTarget.releasePointerCapture(
        e.pointerId
      );
    }
  }

  const selectedTrackX =
    AXIS_PADDING + ((selectedTime - start) / ONE_WEEK) * usableAxisWidth;

  const selectedLabelX = trackLeftInWrapper + selectedTrackX;

  return (
    <div
      ref={wrapperRef}
      className="time-axis-wrapper"
      style={{
        "--selected-track-x": `${selectedTrackX}px`,
        "--selected-label-x": `${selectedLabelX}px`,
      }}
    >
      <div className="time-axis-header">
        <div className="selected-time-label">
          {new Date(selectedTime).toLocaleString("de-DE", {
            weekday: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
        </div>
      </div>

      <div className={`time-axis ${isDragging ? "is-dragging" : ""}`}>
        <button
          type="button"
          className="time-axis-play-button"
          onClick={(e) => {
            e.stopPropagation();
            onTogglePlayback?.(e);
          }}
          onPointerDown={(e) => e.stopPropagation()}
          aria-label={isPlaying ? "Pause animation" : "Play animation"}
          title={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? (
            <svg
              className="time-axis-play-button__icon time-axis-play-button__icon--pause"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M7 5h4v14H7z" />
              <path d="M13 5h4v14h-4z" />
            </svg>
          ) : (
            <svg
              className="time-axis-play-button__icon time-axis-play-button__icon--play"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path d="M8 5v14l11-7z" />
            </svg>
          )}
        </button>

        <div
          ref={trackRef}
          className="time-axis-track"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerCancel}
        >
          <div className="time-axis-line" />

          {minorTicks.map((tick) => (
            <div
              key={`minor-${tick.time}`}
              className="tick tick-minor"
              style={{ left: `${tick.x}px` }}
            >
              <div className="tick-mark" />
              <div className="tick-label">{tick.label}</div>
            </div>
          ))}

          {majorTicks.map((tick) => (
            <div
              key={`major-${tick.time}`}
              className="tick tick-major tick-day-start"
              style={{ left: `${tick.x}px` }}
            >
              <div className="tick-mark" />
              <div className="tick-label">{tick.label}</div>
            </div>
          ))}

          <div className="selected-cursor" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}