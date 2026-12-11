/** Cinematic site intro — configurable launch film source. */
export const INTRO_STORAGE_KEY = "echoes_intro_seen";

export const introFilm = {
  /** Official launch video. Replace or override via admin /api/film when preferred. */
  videoSrc:
    "https://bookmedia-assests.s3.ap-south-1.amazonaws.com/WhatsApp+Video+2026-12-10+at+12.11.41.mp4",
  /** Optional English WebVTT path, e.g. "/subtitles/launch-en.vtt" */
  subtitlesEn: null as string | null,
};

export const introTiming = {
  ribbonMs: 3200,
  brandMs: 3400,
  exitMs: 900,
  reducedRibbonMs: 400,
  reducedBrandMs: 900,
  reducedExitMs: 350,
};
