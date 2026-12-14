import { SSE_BASE } from "./env";
import type { RunStatus } from "./types";

export type SseConnectionState = "connecting" | "open" | "closed" | "error";

export interface RunEventSourceCallbacks {
  onStatus?: (status: RunStatus) => void;
  onOutput?: (chunk: string) => void;
  /** Run passed. `fullOutput` is the run's complete output and replaces the streamed chunks. */
  onResult?: (fullOutput: string) => void;
  /** Run failed. `fullOutput` is the run's complete output and replaces the streamed chunks. */
  onFailed?: (fullOutput: string) => void;
  onPing?: () => void;
  onConnectionChange?: (state: SseConnectionState) => void;
  /** The connection itself dropped (not a failed run). */
  onError?: (event: Event) => void;
}

export interface RunEventSourceController {
  close: () => void;
  isClosed: () => boolean;
}

/** A named SSE event carries data; a connection error is a plain Event. */
function isServerEvent(event: Event): event is MessageEvent {
  return typeof MessageEvent !== "undefined" && event instanceof MessageEvent;
}

/**
 * Creates and connects an EventSource for streaming lab run execution events.
 * Listens for: status, output, result, failed, ping.
 * Closes itself after a terminal event ("result" or "failed").
 */
export function connectRunEventSource(
  labId: number,
  runId: number,
  callbacks: RunEventSourceCallbacks
): RunEventSourceController {
  const url = `${SSE_BASE}/v1/labs/${labId}/runs/${runId}/events`;
  let closed = false;

  callbacks.onConnectionChange?.("connecting");

  const es = new EventSource(url, { withCredentials: true });

  const safeClose = () => {
    if (!closed) {
      closed = true;
      es.close();
      callbacks.onConnectionChange?.("closed");
    }
  };

  const finish = (status: "passed" | "failed", data: string) => {
    if (closed) return;
    if (status === "passed") callbacks.onResult?.(data);
    else callbacks.onFailed?.(data);
    callbacks.onStatus?.(status);
    safeClose();
  };

  es.onopen = () => {
    if (!closed) {
      callbacks.onConnectionChange?.("open");
    }
  };

  // Native auto-reconnect is disabled: it would replay history on top of existing
  // output. The caller reconnects (with backoff) through a fresh connection.
  es.onerror = (event) => {
    // Older backends named the failure event "error", which browsers also
    // deliver here. That is a finished run, not a dropped connection.
    if (isServerEvent(event)) return;
    if (!closed) {
      closed = true;
      es.close();
      callbacks.onConnectionChange?.("error");
      callbacks.onError?.(event);
    }
  };

  es.addEventListener("status", (event: MessageEvent) => {
    if (closed) return;
    const status = String(event.data ?? "").trim() as RunStatus;
    if (status) {
      callbacks.onStatus?.(status);
    }
  });

  es.addEventListener("output", (event: MessageEvent) => {
    if (closed) return;
    callbacks.onOutput?.(event.data);
  });

  es.addEventListener("result", (event: MessageEvent) => finish("passed", event.data || ""));
  es.addEventListener("failed", (event: MessageEvent) => finish("failed", event.data || ""));
  // Backwards compatibility with backends that still send "error" for a failed run.
  es.addEventListener("error", (event: Event) => {
    if (isServerEvent(event)) finish("failed", event.data || "");
  });

  es.addEventListener("ping", () => {
    if (closed) return;
    callbacks.onPing?.();
  });

  return {
    close: safeClose,
    isClosed: () => closed,
  };
}
