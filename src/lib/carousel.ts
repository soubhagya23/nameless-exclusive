import type { Carousel, CarouselSlide, Photo, Round } from "./types";

export const SLIDE_W = 1080;
export const SLIDE_H = 1350;

/** Tidies a carousel coming from the designer before it is saved. */
export function cleanCarousel(raw: Carousel): Carousel {
  const slides: CarouselSlide[] = (Array.isArray(raw?.slides) ? raw.slides : []).slice(0, 20).map((s) => ({
    style: s.style === "photo" || s.style === "light" ? s.style : "dark",
    photoId: s.photoId ? String(s.photoId) : null,
    focus: Math.max(0, Math.min(100, Math.round(Number(s.focus ?? 50)))),
    focusX: Math.max(0, Math.min(100, Math.round(Number(s.focusX ?? 50)))),
    lines: (Array.isArray(s.lines) ? s.lines : []).map((l) => String(l).replace(/\s+/g, " ").trim()).filter(Boolean).slice(0, 8),
    size: s.size === "s" || s.size === "l" ? s.size : "m",
    pos: s.pos === "top" || s.pos === "middle" ? s.pos : s.pos === "bottom" ? "bottom" : undefined,
  }));
  if (!slides.length) throw new Error("A carousel needs at least one slide");
  return { slides, handle: String(raw.handle || "").trim().slice(0, 60), updated_at: new Date().toISOString() };
}

const photo = (photoId: string | null | undefined, lines: string[], extra: Partial<CarouselSlide> = {}): CarouselSlide => ({ style: photoId ? "photo" : "dark", photoId: photoId || null, focus: 50, lines, size: "m", ...extra });
const dark = (lines: string[], extra: Partial<CarouselSlide> = {}): CarouselSlide => ({ style: "dark", photoId: null, lines, size: "m", pos: "middle", ...extra });

/**
 * The first draft of a carousel for a shoot, built from his photos.
 * The intro-carousel set (start, first-sale, grind ... reader) gets the ten slides we wrote for it;
 * anything else starts as ten empty slides, one photo each where he sent one.
 */
export function draftCarousel(round: Round, photos: Photo[]): Carousel {
  const byCard = (id: string) => photos.filter((p) => p.round_id === round.id && p.prompt === id).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const first = (id: string) => byCard(id)[0]?.id || null;
  const ids = new Set(round.config.cards.map((c) => c.id));
  const isIntro = ["start", "first-sale", "grind", "clicked", "today", "reader"].every((x) => ids.has(x));

  if (isIntro) {
    const p = (id: string, n = 0) => byCard(id)[n]?.id || null;
    const slides: CarouselSlide[] = [
      photo(p("clicked"), ["No 1 agent for 3064.", "When I first drove into Craigieburn, I did not know a *single* person here."], { focus: 15 }),
      photo(p("start"), ["My first iPhone.", "Bought from my own income. A big dream for me back then."], { focus: 40 }),
      dark(["Door knocking.", "10 to 4.", "Four sellers in a *single* day."], { size: "l" }),
      photo(p("first-sale", 2) || p("first-sale"), ["My first sale as a solo agent.", "Met them on a door knock. Sold it during covid, online auction."], { focusX: 70 }),
      photo(p("scary"), ["Late inspections.", "Saturdays. Sundays.", "No day off in a week."], { focus: 60 }),
      dark(["I was comfortable in Glenroy.", "I moved to Craigieburn and Mickleham *knowing no one.*"]),
      photo(p("reader") || p("clicked"), ["Then the boards started going up."], { size: "l", focus: 30 }),
      photo(p("first-sale", 1) || p("today"), ["Most properties sold in one postcode. The last *two years.*", "It came from the knocking."], { focus: 50 }),
      dark(["Nothing is promised.", "Good things take time.", "Cheapest is not usually the best.", "Invest in people and the returns will be there.", "*West is the best.*"], { size: "s" }),
      dark(["Buy now or *regret later.*", "Message me. I will tell you where to look."]),
    ];
    return { slides, handle: "" };
  }

  const sent = photos.filter((p) => p.round_id === round.id);
  const slides: CarouselSlide[] = Array.from({ length: 10 }, (_, i) => photo(sent[i]?.id || null, i === 0 ? ["The first line goes here."] : []));
  return { slides, handle: "" };
}
