"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { CinematicIntro } from "@/components/intro/CinematicIntro";
import { clearIntroPendingAttribute } from "@/lib/intro-storage";

type IntroContextValue = {
  open: boolean;
  replayIntro: () => void;
  closeIntro: () => void;
};

const IntroContext = createContext<IntroContextValue | null>(null);

export function IntroProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [returnHomeOnClose, setReturnHomeOnClose] = useState(false);

  useEffect(() => {
    // Full page loads and refreshes remount the shell — always open the intro on home.
    // In-app navigations keep this provider mounted, so the intro will not replay then.
    if (pathname === "/") {
      setOpen(true);
      setReturnHomeOnClose(false);
    } else {
      clearIntroPendingAttribute();
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  const closeIntro = useCallback(() => {
    clearIntroPendingAttribute();
    setOpen(false);
    if (returnHomeOnClose && pathname !== "/") {
      router.push("/");
    }
    setReturnHomeOnClose(false);
  }, [pathname, returnHomeOnClose, router]);

  const replayIntro = useCallback(() => {
    setReturnHomeOnClose(pathname !== "/");
    clearIntroPendingAttribute();
    setOpen(true);
  }, [pathname]);

  const value = useMemo(
    () => ({ open, replayIntro, closeIntro }),
    [open, replayIntro, closeIntro],
  );

  return (
    <IntroContext.Provider value={value}>
      {children}
      {ready ? (
        <CinematicIntro open={open} onComplete={closeIntro} onSkip={closeIntro} />
      ) : null}
    </IntroContext.Provider>
  );
}

export function useIntro() {
  const ctx = useContext(IntroContext);
  if (!ctx) {
    throw new Error("useIntro must be used within IntroProvider");
  }
  return ctx;
}
