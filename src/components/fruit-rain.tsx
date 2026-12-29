"use client";
import { useEffect } from "react";
import { fruitRain } from "@/fx/events";

/** Rains fruit once, when the page opens. */
export function FruitRain() {
  useEffect(() => { const wait = setTimeout(() => fruitRain(26), 350); return () => clearTimeout(wait); }, []);
  return null;
}
