import { INTRO_STORAGE_KEY } from "@/data/intro";

export function readIntroSeen(): boolean {
  try {
    return window.localStorage.getItem(INTRO_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markIntroSeen(): void {
  try {
    window.localStorage.setItem(INTRO_STORAGE_KEY, "1");
  } catch {
    /* private mode / blocked storage — ignore */
  }
}

export function clearIntroPendingAttribute(): void {
  try {
    document.documentElement.removeAttribute("data-intro");
  } catch {
    /* ignore */
  }
}
