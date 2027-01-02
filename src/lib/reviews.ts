import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { readShown } from "@/db/reviews";

export const REVIEWS_TAG = "reviews";
export async function getReviews() {
  "use cache";
  cacheLife("hours");
  cacheTag(REVIEWS_TAG);
  return readShown(await getDb());
}
