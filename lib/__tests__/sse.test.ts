import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { connectRunEventSource, type RunEventSourceCallbacks } from "../sse";

/**
 * Minimal EventSource with browser dispatch semantics: `onX` handler
 * properties are listeners registered at assignment time, and a server event
 * named "error" reaches both `onerror` and `addEventListener("error")`.
 */
class FakeEventSource extends EventTarget {
  static last: FakeEventSource | null = null;
  url: string;
  withCredentials: boolean;
  closed = false;

  constructor(url: string, init?: EventSourceInit) {
    super();
    this.url = url;
    this.withCredentials = Boolean(init?.withCredentials);
    FakeEventSource.last = this;
  }
  set onopen(fn: (e: Event) => void) {
    this.addEventListener("open", fn);
  }
  set onerror(fn: (e: Event) => void) {
    this.addEventListener("error", fn);
  }
  close() {
    this.closed = true;
  }
  /** A named server event (always a MessageEvent with data). */
  send(type: string, data: string) {
    this.dispatchEvent(new MessageEvent(type, { data }));
  }
  /** A dropped connection (a plain Event without data). */
  drop() {
    this.dispatchEvent(new Event("error"));
  }
  open() {
    this.dispatchEvent(new Event("open"));
  }
}

function connect() {
  const calls = {
    status: [] as string[],
    output: [] as string[],
    result: [] as string[],
    failed: [] as string[],
    states: [] as string[],
    connectionErrors: 0,
  };
  const callbacks: RunEventSourceCallbacks = {
    onStatus: (s) => calls.status.push(s),
    onOutput: (c) => calls.output.push(c),
    onResult: (o) => calls.result.push(o),
    onFailed: (o) => calls.failed.push(o),
    onConnectionChange: (s) => calls.states.push(s),
    onError: () => calls.connectionErrors++,
  };
  const controller = connectRunEventSource(3, 42, callbacks);
  const es = FakeEventSource.last!;
  return { calls, controller, es };
}

beforeEach(() => {
  vi.stubGlobal("EventSource", FakeEventSource);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("connectRunEventSource", () => {
  it("connects to the run's events URL with credentials", () => {
    const { es } = connect();
    expect(es.url).toBe("/v1/labs/3/runs/42/events");
    expect(es.withCredentials).toBe(true);
  });

  it("streams status and output, then finishes on result", () => {
    const { calls, controller, es } = connect();
    es.open();
    es.send("status", "running");
    es.send("output", "line 1\n");
    es.send("result", "line 1\nall done");
    es.send("output", "late chunk");

    expect(calls.status).toEqual(["running", "passed"]);
    expect(calls.output).toEqual(["line 1\n"]);
    expect(calls.result).toEqual(["line 1\nall done"]);
    expect(calls.states).toEqual(["connecting", "open", "closed"]);
    expect(controller.isClosed()).toBe(true);
    expect(es.closed).toBe(true);
  });

  it("marks the run failed on a `failed` event without treating it as a dropped connection", () => {
    const { calls, es } = connect();
    es.open();
    es.send("failed", "test 2 exited with code 1");

    expect(calls.failed).toEqual(["test 2 exited with code 1"]);
    expect(calls.status).toEqual(["failed"]);
    expect(calls.connectionErrors).toBe(0);
    expect(calls.states).not.toContain("error");
  });

  it("treats a legacy named `error` event as a failed run, not a connection error", () => {
    // Regression: onerror used to swallow this, schedule reconnects, and drop the payload.
    const { calls, es } = connect();
    es.open();
    es.send("error", "test 2 exited with code 1");

    expect(calls.failed).toEqual(["test 2 exited with code 1"]);
    expect(calls.status).toEqual(["failed"]);
    expect(calls.connectionErrors).toBe(0);
    expect(calls.states).toEqual(["connecting", "open", "closed"]);
  });

  it("reports a dropped connection once and stops listening", () => {
    const { calls, es } = connect();
    es.open();
    es.drop();
    es.drop();
    es.send("output", "after drop");

    expect(calls.connectionErrors).toBe(1);
    expect(calls.states).toEqual(["connecting", "open", "error"]);
    expect(calls.output).toEqual([]);
    expect(es.closed).toBe(true);
  });

  it("ignores everything after close()", () => {
    const { calls, controller, es } = connect();
    controller.close();
    es.send("failed", "x");
    es.send("status", "running");
    expect(calls.failed).toEqual([]);
    expect(calls.status).toEqual([]);
  });
});
