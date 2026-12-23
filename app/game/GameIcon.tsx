"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

import { coloredSource, usesAccent } from "./accent";
const applied = new WeakMap<HTMLImageElement, string>();
export function applyUnitColor(
  img: HTMLImageElement,
  url: string,
  color: string,
) {
  const key = url + color;
  if (applied.get(img) === key) return;
  applied.set(img, key);
  img.removeAttribute("srcset");
  if (!img.hasAttribute("src")) img.src = url;
  coloredSource(url, color).then((src) => {
    if (applied.get(img) === key && src !== url) img.srcset = src + " 1x";
  });
}

export function GameIcon({
  accent,
  ...props
}: ComponentPropsWithoutRef<"img"> & { accent?: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const img = ref.current;
    if (!img) return;
    if (typeof props.src !== "string" || !usesAccent(props.src)) {
      if (applied.delete(img)) img.removeAttribute("srcset");
      return;
    }
    const color =
      accent ?? getComputedStyle(img).getPropertyValue("--unit-rim").trim();
    return applyUnitColor(img, props.src, color);
  });
  return <img {...props} ref={ref} />;
}
