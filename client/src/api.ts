import type {
  AiStatus,
  AuthUser,
  CefrLevel,
  Course,
  ExtractResult,
  ImportResult,
  ShareDeck,
  MistakeList,
  SuggestResult,
  Profile,
  Rating,
  Stats,
  Word,
  WordContext,
  WordInput,
} from "./types";

let profileId: number | null = null;

export function setProfileId(id: number | null) {
  profileId = id;
}

const REQUEST_MS = 20_000;

export function isApiNetworkError(error: unknown) {
  if (!(error instanceof Error)) return false;
  const message = error.message.toLowerCase();
  return (
    error.name === "TypeError" ||
    error.name === "AbortError" ||
    message === "load failed" ||
    message === "failed to fetch" ||
    message === "network" ||
    message.includes("networkerror") ||
    message.includes("network request failed") ||
    message.includes("aborted")
  );
}

async function request<T>(path: string, options?: RequestInit, attempt = 0): Promise<T> {
  const headers: Record<string, string> = {
    ...(options?.headers as Record<string, string> | undefined),
  };
  if (profileId) {
    headers["X-Profile-Id"] = String(profileId);
  }
  if (options?.body != null && options.body !== "" && !headers["Content-Type"] && !headers["content-type"]) {
    headers["Content-Type"] = "application/json";
  }

  const method = String(options?.method || "GET").toUpperCase();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_MS);

  try {
    const res = await fetch(`/api${path}`, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    });

    if (res.status === 204) {
      return undefined as T;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }
    return data as T;
  } catch (error) {
    if (attempt < 1 && method === "GET" && isApiNetworkError(error)) {
      await new Promise((resolve) => setTimeout(resolve, 400));
      return request<T>(path, options, attempt + 1);
    }
    if (isApiNetworkError(error)) {
      throw new Error("NETWORK");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  me: () => request<{ user: AuthUser | null }>("/auth/me"),
  register: (payload: { name: string; email: string; password: string; nativeLang?: string }) =>
    request<{ user: AuthUser }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  login: (payload: { email: string; password: string }) =>
    request<{ user: AuthUser }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  logout: () => request<void>("/auth/logout", { method: "POST" }),
  updateAccount: (payload: {
    name: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    request<{ user: AuthUser }>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  deleteAccount: (payload: { currentPassword?: string; confirmEmail?: string }) =>
    request<void>("/auth/me", {
      method: "DELETE",
      body: JSON.stringify(payload),
    }),
  googleStatus: () => request<{ enabled: boolean }>("/auth/google/status"),
  getProfiles: () => request<Profile[]>("/profiles"),
  createProfile: (payload: {
    name: string;
    level: CefrLevel;
    avatar?: string;
    courseCode?: string;
    nativeLang?: string;
    dailyGoal?: number;
  }) => request<Profile>("/profiles", { method: "POST", body: JSON.stringify(payload) }),
  updateProfile: (
    id: number,
    payload: {
      name: string;
      level: CefrLevel;
      avatar?: string;
      nativeLang?: string;
      dailyGoal?: number;
      courseCode?: string;
    },
  ) => request<Profile>(`/profiles/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteProfile: (id: number) => request<void>(`/profiles/${id}`, { method: "DELETE" }),
  getCourses: () => request<Course[]>("/courses"),
  startCourse: (code: string) =>
    request<Course[]>(`/courses/${code}/start`, { method: "POST" }),
  getWords: () => request<Word[]>("/words"),
  getWord: (id: string) => request<Word>(`/words/${id}`),
  getStats: () => request<Stats>("/words/stats"),
  getDueWords: () => request<Word[]>("/words/due"),
  getWeakWords: () => request<Word[]>("/words/weak"),
  getMistakes: () => request<MistakeList>("/words/mistakes"),
  clearMistakes: (id: number) => request<void>(`/words/${id}/mistakes`, { method: "DELETE" }),
  getAiStatus: () => request<AiStatus>("/words/ai"),
  extractWords: (text: string) =>
    request<ExtractResult>("/words/extract", {
      method: "POST",
      body: JSON.stringify({ text }),
    }),
  suggestWords: (payload: { level?: CefrLevel; topic?: string }) =>
    request<SuggestResult>("/words/suggest", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  enrichWord: (payload: { word: string; level?: CefrLevel }) =>
    request<WordContext>("/words/enrich", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createWord: (payload: WordInput) =>
    request<Word>("/words", { method: "POST", body: JSON.stringify(payload) }),
  importWords: (words: WordInput[]) =>
    request<ImportResult>("/words/import", {
      method: "POST",
      body: JSON.stringify({ words }),
    }),
  createShare: (rotate = false) =>
    request<{ token: string }>("/shares", {
      method: "POST",
      body: JSON.stringify({ rotate }),
    }),
  getShare: (token: string) => request<ShareDeck>(`/shares/${token}`),
  copyShare: (token: string, words?: string[]) =>
    request<ImportResult>(`/shares/${token}/copy`, {
      method: "POST",
      body: JSON.stringify(words ? { words } : {}),
    }),
  revokeShare: () => request<void>("/shares", { method: "DELETE" }),
  updateWord: (id: number, payload: WordInput) =>
    request<Word>(`/words/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteWord: (id: number) => request<void>(`/words/${id}`, { method: "DELETE" }),
  reviewWord: (
    id: number,
    rating: Rating,
    extra?: { answer?: string; correct?: boolean; exerciseType?: string; prompt?: string },
  ) =>
    request<Word>(`/words/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ rating, ...extra }),
    }),
};
