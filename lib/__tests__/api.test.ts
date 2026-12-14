import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, ApiError, setUnauthorizedHandler } from "../api";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.unstubAllGlobals();
  setUnauthorizedHandler(null);
});

describe("api errors", () => {
  it("prefers the human-readable message and keeps the code", async () => {
    fetchMock.mockResolvedValue(
      json(409, { error: "active_run_exists", message: "you already have a run in progress" })
    );
    const err = await api.createRun(1, "acme/widget").catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(409);
    expect(err.code).toBe("active_run_exists");
    expect(err.message).toBe("you already have a run in progress");
  });

  it("falls back to `error`, then to the status line", async () => {
    fetchMock.mockResolvedValueOnce(json(404, { error: "not found" }));
    await expect(api.getLab(9)).rejects.toMatchObject({ status: 404, message: "not found" });

    fetchMock.mockResolvedValueOnce(new Response("<html>", { status: 502, statusText: "Bad Gateway" }));
    await expect(api.getLab(9)).rejects.toMatchObject({ status: 502, message: "HTTP 502 Bad Gateway" });
  });

  it("notifies the unauthorized handler on 401", async () => {
    const handler = vi.fn();
    setUnauthorizedHandler(handler);
    fetchMock.mockResolvedValue(json(401, { error: "unauthorized" }));
    await expect(api.getMe()).rejects.toBeInstanceOf(ApiError);
    expect(handler).toHaveBeenCalledOnce();
  });
});

describe("api requests", () => {
  it("createRun sends the repo and Turnstile token", async () => {
    fetchMock.mockResolvedValue(json(202, { id: 5 }));
    await api.createRun(2, " acme/widget ", "tok");
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/v1/labs/2/runs");
    expect(init.method).toBe("POST");
    expect(init.credentials).toBe("include");
    expect(JSON.parse(init.body)).toEqual({ github_repo: "acme/widget" });
    expect(new Headers(init.headers).get("CF-Turnstile-Response")).toBe("tok");
  });

  it("createRun without a repo sends no body so the saved repo is used", async () => {
    fetchMock.mockResolvedValue(json(202, { id: 5 }));
    await api.createRun(2);
    const [, init] = fetchMock.mock.calls[0];
    expect(init.body).toBeUndefined();
    expect(new Headers(init.headers).has("Content-Type")).toBe(false);
  });

  it("uses the cross-lab run endpoints", async () => {
    fetchMock.mockImplementation(async () => json(200, []));
    await api.listRuns(6);
    await api.listRuns();
    fetchMock.mockResolvedValueOnce(json(200, { id: 7, lab_id: 3 }));
    const run = await api.findRun(7);
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual(["/v1/runs?limit=6", "/v1/runs", "/v1/runs/7"]);
    expect(run.lab_id).toBe(3);
  });
});
