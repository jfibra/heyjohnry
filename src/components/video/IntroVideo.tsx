"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import Image from "next/image";
import { Play } from "lucide-react";
import { introVideo, videoDurationLabel } from "@/data/introVideo";
import { track } from "@/lib/analytics/browser";

/**
 * The intro video behind a click-to-play poster. Until the visitor presses
 * play the page loads only the poster (lazily, through next/image), so the
 * 8.6 MB video costs nothing on page load. The click renders the <video>
 * and starts it with sound inside the same click, which every browser
 * (iOS Safari included) allows.
 *
 * Records video_play (first play) and video_complete (watched to the end),
 * labelled with `placement`; both are no-ops when the visitor opted out.
 */
export function IntroVideo({
  placement,
  sizes = "(max-width: 1023px) 100vw, 896px",
}: {
  /** Where the video sits, e.g. "home"; sent as the event label. */
  placement: string;
  sizes?: string;
}) {
  const [started, setStarted] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const counted = useRef({ play: false, complete: false });
  const duration = videoDurationLabel();

  const start = () => {
    flushSync(() => setStarted(true));
    const video = videoRef.current;
    if (!video) return;
    video.focus();
    // If the browser still refuses, the controls are there to press play.
    video.play().catch(() => {});
  };

  const once = (key: "play" | "complete", event: string) => {
    if (counted.current[key]) return;
    counted.current[key] = true;
    track(event, { category: "engagement", label: placement });
  };

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[20px] border border-white/10 bg-[#141414] shadow-2xl">
      {started ? (
        <video
          ref={videoRef}
          src={introVideo.src}
          width={introVideo.width}
          height={introVideo.height}
          controls
          playsInline
          preload="auto"
          aria-label={`Video: ${introVideo.title}`}
          className="absolute inset-0 h-full w-full bg-black"
          onPlay={() => once("play", "video_play")}
          onEnded={() => once("complete", "video_complete")}
        />
      ) : (
        <button
          type="button"
          onClick={start}
          aria-label={`Play video: ${introVideo.title} (${duration}, captioned)`}
          className="group absolute inset-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#e40a2d]"
        >
          <Image
            src={introVideo.poster}
            alt="Johnry Fibra, full-stack web developer in Cebu, Philippines, speaking to the camera"
            fill
            sizes={sizes}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.02]"
          />
          <span aria-hidden="true" className="absolute inset-0 bg-black/15 transition-colors group-hover:bg-black/5" />
          <span
            aria-hidden="true"
            className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#e40a2d] text-white shadow-[0_0_0_8px_rgba(228,10,45,0.25)] transition-transform duration-300 group-hover:scale-110 sm:h-20 sm:w-20"
          >
            <Play className="ml-1 h-7 w-7 fill-current sm:h-8 sm:w-8" />
          </span>
          <span
            aria-hidden="true"
            className="absolute bottom-3 right-3 rounded-full bg-black/70 px-3 py-1 font-display text-[11px] uppercase tracking-wider text-white sm:bottom-4 sm:right-4"
          >
            {duration} · Captioned
          </span>
        </button>
      )}
    </div>
  );
}
