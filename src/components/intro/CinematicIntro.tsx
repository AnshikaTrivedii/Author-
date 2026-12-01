"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import { bookOne } from "@/data/anugoonj";
import { introFilm, introTiming } from "@/data/intro";
import { platform } from "@/data/site";
import { useLanguage } from "@/components/layout/LanguageProvider";
import { easeCinematic, easeCurtain } from "@/lib/motion";
import { useHydratedReducedMotion } from "@/lib/reduced-motion";
import { clearIntroPendingAttribute } from "@/lib/intro-storage";
import { cn } from "@/lib/utils";

type Stage = "ribbon" | "brand" | "video" | "exiting";

function mediaSrc(value: string) {
  return value.startsWith("https://") ? value : encodeURI(value);
}

function IntroParticles({ reduce }: { reduce: boolean }) {
  if (reduce) return null;
  return (
    <div className="intro-particles pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {Array.from({ length: 18 }, (_, i) => (
        <span key={i} className="intro-particle" style={{ "--i": i } as CSSProperties} />
      ))}
    </div>
  );
}

export function CinematicIntro({
  open,
  onComplete,
  onSkip,
}: {
  open: boolean;
  onComplete: () => void;
  onSkip: () => void;
}) {
  const { t } = useLanguage();
  const reduce = useHydratedReducedMotion();
  const videoRef = useRef<HTMLVideoElement>(null);
  const timersRef = useRef<number[]>([]);
  const closingRef = useRef(false);

  const [stage, setStage] = useState<Stage>("ribbon");
  const [visible, setVisible] = useState(false);
  const [reachedVideo, setReachedVideo] = useState(false);
  const [videoSrc, setVideoSrc] = useState(introFilm.videoSrc);
  const [subtitles, setSubtitles] = useState<string | null>(introFilm.subtitlesEn);
  const [videoError, setVideoError] = useState("");
  const [videoLoading, setVideoLoading] = useState(true);
  const [needsGesture, setNeedsGesture] = useState(false);
  const [fadeHome, setFadeHome] = useState(false);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const stopVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }, []);

  const finish = useCallback(
    (viaSkip: boolean) => {
      if (closingRef.current) return;
      closingRef.current = true;
      clearTimers();
      setFadeHome(true);
      setStage("exiting");
      const video = videoRef.current;
      if (video) {
        video.pause();
      }
      const exitMs = reduce ? introTiming.reducedExitMs : introTiming.exitMs;
      const id = window.setTimeout(() => {
        stopVideo();
        clearIntroPendingAttribute();
        setVisible(false);
        setFadeHome(false);
        if (viaSkip) onSkip();
        else onComplete();
        closingRef.current = false;
      }, exitMs);
      timersRef.current.push(id);
    },
    [clearTimers, onComplete, onSkip, reduce, stopVideo],
  );

  const skip = useCallback(() => {
    finish(true);
  }, [finish]);

  useLayoutEffect(() => {
    if (!open) return;
    closingRef.current = false;
    setVisible(true);
    setStage("ribbon");
    setReachedVideo(false);
    setVideoError("");
    setVideoLoading(true);
    setNeedsGesture(false);
    setFadeHome(false);
    clearIntroPendingAttribute();
  }, [open]);

  useEffect(() => {
    if (!open) {
      clearTimers();
      stopVideo();
      setVisible(false);
      setStage("ribbon");
      setReachedVideo(false);
      setVideoError("");
      setVideoLoading(true);
      setNeedsGesture(false);
      setFadeHome(false);
      closingRef.current = false;
      return;
    }

    setVideoSrc(introFilm.videoSrc);
    setSubtitles(introFilm.subtitlesEn);

    let active = true;
    fetch("/api/film")
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { subtitlesEn?: string | null } | null) => {
        if (!active || !data?.subtitlesEn) return;
        setSubtitles(data.subtitlesEn);
      })
      .catch(() => undefined);

    const ribbonMs = reduce ? introTiming.reducedRibbonMs : introTiming.ribbonMs;
    const brandMs = reduce ? introTiming.reducedBrandMs : introTiming.brandMs;

    const toBrand = window.setTimeout(() => {
      if (!closingRef.current) setStage("brand");
    }, ribbonMs);
    const toVideo = window.setTimeout(() => {
      if (closingRef.current) return;
      setReachedVideo(true);
      setStage("video");
    }, ribbonMs + brandMs);
    timersRef.current.push(toBrand, toVideo);

    return () => {
      active = false;
      clearTimers();
    };
  }, [open, reduce, clearTimers, stopVideo]);

  useEffect(() => {
    if (!open || stage !== "video") return;
    const video = videoRef.current;
    if (!video) return;

    let cancelled = false;
    setVideoLoading(true);
    setNeedsGesture(false);
    setVideoError("");

    const tryPlay = async () => {
      try {
        video.muted = false;
        await video.play();
        if (!cancelled) {
          setVideoLoading(false);
          setNeedsGesture(false);
        }
      } catch {
        try {
          video.muted = true;
          await video.play();
          if (!cancelled) {
            setVideoLoading(false);
            setNeedsGesture(true);
          }
        } catch {
          if (!cancelled) {
            setVideoLoading(false);
            setVideoError(t("introVideoFailed"));
          }
        }
      }
    };

    const onCanPlay = () => {
      void tryPlay();
    };
    const onEnded = () => {
      finish(false);
    };
    const onError = () => {
      setVideoLoading(false);
      setVideoError(t("introVideoFailed"));
    };
    const onPlaying = () => setVideoLoading(false);

    video.addEventListener("canplay", onCanPlay);
    video.addEventListener("ended", onEnded);
    video.addEventListener("error", onError);
    video.addEventListener("playing", onPlaying);
    video.load();
    void tryPlay();

    return () => {
      cancelled = true;
      video.removeEventListener("canplay", onCanPlay);
      video.removeEventListener("ended", onEnded);
      video.removeEventListener("error", onError);
      video.removeEventListener("playing", onPlaying);
      video.pause();
    };
  }, [open, stage, videoSrc, finish, t]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") skip();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, skip]);

  async function enableSound() {
    const video = videoRef.current;
    if (!video) return;
    video.muted = false;
    try {
      await video.play();
      setNeedsGesture(false);
      setVideoError("");
    } catch {
      setVideoError(t("introVideoFailed"));
    }
  }

  if (!visible && !open) return null;

  const showCurtains = stage === "ribbon";
  const showBrand = stage === "ribbon" || stage === "brand";
  const showVideo =
    reachedVideo && (stage === "video" || stage === "exiting");
  const brandReady = stage === "brand" || reduce;

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          key="cinematic-intro"
          role="dialog"
          aria-modal="true"
          aria-label={t("introAria")}
          initial={{ opacity: 1 }}
          animate={{ opacity: fadeHome ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduce ? 0.35 : 0.9, ease: easeCinematic }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#0a0908]"
        >
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 70% 55% at 50% 42%, rgba(166,138,99,0.16), transparent 62%), linear-gradient(180deg, #0a0908 0%, #121110 48%, #0d0d0c 100%)",
            }}
            aria-hidden="true"
          />
          <IntroParticles reduce={reduce} />

          {/* Brand sits behind the curtains, then holds centre stage */}
          <AnimatePresence>
            {showBrand ? (
              <motion.div
                key="brand"
                className="relative z-10 px-6 text-center"
                initial={reduce ? { opacity: 1 } : { opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -14 }}
                transition={{
                  duration: reduce ? 0.35 : 1.4,
                  ease: easeCinematic,
                  delay: reduce ? 0 : stage === "ribbon" ? 0.9 : 0,
                }}
              >
                <p className="label-meta mb-6 text-gilt/80">{t("introEyebrow")}</p>
                <h1 className="font-serif text-[clamp(1.85rem,7.5vw,4.25rem)] leading-[0.95] tracking-[0.08em] text-ivory">
                  {["ECHOES", "OF", "MEMORIES"].map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </h1>
                <p className="mt-4 font-serif text-[clamp(1.35rem,4.2vw,2.35rem)] leading-[1.2] tracking-[0.04em] text-ivory/88">
                  {platform.titleLines.hi.map((line) => (
                    <span key={line} className="block">
                      {line}
                    </span>
                  ))}
                </p>
                <motion.div
                  className="mx-auto mt-7 max-w-lg space-y-2"
                  initial={reduce ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: brandReady ? 1 : 0.35, y: 0 }}
                  transition={{ delay: reduce ? 0 : 1.1, duration: 1, ease: easeCinematic }}
                >
                  <p className="font-serif text-[clamp(1.05rem,2.8vw,1.45rem)] leading-snug text-gilt/90 italic">
                    {bookOne.tagline.en}
                  </p>
                  <p className="font-serif text-[clamp(1rem,2.5vw,1.3rem)] leading-snug text-gilt/75 italic">
                    {bookOne.tagline.hi}
                  </p>
                </motion.div>
                <motion.div
                  className="mx-auto mt-8 space-y-2"
                  initial={reduce ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: brandReady ? 1 : 0.25, y: 0 }}
                  transition={{ delay: reduce ? 0 : 1.45, duration: 1, ease: easeCinematic }}
                >
                  <p className="label-meta text-ivory/80">{t("introLaunchEn")}</p>
                  <p className="label-meta text-ivory/65">{t("introLaunchHi")}</p>
                </motion.div>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Ribbon / curtain */}
          <AnimatePresence>
            {showCurtains ? (
              <>
                <motion.div
                  key="curtain-left"
                  className="intro-curtain intro-curtain-left absolute inset-y-0 left-0 z-20 w-[52%] origin-left"
                  initial={{ x: "0%" }}
                  animate={{ x: "-105%" }}
                  exit={{ x: "-105%", opacity: 0 }}
                  transition={{
                    duration: reduce ? 0.35 : 2.65,
                    ease: easeCurtain,
                    delay: reduce ? 0 : 0.28,
                  }}
                  aria-hidden="true"
                />
                <motion.div
                  key="curtain-right"
                  className="intro-curtain intro-curtain-right absolute inset-y-0 right-0 z-20 w-[52%] origin-right"
                  initial={{ x: "0%" }}
                  animate={{ x: "105%" }}
                  exit={{ x: "105%", opacity: 0 }}
                  transition={{
                    duration: reduce ? 0.35 : 2.65,
                    ease: easeCurtain,
                    delay: reduce ? 0 : 0.28,
                  }}
                  aria-hidden="true"
                />
                <motion.div
                  key="curtain-seam"
                  className="absolute top-[10%] bottom-[10%] left-1/2 z-30 w-px -translate-x-1/2 bg-gradient-to-b from-transparent via-gilt/75 to-transparent"
                  initial={{ scaleY: 0.15, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: [0, 1, 0.2, 0] }}
                  transition={{ duration: reduce ? 0.25 : 2.2, ease: easeCinematic }}
                  aria-hidden="true"
                />
              </>
            ) : null}
          </AnimatePresence>

          {/* Launch video */}
          {showVideo ? (
            <motion.div
              className="absolute inset-0 z-10 flex items-center justify-center bg-ink"
              initial={{ opacity: 0 }}
              animate={{ opacity: fadeHome ? 0 : 1 }}
              transition={{ duration: reduce ? 0.3 : 1.1, ease: easeCinematic }}
            >
              <video
                ref={videoRef}
                className="max-h-[100dvh] max-w-[100dvw] bg-ink object-contain"
                playsInline
                preload="auto"
                controls={false}
                aria-label={t("introVideoLabel")}
              >
                <source src={mediaSrc(videoSrc)} type="video/mp4" />
                {subtitles ? (
                  <track
                    kind="subtitles"
                    srcLang="en"
                    label="English"
                    src={encodeURI(subtitles)}
                    default
                  />
                ) : null}
              </video>

              {videoLoading && !videoError ? (
                <p className="label-meta absolute bottom-20 left-1/2 -translate-x-1/2 text-ivory/60">
                  {t("introLoading")}
                </p>
              ) : null}

              {videoError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 bg-ink/90 px-6 text-center">
                  <p className="max-w-md font-serif text-xl text-ivory/85" role="alert">
                    {videoError}
                  </p>
                  <button
                    type="button"
                    onClick={skip}
                    className="label-meta border border-ivory/40 px-6 py-3 text-ivory transition-colors hover:border-gilt hover:text-gilt"
                  >
                    {t("skipIntro")}
                  </button>
                </div>
              ) : null}

              {needsGesture && !videoError ? (
                <button
                  type="button"
                  onClick={() => void enableSound()}
                  className="label-meta absolute bottom-20 left-1/2 z-20 -translate-x-1/2 border border-gilt/60 bg-ink/70 px-5 py-3 text-gilt backdrop-blur-[2px] transition-colors hover:border-gilt hover:text-ivory"
                >
                  {t("introEnableSound")}
                </button>
              ) : null}
            </motion.div>
          ) : null}

          {/* Skip — always available while intro is active */}
          {stage !== "exiting" ? (
            <button
              type="button"
              onClick={skip}
              className="label-meta absolute right-5 bottom-6 z-40 text-ivory/55 transition-colors duration-500 hover:text-gilt sm:right-8 sm:bottom-8"
            >
              {t("skipIntro")}
            </button>
          ) : null}
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
