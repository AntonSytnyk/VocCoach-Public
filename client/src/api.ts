import type { Rating, Stats, Word, WordInput } from "./types";

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    headers: { "Content-Type": "application/json", ...(options?.headers ?? {}) },
    ...options,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data as T;
}

export const api = {
  getWords: () => request<Word[]>("/words"),
  getWord: (id: string) => request<Word>(`/words/${id}`),
  getStats: () => request<Stats>("/words/stats"),
  getDueWords: () => request<Word[]>("/words/due"),
  createWord: (payload: WordInput) =>
    request<Word>("/words", { method: "POST", body: JSON.stringify(payload) }),
  updateWord: (id: number, payload: WordInput) =>
    request<Word>(`/words/${id}`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteWord: (id: number) => request<void>(`/words/${id}`, { method: "DELETE" }),
  reviewWord: (id: number, rating: Rating) =>
    request<Word>(`/words/${id}/review`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),
};
