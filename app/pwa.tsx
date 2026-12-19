"use client";
import { useEffect, useState } from "react";
import { create } from "zustand";
import { Download, Share2 } from "lucide-react";
import { picture, initial } from "./art";
import type { World } from "./engine/model";
import text from "../public/locales/en/app.json";

type Prompt = Event & { prompt: () => Promise<void> };
const production = process.env.NODE_ENV === "production";
const useApp = create(() => ({
  status: production ? text.preparing : text.dev,
  prompt: null as Prompt | null,
  installed: false,
}));
export function useOffline() {
  useEffect(() => {
    if (!production) return;
    const installed = () => useApp.setState({ installed: true, prompt: null });
    if (matchMedia("(display-mode: standalone)").matches) installed();
    const offer = (e: Event) => {
      e.preventDefault();
      useApp.setState({ prompt: e as Prompt });
    };
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    const ready = () => useApp.setState({ status: text.ready });
    const fail = () => useApp.setState({ status: text.error });
    if ("serviceWorker" in navigator) {
      const sw = navigator.serviceWorker;
      sw.register("/offline.js", { updateViaCache: "none" })
        .then((reg) => {
          const watch = () => {
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "activated") ready();
              if (worker.state === "redundant" && !reg.active) fail();
            });
          };
          watch();
          reg.addEventListener("updatefound", watch);
          return sw.ready.then(ready);
        })
        .catch(fail);
    } else fail();
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);
}
export function AppPanel({ w }: { w: World }) {
  const { status, prompt, installed } = useApp();
  const [note, set] = useState("");
  const local =
    typeof location === "undefined" ||
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  async function share(map: boolean) {
    set("");
    try {
      const url = !map && !local ? location.origin + "/" : "";
      async function cover() {
        const response = await fetch("/share.png");
        if (!response.ok) throw Error(text.failed);
        return response.blob();
      }
      const blob = map
        ? await new Promise<Blob>((resolve, reject) =>
            picture(w, 1600, 0, initial).toBlob((b) =>
              b ? resolve(b) : reject(),
            ),
          )
        : await cover();
      const file = new File([blob], map ? "empires-map.png" : "empires.png", {
        type: "image/png",
      });
      const payload: ShareData = {
        title: map ? w.name : text.name,
        files: [file],
      };
      if (navigator.canShare?.({ files: [file] })) {
        try {
          const linked = { ...payload, text: text.description, url };
          await navigator.share(
            url && navigator.canShare(linked) ? linked : payload,
          );
          return;
        } catch (e) {
          if ((e as Error).name === "AbortError") return;
        }
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      if (url && navigator.clipboard) {
        try {
          await navigator.clipboard.writeText(url);
          set(text.copied);
          return;
        } catch {
          // The PNG is still available when clipboard permission is denied.
        }
      }
      set(text.download);
    } catch (e) {
      if ((e as Error).name !== "AbortError") set(text.failed);
    }
  }
  return (
    <article className="app-panel">
      <div className="flex gap-3 items-center">
        <img src="/icons/app-96.png" alt="" />
        <div>
          <b>{text.name}</b>
          <p role="status">{status}</p>
        </div>
      </div>
      <p>{text.description}</p>
      <div className="flex flex-wrap gap-2">
        {production && !installed && (
          <button
            onClick={async () => {
              if (!prompt) {
                set(text.help);
                return;
              }
              try {
                await prompt.prompt();
              } catch {
                set(text.help);
              } finally {
                useApp.setState({ prompt: null });
              }
            }}
          >
            <Download />
            {text.install}
          </button>
        )}
        <button onClick={() => share(false)}>
          <Share2 />
          {text.share}
        </button>
        <button onClick={() => share(true)}>
          <Share2 />
          {text.map}
        </button>
      </div>
      {local && <small>{text.local}</small>}
      {note && <p role="status">{note}</p>}
    </article>
  );
}
