"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { toPng, getFontEmbedCSS } from "html-to-image";
import type { Carousel, CarouselSlide } from "@/lib/types";
import { SLIDE_W, SLIDE_H } from "@/lib/carousel";
import { actionSaveCarousel } from "../../../../actions";
import Slide, { SLIDE_CSS } from "./slide";

export type PhotoPick = { id: string; question: string; when: string };

const STRIP = 0.17;
const BIG = 0.48;

function download(name: string, blob: Blob) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
}

export default function Designer({ roundId, slug, firstName, shootTitle, shootNumber, initial, draft, photos }: { roundId: string; slug: string; firstName: string; shootTitle: string; shootNumber: number; initial: Carousel; draft: Carousel; photos: PhotoPick[] }) {
  const [spec, setSpec] = useState<Carousel>(initial);
  const [sel, setSel] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState<string>(initial.updated_at ? `Saved ${new Date(initial.updated_at).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : "Not saved yet. This is the first draft.");
  const nodes = useRef<(HTMLDivElement | null)[]>([]);
  const photoSrc = (id: string) => `/api/hq/photo/${id}`;
  const slide = spec.slides[sel];
  const total = spec.slides.length;

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const update = (i: number, patch: Partial<CarouselSlide>) => {
    setSpec((s) => ({ ...s, slides: s.slides.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
    setDirty(true);
  };
  const setSlides = (fn: (s: CarouselSlide[]) => CarouselSlide[]) => { setSpec((s) => ({ ...s, slides: fn(s.slides) })); setDirty(true); };

  async function save() {
    setBusy("save");
    try {
      const r = await actionSaveCarousel(roundId, slug, spec);
      setDirty(false);
      setNote(`Saved just now`);
      setSpec((s) => ({ ...s, updated_at: r.updated_at }));
    } catch (e) { setNote(e instanceof Error ? e.message : "Could not save"); }
    setBusy(null);
  }

  async function render(i: number, fontCSS?: string) {
    const node = nodes.current[i];
    if (!node) throw new Error(`slide ${i + 1} not on screen`);
    const imgs = Array.from(node.querySelectorAll("img"));
    await Promise.all(imgs.map((im) => (im.complete ? Promise.resolve() : new Promise<void>((res) => { im.onload = () => res(); im.onerror = () => res(); }))));
    const dataUrl = await toPng(node, { width: SLIDE_W, height: SLIDE_H, pixelRatio: 1, cacheBust: false, fontEmbedCSS: fontCSS, skipAutoScale: true });
    return await (await fetch(dataUrl)).blob();
  }

  const fileBase = `${slug}-shoot${shootNumber}`;

  async function downloadOne(i: number) {
    setBusy("one");
    try { download(`${fileBase}-${String(i + 1).padStart(2, "0")}.png`, await render(i)); setNote(`Slide ${i + 1} downloaded`); } catch (e) { setNote(e instanceof Error ? e.message : "Export failed"); }
    setBusy(null);
  }

  async function downloadAll() {
    setBusy("all");
    try {
      const JSZip = (await import("jszip")).default;
      const zip = new JSZip();
      const fontCSS = nodes.current[0] ? await getFontEmbedCSS(nodes.current[0]) : undefined;
      for (let i = 0; i < total; i++) {
        setNote(`Rendering ${i + 1} of ${total}`);
        zip.file(`${String(i + 1).padStart(2, "0")}.png`, await render(i, fontCSS));
      }
      download(`${fileBase}-carousel.zip`, await zip.generateAsync({ type: "blob" }));
      setNote(`All ${total} slides downloaded as a zip`);
    } catch (e) { setNote(e instanceof Error ? e.message : "Export failed"); }
    setBusy(null);
  }

  const seg = (opts: { v: string; l: string }[], cur: string, on: (v: string) => void) => (
    <div style={{ display: "flex", border: "1px solid var(--line)" }}>
      {opts.map((o) => <button key={o.v} type="button" onClick={() => on(o.v)} className="label" style={{ flex: 1, padding: "9px 6px", border: 0, borderRight: "1px solid var(--line)", background: cur === o.v ? "var(--ink)" : "#fff", color: cur === o.v ? "#fff" : "var(--ink)", cursor: "pointer" }}>{o.l}</button>)}
    </div>
  );

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: SLIDE_CSS }} />
      <span className="label" style={{ color: "var(--dim)" }}><Link href="/hq">Clients</Link> / <Link href={`/hq/${slug}`}>{firstName}</Link> / <Link href={`/hq/${slug}/stage/${roundId}`}>Shoot {shootNumber}</Link> / Carousel</span>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 12, marginBottom: 16, marginTop: 6, flexWrap: "wrap" }}>
        <h2 style={{ margin: 0 }}>{shootTitle}<span style={{ color: "var(--dim)", fontWeight: 400 }}> · {total} slides</span></h2>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
          <span className="label" style={{ color: dirty ? "#8a5600" : "var(--dim)" }}>{dirty ? "Unsaved changes" : note}</span>
          <button className="btn small ghost" type="button" disabled={!!busy} onClick={() => downloadOne(sel)}>{busy === "one" ? "Rendering" : `Download slide ${sel + 1}`}</button>
          <button className="btn small ghost" type="button" disabled={!!busy} onClick={downloadAll}>{busy === "all" ? note : "Download all"}</button>
          <button className="btn small" type="button" disabled={!!busy || !dirty} onClick={save}>{busy === "save" ? "Saving" : "Save"}</button>
        </div>
      </div>

      {/* the strip: every slide, small */}
      <div style={{ display: "flex", gap: 10, overflowX: "auto", paddingBottom: 10, marginBottom: 16 }}>
        {spec.slides.map((s, i) => (
          <div key={i} onClick={() => setSel(i)} style={{ flex: "0 0 auto", cursor: "pointer", outline: i === sel ? "2px solid var(--ink)" : "1px solid var(--line)", outlineOffset: 2 }}>
            <div style={{ width: SLIDE_W * STRIP, height: SLIDE_H * STRIP, overflow: "hidden" }}>
              <div style={{ transform: `scale(${STRIP})`, transformOrigin: "top left" }}>
                <div ref={(el) => { nodes.current[i] = el; }}><Slide slide={s} index={i} total={total} handle={spec.handle} photoSrc={photoSrc} /></div>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: `minmax(280px, ${SLIDE_W * BIG}px) minmax(300px, 1fr)`, gap: 24, alignItems: "start" }}>
        {/* the selected slide, big */}
        <div style={{ width: SLIDE_W * BIG, height: SLIDE_H * BIG, overflow: "hidden", border: "1px solid var(--line)", maxWidth: "100%" }}>
          <div style={{ transform: `scale(${BIG})`, transformOrigin: "top left" }}>
            <Slide slide={slide} index={sel} total={total} handle={spec.handle} photoSrc={photoSrc} />
          </div>
        </div>

        {/* the editor */}
        <div className="panel" style={{ display: "grid", gap: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <h3 style={{ margin: 0 }}>Slide {sel + 1}</h3>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button className="btn small ghost" type="button" disabled={sel === 0} onClick={() => { setSlides((s) => { const c = [...s]; [c[sel - 1], c[sel]] = [c[sel], c[sel - 1]]; return c; }); setSel(sel - 1); }}>Move left</button>
              <button className="btn small ghost" type="button" disabled={sel === total - 1} onClick={() => { setSlides((s) => { const c = [...s]; [c[sel + 1], c[sel]] = [c[sel], c[sel + 1]]; return c; }); setSel(sel + 1); }}>Move right</button>
              <button className="btn small ghost" type="button" disabled={total >= 20} onClick={() => { setSlides((s) => [...s.slice(0, sel + 1), { style: "dark", photoId: null, lines: [], size: "m", pos: "middle" }, ...s.slice(sel + 1)]); setSel(sel + 1); }}>Add after</button>
              <button className="btn small ghost" type="button" disabled={total <= 1} onClick={() => { setSlides((s) => s.filter((_, k) => k !== sel)); setSel(Math.max(0, sel - 1)); }}>Remove</button>
            </div>
          </div>

          <label style={{ display: "grid", gap: 6 }}>
            <span className="label" style={{ color: "var(--dim)" }}>Lines · one per box · *word* for italic</span>
            <textarea rows={5} value={slide.lines.join("\n")} onChange={(e) => update(sel, { lines: e.target.value.split("\n") })} style={{ fontSize: 15, lineHeight: 1.4 }} />
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ display: "grid", gap: 6 }}><span className="label" style={{ color: "var(--dim)" }}>Look</span>{seg([{ v: "photo", l: "Photo" }, { v: "dark", l: "Black" }, { v: "light", l: "White" }], slide.style, (v) => update(sel, { style: v as CarouselSlide["style"] }))}</div>
            <div style={{ display: "grid", gap: 6 }}><span className="label" style={{ color: "var(--dim)" }}>Text size</span>{seg([{ v: "s", l: "S" }, { v: "m", l: "M" }, { v: "l", l: "L" }], slide.size || "m", (v) => update(sel, { size: v as CarouselSlide["size"] }))}</div>
            <div style={{ display: "grid", gap: 6 }}><span className="label" style={{ color: "var(--dim)" }}>Text sits</span>{seg([{ v: "top", l: "Top" }, { v: "middle", l: "Middle" }, { v: "bottom", l: "Bottom" }], slide.pos || (slide.style === "photo" && slide.photoId ? "bottom" : "middle"), (v) => update(sel, { pos: v as CarouselSlide["pos"] }))}</div>
            {slide.style === "photo" && slide.photoId ? (
              <div style={{ display: "grid", gap: 6 }}>
                <span className="label" style={{ color: "var(--dim)" }}>Crop · {slide.focus ?? 50}% down · {slide.focusX ?? 50}% across</span>
                <input type="range" min={0} max={100} value={slide.focus ?? 50} onChange={(e) => update(sel, { focus: Number(e.target.value) })} />
                <input type="range" min={0} max={100} value={slide.focusX ?? 50} onChange={(e) => update(sel, { focusX: Number(e.target.value) })} />
              </div>
            ) : null}
          </div>

          <div style={{ display: "grid", gap: 6 }}>
            <span className="label" style={{ color: "var(--dim)" }}>His photo · {photos.length} in from this shoot</span>
            {!photos.length ? <p style={{ margin: 0, color: "var(--dim)" }}>He has not sent any photos for this shoot yet.</p> : (
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button type="button" title="No photo" onClick={() => update(sel, { photoId: null, style: slide.style === "photo" ? "dark" : slide.style })} className="label" style={{ width: 72, height: 90, border: !slide.photoId ? "2px solid var(--ink)" : "1px solid var(--line)", background: "#111", color: "#fff", cursor: "pointer" }}>None</button>
                {photos.map((p) => (
                  <button key={p.id} type="button" title={p.question} onClick={() => update(sel, { photoId: p.id, style: "photo" })} style={{ width: 72, height: 90, padding: 0, border: slide.photoId === p.id ? "2px solid var(--ink)" : "1px solid var(--line)", background: "var(--grey)", cursor: "pointer", overflow: "hidden" }}>
                    <img src={photoSrc(p.id)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                  </button>
                ))}
              </div>
            )}
            {slide.photoId ? <span style={{ fontSize: 13, color: "var(--dim)" }}>{photos.find((p) => p.id === slide.photoId)?.question || "A photo from another question"}</span> : null}
          </div>

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, display: "grid", gap: 10 }}>
            <label style={{ display: "grid", gap: 6 }}>
              <span className="label" style={{ color: "var(--dim)" }}>Handle · top right of every slide after the first · optional</span>
              <input value={spec.handle || ""} placeholder="@" onChange={(e) => { setSpec((s) => ({ ...s, handle: e.target.value })); setDirty(true); }} />
            </label>
            <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
              <button className="btn link" type="button" style={{ fontSize: 11 }} onClick={() => { if (confirm("Throw away these slides and start again from the draft?")) { setSpec({ ...draft, handle: spec.handle }); setSel(0); setDirty(true); } }}>Start again from the draft</button>
              <span style={{ fontSize: 13, color: "var(--dim)" }}>1080 × 1350. Download gives you PNGs ready for Instagram.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
