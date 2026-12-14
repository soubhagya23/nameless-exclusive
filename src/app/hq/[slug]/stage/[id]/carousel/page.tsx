import { notFound } from "next/navigation";
import { getClientBySlug, getRound, getPhotos } from "@/lib/db";
import { draftCarousel } from "@/lib/carousel";
import Designer, { type PhotoPick } from "./designer";

export const dynamic = "force-dynamic";

/** The carousel designer for one shoot: his photos, our lines, PNGs out. */
export default async function CarouselPage({ params }: { params: Promise<{ slug: string; id: string }> }) {
  const { slug, id } = await params;
  const client = await getClientBySlug(slug);
  const shoot = await getRound(id);
  if (!client || !shoot || shoot.client_id !== client.id || shoot.kind !== "shoot") notFound();
  const photos = (await getPhotos(client.id, shoot.id)).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  const draft = draftCarousel(shoot, photos);
  const initial = shoot.config.carousel?.slides?.length ? shoot.config.carousel : draft;
  const cardIndex = new Map(shoot.config.cards.map((c, i) => [c.id, { i, claim: c.claim }]));
  const picks: PhotoPick[] = photos.map((p) => {
    const c = cardIndex.get(p.prompt);
    return { id: p.id, question: c ? `Q${c.i + 1} · ${c.claim}` : p.prompt, when: p.created_at };
  });
  return <Designer roundId={shoot.id} slug={client.slug} firstName={client.first_name} shootTitle={shoot.title} shootNumber={shoot.number} initial={initial} draft={draft} photos={picks} />;
}
