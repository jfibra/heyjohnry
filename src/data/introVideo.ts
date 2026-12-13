/**
 * The intro video shown on the homepage, About, Contact and the service
 * landing pages (src/components/video/IntroVideoSection.tsx).
 *
 * The file in public/videos/ is the 1080p HEVC original (170 MB, which not
 * every browser plays) re-encoded to 720p H.264 + AAC with the index at the
 * start, so it streams in every browser:
 *
 *   ffmpeg -i original.mp4 -c:v libx264 -preset slow -crf 25 -profile:v high \
 *     -level 4.0 -pix_fmt yuv420p -vf scale=1280:720:flags=lanczos \
 *     -c:a aac -b:a 128k -ac 2 -movflags +faststart johnry-fibra-intro.mp4
 *
 * The poster is the frame at 1.8 s. Captions are burned into the picture.
 * Replacing the video: keep the file names or change them here (the
 * /videos/ files are cached for a month, so a new name shows sooner).
 */
export const introVideo = {
  src: "/videos/johnry-fibra-intro.mp4",
  poster: "/videos/johnry-fibra-intro-poster.jpg",
  width: 1280,
  height: 720,
  durationSeconds: 97,
  /** ISO 8601 duration for the VideoObject JSON-LD. */
  isoDuration: "PT1M37S",
  uploadDate: "2026-12-13",
  title: "Meet Johnry Fibra, full-stack web developer",
  description:
    "A short introduction from Johnry Fibra, a full-stack web developer in Cebu, Philippines: the internal tools and business solutions Johnry builds, and the stack behind them (React, Next.js, Laravel, PHP and Supabase).",
} as const;

/** "1:37" */
export function videoDurationLabel(seconds: number = introVideo.durationSeconds): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
