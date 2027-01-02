import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { photos } from "@/db/schema";

/** Product photos uploaded in the dashboard. An id always means the same picture, so browsers may keep it for a year. */
export async function GET(_: Request, { params }: RouteContext<"/api/photo/[id]">) {
  const { id } = await params;
  if (!/^[a-z0-9-]{36}$/.test(id)) return new Response("Not found", { status: 404 });
  const [photo] = await (await getDb()).select().from(photos).where(eq(photos.id, id));
  if (!photo) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(photo.data), { headers: { "Content-Type": photo.type, "Cache-Control": "public, max-age=31536000, immutable" } });
}
