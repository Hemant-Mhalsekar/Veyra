"use client";
import { useEffect } from "react";

export default function Problem({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return <div className="py-20 text-center"><h1 className="text-3xl">This page didn&apos;t load.</h1><p className="mt-3 text-moss">The database may be waking up. Nothing was changed.</p><button type="button" onClick={reset} className="btn mt-6">Try again</button></div>;
}
