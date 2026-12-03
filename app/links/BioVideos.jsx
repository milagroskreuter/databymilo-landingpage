"use client";
import { useEffect, useRef, useState } from "react";

// Carrusel de los últimos videos del canal. En el celu se desliza con el dedo;
// en la compu aparecen flechas.
export default function BioVideos({ videos, preview = false }) {
  const track = useRef(null);
  const [edges, setEdges] = useState({ start: true, end: videos.length <= 1 });

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const update = () =>
      setEdges({
        start: el.scrollLeft <= 4,
        end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4,
      });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [videos.length]);

  const move = (dir) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector(".lk-video");
    const step = card ? card.getBoundingClientRect().width + 12 : el.clientWidth * 0.8;
    el.scrollBy({ left: dir * step, behavior: "smooth" });
  };

  return (
    <div className="lk-videos">
      <div className="lk-videos-track" ref={track}>
        {videos.map((v) => (
          <a
            key={v.id}
            className="lk-video"
            href={preview ? undefined : `https://www.youtube.com/watch?v=${v.id}`}
            data-bio-sec="youtube"
            data-bio-item={v.id}
            target={preview ? undefined : "_blank"}
            rel={preview ? undefined : "noopener noreferrer"}
          >
            <span className="lk-video-thumb">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={v.thumb} alt="" loading="lazy" width={320} height={180} />
              <span className="lk-video-play" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                  <path d="M8 5.5v13l11-6.5z" />
                </svg>
              </span>
            </span>
            <span className="lk-video-title">{v.title}</span>
          </a>
        ))}
      </div>
      {videos.length > 1 ? (
        <>
          <button
            type="button"
            className="lk-videos-nav is-prev"
            onClick={() => move(-1)}
            disabled={edges.start}
            aria-label="Videos anteriores"
          >
            ←
          </button>
          <button
            type="button"
            className="lk-videos-nav is-next"
            onClick={() => move(1)}
            disabled={edges.end}
            aria-label="Más videos"
          >
            →
          </button>
        </>
      ) : null}
    </div>
  );
}
