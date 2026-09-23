import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, isApiNetworkError, setProfileId } from "./api";
import { useAuth } from "./auth";
import type { CefrLevel, Profile } from "./types";

const STORAGE_KEY = "vc_profile_id";

type ProfilePayload = {
  name: string;
  level: CefrLevel;
  avatar?: string;
  nativeLang?: string;
  dailyGoal?: number;
  courseCode?: string;
};

type ProfileContextValue = {
  profiles: Profile[];
  current: Profile | null;
  ready: boolean;
  error: string;
  select: (id: number) => void;
  create: (
    name: string,
    level: CefrLevel,
    avatar?: string,
    courseCode?: string,
    nativeLang?: string,
    dailyGoal?: number,
  ) => Promise<Profile>;
  update: (id: number, payload: ProfilePayload) => Promise<void>;
  remove: (id: number) => Promise<void>;
  startCourse: (code: string) => Promise<void>;
  refresh: () => Promise<void>;
};

const ProfileContext = createContext<ProfileContextValue | null>(null);

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user, ready: authReady } = useAuth();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [currentId, setCurrentId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  async function load(preferredId?: number | null) {
    const list = await api.getProfiles();
    setProfiles(list);
    const storageKey = user ? `${STORAGE_KEY}_${user.id}` : STORAGE_KEY;
    const saved = preferredId ?? Number(localStorage.getItem(storageKey));
    const next = list.find((item) => item.id === saved) ?? list[0] ?? null;
    if (next) {
      setCurrentId(next.id);
      setProfileId(next.id);
      localStorage.setItem(storageKey, String(next.id));
    } else {
      setCurrentId(null);
      setProfileId(null);
    }
    return list;
  }

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfiles([]);
      setCurrentId(null);
      setProfileId(null);
      setError("");
      setReady(true);
      return;
    }

    setReady(false);
    load()
      .then(() => setError(""))
      .catch((err: Error) => setError(isApiNetworkError(err) || err.message === "NETWORK" ? "NETWORK" : err.message))
      .finally(() => setReady(true));
  }, [authReady, user?.id]);

  const value = useMemo<ProfileContextValue>(() => {
    const current = profiles.find((item) => item.id === currentId) ?? null;

    return {
      profiles,
      current,
      ready: ready && authReady,
      error,
      select(id: number) {
        const match = profiles.find((item) => item.id === id);
        if (!match || !user) return;
        setCurrentId(id);
        setProfileId(id);
        localStorage.setItem(`${STORAGE_KEY}_${user.id}`, String(id));
      },
      async create(name: string, level: CefrLevel, avatar = "", courseCode = "en", nativeLang = "ru", dailyGoal = 10) {
        const created = await api.createProfile({ name, level, avatar, courseCode, nativeLang, dailyGoal });
        await load(created.id);
        return created;
      },
      async update(id: number, payload: ProfilePayload) {
        await api.updateProfile(id, payload);
        await load(currentId);
      },
      async remove(id: number) {
        await api.deleteProfile(id);
        const fallback = profiles.find((item) => item.id !== id)?.id ?? null;
        await load(fallback);
      },
      async startCourse(code: string) {
        await api.startCourse(code);
        await load(currentId);
      },
      async refresh() {
        try {
          await load(currentId);
          setError("");
        } catch (err) {
          setError(
            err instanceof Error && (isApiNetworkError(err) || err.message === "NETWORK")
              ? "NETWORK"
              : err instanceof Error
                ? err.message
                : "NETWORK",
          );
        }
      },
    };
  }, [profiles, currentId, ready, authReady, error, user]);

  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useProfile() {
  const value = useContext(ProfileContext);
  if (!value) {
    throw new Error("useProfile must be used within ProfileProvider");
  }
  return value;
}
