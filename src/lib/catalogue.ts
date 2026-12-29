import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getDb } from "@/db";
import { queryCatalogue } from "./catalogue-query";

export const CATALOGUE_TAG = "catalogue";

/** The whole shop in one cached read, so visitors do not wake the database. The dashboard will refresh it on save. */
export async function getCatalogue() {
  "use cache";
  cacheLife("hours");
  cacheTag(CATALOGUE_TAG);
  return queryCatalogue(await getDb());
}

export async function getItem(slug: string) {
  return (await getCatalogue()).find((item) => item.slug === slug);
}
