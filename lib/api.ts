import { API_BASE } from "./env";
import type {
  User,
  Lab,
  LabRun,
  LabResult,
  RepoResponse,
  RepoRequest,
  CreateRunRequest,
  HealthResponse,
  ApiErrorResponse,
} from "./types";

export class ApiError extends Error {
  /** HTTP status code. */
  status: number;
  /** Machine-readable error code from the API's `error` field, e.g. `active_run_exists`. */
  code: string;

  constructor(status: number, message: string, code = "") {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

/** Builds an ApiError from a failed response, preferring the human-readable `message`. */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  let message = `HTTP ${response.status} ${response.statusText}`.trim();
  let code = "";
  try {
    const body = (await response.json()) as Partial<ApiErrorResponse>;
    if (body && typeof body.error === "string") {
      code = body.error;
      message = body.error;
    }
    if (body && typeof body.message === "string" && body.message) {
      message = body.message;
    }
  } catch {
    // Not JSON: keep the status text.
  }
  return new ApiError(response.status, message, code);
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers = new Headers(options.headers || {});

  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    const error = await errorFromResponse(response);

    if (response.status === 401) {
      if (unauthorizedHandler) {
        unauthorizedHandler();
      } else if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    throw error;
  }

  // If 204 No Content, return empty object / undefined
  if (response.status === 204) {
    return {} as T;
  }

  return (await response.json()) as T;
}

export const api = {
  /**
   * Current authenticated user. Returns 401 if not logged in.
   */
  async getMe(): Promise<User> {
    return request<User>("/v1/me");
  },

  /**
   * Log out current user, clearing backend session cookies.
   */
  async logout(): Promise<void> {
    await request<void>("/v1/auth/logout", {
      method: "POST",
    });
  },

  /**
   * Get saved user repository.
   */
  async getUserRepo(): Promise<RepoResponse> {
    return request<RepoResponse>("/v1/me/repo");
  },

  /**
   * Save user repository.
   */
  async setUserRepo(github_repo: string): Promise<RepoResponse> {
    const payload: RepoRequest = { github_repo };
    return request<RepoResponse>("/v1/me/repo", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },

  /**
   * List available labs. Public.
   */
  async getLabs(): Promise<Lab[]> {
    return request<Lab[]>("/v1/labs");
  },

  /**
   * One lab. Public.
   */
  async getLab(labId: number): Promise<Lab> {
    return request<Lab>(`/v1/labs/${labId}`);
  },

  /**
   * Create and enqueue a lab run. Without `githubRepo` the user's saved
   * repository is used.
   */
  async createRun(
    labId: number,
    githubRepo?: string,
    turnstileToken?: string
  ): Promise<LabRun> {
    const headers: Record<string, string> = {};
    if (turnstileToken) {
      headers["CF-Turnstile-Response"] = turnstileToken;
    }
    const repo = githubRepo?.trim();
    const payload: CreateRunRequest | undefined = repo ? { github_repo: repo } : undefined;

    return request<LabRun>(`/v1/labs/${labId}/runs`, {
      method: "POST",
      headers,
      body: payload ? JSON.stringify(payload) : undefined,
    });
  },

  /**
   * The caller's most recent runs across all labs, newest first (limit 1-100).
   */
  async listRuns(limit?: number): Promise<LabRun[]> {
    const query = limit ? `?limit=${limit}` : "";
    return request<LabRun[]>(`/v1/runs${query}`);
  },

  /**
   * One of the caller's runs by id alone; use its `lab_id` for lab-scoped calls.
   */
  async findRun(runId: number): Promise<LabRun> {
    return request<LabRun>(`/v1/runs/${runId}`);
  },

  /**
   * List runs for a specific lab.
   */
  async getLabRuns(labId: number): Promise<LabRun[]> {
    return request<LabRun[]>(`/v1/labs/${labId}/runs`);
  },

  /**
   * Get detail for one run.
   */
  async getRun(labId: number, runId: number): Promise<LabRun> {
    return request<LabRun>(`/v1/labs/${labId}/runs/${runId}`);
  },

  /**
   * Get persisted run result output.
   */
  async getRunResult(labId: number, runId: number): Promise<LabResult> {
    return request<LabResult>(`/v1/labs/${labId}/runs/${runId}/result`);
  },

  /**
   * Liveness probe / backend health.
   */
  async getHealth(): Promise<HealthResponse> {
    return request<HealthResponse>("/healthz");
  },
};
