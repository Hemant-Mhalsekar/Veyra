"use client";
import { useState } from "react";

const MOST = 600_000;
const toBlob = (c: HTMLCanvasElement, type: string) => new Promise<Blob | null>((done) => c.toBlob(done, type, 0.86));

/** Shrinks the photo in the browser, so a 10 MB picture from a phone is a small file before it is sent. */
async function shrink(file: File): Promise<string> {
  const picture = await createImageBitmap(file);
  for (const most of [960, 800, 640, 480, 360]) {
    const scale = Math.min(1, most / Math.max(picture.width, picture.height)), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(picture.width * scale)); canvas.height = Math.max(1, Math.round(picture.height * scale));
    canvas.getContext("2d")!.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await toBlob(canvas, "image/webp"); // Safari answers with a PNG, which is fine too
    if (blob && blob.size <= MOST) return await new Promise((done, fail) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = () => fail(r.error); r.readAsDataURL(blob); });
  }
  throw new Error("too big");
}

export function PhotoInput({ required }: { required?: boolean }) {
  const [photo, setPhoto] = useState(""), [text, setText] = useState("");
  return (
    <div className="grid gap-1.5 text-sm font-semibold">
      <label className="grid gap-1.5">Photo
        <input type="file" accept="image/png,image/jpeg,image/webp" required={required} className="field-light py-2! file:mr-3 file:rounded-full file:border-0 file:bg-forest file:px-4 file:py-1.5 file:font-semibold file:text-cream" onChange={async (e) => {
          const file = e.target.files?.[0];
          setPhoto(""); setText("");
          if (!file) return;
          try { setPhoto(await shrink(file)); } catch { setText("This picture can't be used. Try a JPG or PNG."); e.target.value = ""; }
        }} /></label>
      <input type="hidden" name="photo" value={photo} />
      <span className="font-normal text-moss">{text || "A pouch on a see-through background (PNG) looks best next to the others."}</span>
      {/* eslint-disable-next-line @next/next/no-img-element -- a preview that only exists in this browser */}
      {photo && <img src={photo} alt="Preview" className="h-36 w-auto justify-self-start rounded-xl bg-sand object-contain p-2" />}
    </div>
  );
}
