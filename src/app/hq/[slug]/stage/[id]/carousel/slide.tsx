"use client";

import type { CarouselSlide } from "@/lib/types";
import { SLIDE_W, SLIDE_H } from "@/lib/carousel";

/** *word* becomes the italic accent face. */
export function rich(line: string) {
  const parts = line.split(/(\*[^*]+\*)/g).filter(Boolean);
  return parts.map((p, i) => (p.startsWith("*") && p.endsWith("*") && p.length > 2 ? <em className="cs-it" key={i}>{p.slice(1, -1)}</em> : <span key={i}>{p}</span>));
}

const PHOTO_SIZE = { s: 44, m: 54, l: 66 };
const FLAT_SIZE = { s: 60, m: 76, l: 92 };

export const SLIDE_CSS = `
@font-face { font-family: "CSGrotesk"; src: url("/api/hq/font/BDOGrotesk-Regular.ttf") format("truetype"); font-weight: 400; font-display: block; }
@font-face { font-family: "CSGrotesk"; src: url("/api/hq/font/BDOGrotesk-Medium.ttf") format("truetype"); font-weight: 500; font-display: block; }
@font-face { font-family: "CSEditorial"; src: url("/api/hq/font/PPEditorialNew-Italic.otf") format("opentype"); font-weight: 400; font-style: italic; font-display: block; }
.cs { position: relative; width: ${SLIDE_W}px; height: ${SLIDE_H}px; overflow: hidden; background: #111; color: #fff; font-family: "CSGrotesk", Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; letter-spacing: -0.03em; }
.cs.light { background: #fff; color: #111; }
.cs img.cs-photo { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block; }
.cs .cs-shade { position: absolute; inset: 0; pointer-events: none; }
.cs .cs-shade.bottom { background: linear-gradient(to top, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 48%); }
.cs .cs-shade.top { background: linear-gradient(to bottom, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0) 48%); }
.cs .cs-meta { position: absolute; top: 56px; left: 72px; right: 72px; display: flex; justify-content: space-between; font-size: 24px; font-weight: 500; letter-spacing: 0.08em; opacity: 0.85; }
.cs .cs-text { position: absolute; left: 72px; right: 72px; }
.cs .cs-text.bottom { bottom: 96px; }
.cs .cs-text.top { top: 150px; }
.cs .cs-text.middle { top: 50%; transform: translateY(-50%); }
.cs p.cs-line { margin: 0; font-weight: 500; text-wrap: balance; }
.cs.photo p.cs-line { line-height: 1.62; margin-bottom: 0.3em; }
.cs.photo p.cs-line:last-child { margin-bottom: 0; }
.cs.photo .cs-hl { background: #111; color: #fff; padding: 0.1em 0.32em 0.14em; -webkit-box-decoration-break: clone; box-decoration-break: clone; }
.cs.dark p.cs-line, .cs.light p.cs-line { line-height: 1.1; margin-bottom: 0.34em; }
.cs.dark p.cs-line:last-child, .cs.light p.cs-line:last-child { margin-bottom: 0; }
.cs .cs-it { font-family: "CSEditorial", Georgia, serif; font-style: italic; font-weight: 400; letter-spacing: -0.01em; font-size: 1.08em; }
`;

export default function Slide({ slide, index, total, handle, photoSrc }: { slide: CarouselSlide; index: number; total: number; handle?: string; photoSrc: (id: string) => string }) {
  const isPhoto = slide.style === "photo" && !!slide.photoId;
  const style = isPhoto ? "photo" : slide.style === "light" ? "light" : "dark";
  const pos = slide.pos || (isPhoto ? "bottom" : "middle");
  const size = (isPhoto ? PHOTO_SIZE : FLAT_SIZE)[slide.size || "m"];
  const n = (x: number) => String(x).padStart(2, "0");
  return (
    <div className={`cs ${style}`} data-slide={index}>
      {isPhoto ? <img className="cs-photo" src={photoSrc(slide.photoId!)} alt="" style={{ objectPosition: `${slide.focusX ?? 50}% ${slide.focus ?? 50}%` }} /> : null}
      {isPhoto && pos !== "middle" ? <div className={`cs-shade ${pos}`} /> : null}
      <div className="cs-meta">
        <span>{n(index + 1)} / {n(total)}</span>
        <span>{index === 0 && total > 1 ? "swipe  →" : handle || ""}</span>
      </div>
      <div className={`cs-text ${pos}`} style={{ fontSize: size }}>
        {slide.lines.map((l, i) => (
          <p className="cs-line" key={i}>{isPhoto ? <span className="cs-hl">{rich(l)}</span> : rich(l)}</p>
        ))}
      </div>
    </div>
  );
}
