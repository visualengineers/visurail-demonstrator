const MAX_MOUSE_INTERACTION_AGE_MS = 250;

const MAX_ACTIVE_MOUSE_INTERACTION_AGE_MS =
  60_000;

export function getCurrentHighResolutionEpochMs() {
  return (
    performance.timeOrigin +
    performance.now()
  );
}

let currentMouseInteraction = null;

function getMouseEventData(event) {
  return {
    timestampMs: getEventTimestampMs(event),

    clientX: event.clientX,
    clientY: event.clientY,
    screenX: event.screenX,
    screenY: event.screenY,

    button: event.button,
    buttons: event.buttons,
  };
}

export function getEventTimestampMs(event) {
  const eventTimestamp =
    Number(event?.timeStamp);

  if (!Number.isFinite(eventTimestamp)) {
    return (
      performance.timeOrigin +
      performance.now()
    );
  }

  /*
   * Moderne Browser liefern einen Wert relativ
   * zu performance.timeOrigin. Der zweite Fall
   * dient nur der Kompatibilität mit epoch-basierten
   * Event-Zeitstempeln.
   */
  return eventTimestamp >
    1_000_000_000_000
    ? eventTimestamp
    : performance.timeOrigin +
        eventTimestamp;
}

export function startMouseInteraction(event) {
  const downEvent = getMouseEventData(event);

  const interaction = {
    interactionId: crypto.randomUUID(),

    downTimestampMs: downEvent.timestampMs,
    upTimestampMs: null,
    clickTimestampMs: null,
    doubleClickTimestampMs: null,

    downEvent,
    upEvent: null,
  };

  currentMouseInteraction = interaction;

  return interaction;
}

export function finishMouseInteraction(event) {
  if (!currentMouseInteraction) {
    return null;
  }

  const upEvent = getMouseEventData(event);

  currentMouseInteraction = {
    ...currentMouseInteraction,

    upTimestampMs: upEvent.timestampMs,
    upEvent,
  };

  return currentMouseInteraction;
}

export function registerMouseClick(event) {
  if (!currentMouseInteraction) {
    return null;
  }

  const clickTimestampMs =
    getEventTimestampMs(event);

  const upTimestampMs =
    currentMouseInteraction.upTimestampMs;

  /*
   * A genuine mouse click must follow the mouseup
   * of the same interaction almost immediately.
   *
   * This rejects programmatic or otherwise unrelated
   * clicks that would reuse an older interaction.
   */
  if (!Number.isFinite(upTimestampMs)) {
    currentMouseInteraction = null;
    return null;
  }

  const clickAfterUpMs =
    clickTimestampMs - upTimestampMs;

  if (
    clickAfterUpMs < 0 ||
    clickAfterUpMs >
      MAX_MOUSE_INTERACTION_AGE_MS
  ) {
    currentMouseInteraction = null;
    return null;
  }

  currentMouseInteraction = {
    ...currentMouseInteraction,
    clickTimestampMs,
  };

  return currentMouseInteraction;
}

export function registerMouseDoubleClick(event) {
  if (!currentMouseInteraction) {
    return null;
  }

  const doubleClickTimestampMs =
    getEventTimestampMs(event);

  const precedingTimestampMs =
    currentMouseInteraction.clickTimestampMs ??
    currentMouseInteraction.upTimestampMs;

  if (
    !Number.isFinite(
      precedingTimestampMs
    )
  ) {
    currentMouseInteraction = null;
    return null;
  }

  const doubleClickDelayMs =
    doubleClickTimestampMs -
    precedingTimestampMs;

  /*
   * dblclick follows the second click immediately.
   * The interval between the first and second click
   * is irrelevant here because the second mousedown
   * has already created a new interaction.
   */
  if (
    doubleClickDelayMs < 0 ||
    doubleClickDelayMs >
      MAX_MOUSE_INTERACTION_AGE_MS
  ) {
    currentMouseInteraction = null;
    return null;
  }

  currentMouseInteraction = {
    ...currentMouseInteraction,
    doubleClickTimestampMs,
  };

  return currentMouseInteraction;
}

export function getMouseInteractionSnapshot() {
  if (!currentMouseInteraction) {
    return null;
  }

  const nowMs =
    getCurrentHighResolutionEpochMs();

  /*
   * The interaction is still active.
   *
   * pointerup can occur before the global mouseup
   * listener has stored upTimestampMs.
   */
  if (
    currentMouseInteraction.upTimestampMs ==
    null
  ) {
    const activeAgeMs =
      nowMs -
      currentMouseInteraction.downTimestampMs;

    if (
      !Number.isFinite(activeAgeMs) ||
      activeAgeMs < 0 ||
      activeAgeMs >
        MAX_ACTIVE_MOUSE_INTERACTION_AGE_MS
    ) {
      currentMouseInteraction = null;
      return null;
    }

    return {
      ...currentMouseInteraction,
    };
  }

  const latestTimestampMs =
    currentMouseInteraction
      .doubleClickTimestampMs ??
    currentMouseInteraction
      .clickTimestampMs ??
    currentMouseInteraction
      .upTimestampMs ??
    currentMouseInteraction
      .downTimestampMs ??
    null;

  if (
    !Number.isFinite(
      latestTimestampMs
    )
  ) {
    currentMouseInteraction = null;
    return null;
  }

  const interactionAgeMs =
    nowMs - latestTimestampMs;

  if (
    interactionAgeMs < 0 ||
    interactionAgeMs >
      MAX_MOUSE_INTERACTION_AGE_MS
  ) {
    currentMouseInteraction = null;
    return null;
  }

  return {
    ...currentMouseInteraction,
  };
}

export function clearMouseInteraction() {
  currentMouseInteraction = null;
}