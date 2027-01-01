import rules from "../../public/rules/animation.json";
import { coloredSource } from "./accent";
import {
  Adaptive,
  choose,
  policy,
  type Candidate,
  type Preset,
} from "./motion";

type Asset = {
  img: HTMLImageElement;
  failed: boolean;
  raster?: HTMLCanvasElement;
};
export class AnimationManager {
  private assets = new Map<string, Asset>();
  private nodes = new Map<string, HTMLElement>();
  private pending: Candidate[] = [];
  private auto = new Adaptive(2, 2);
  private frame = 0;
  private start = 0;
  private frames = 0;
  private ms = 0;
  private timer = 0;
  private wake = 0;
  private expiry = 0;
  private sources = new WeakMap<HTMLElement, string>();
  private busy = false;
  private hidden = false;
  private reduced = false;
  private quality = policy("Auto", 2, 0, true);
  private preset: Preset = "Auto";
  private loaded = 0;
  private failed = 0;
  private hits = 0;
  private hexes = 0;
  private culled = 0;
  refresh = () => {};
  private panel?: HTMLElement;
  attach(host: HTMLElement) {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const small =
      matchMedia("(pointer:coarse)").matches ||
      navigator.hardwareConcurrency <= 4;
    this.auto = new Adaptive(small ? 1 : 2, small ? 1 : 2);
    const sync = () => {
      this.hidden = document.hidden;
      this.reduced = media.matches;
      if (this.hidden || this.reduced) {
        this.clear();
        this.stop();
      }
      this.refresh();
    };
    const watcher =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            this.outside = !entry.isIntersecting;
            if (this.outside) {
              this.clear();
              this.stop();
            }
            this.refresh();
          });
    watcher?.observe(host);
    sync();
    document.addEventListener("visibilitychange", sync);
    media.addEventListener("change", sync);
    return () => {
      watcher?.disconnect();
      media.removeEventListener("change", sync);
      document.removeEventListener("visibilitychange", sync);
      window.clearTimeout(this.timer);
      this.clear();
      this.stop();
      this.refresh = () => {};
      for (const a of this.assets.values()) a.img.onload = a.img.onerror = null;
      this.assets.clear();
    };
  }
  private outside = false;
  get asleep() {
    return this.hidden || this.outside;
  }
  navigate() {
    this.busy = true;
    this.stop();
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.busy = false;
      this.refresh();
    }, rules.settleMs);
  }
  private stop() {
    cancelAnimationFrame(this.frame);
    this.frame = this.start = this.frames = 0;
  }
  private monitor = (now: number) => {
    if (!this.start) this.start = now;
    else this.frames++;
    const span = now - this.start;
    if (span >= rules.sampleMs) {
      this.ms = span / this.frames;
      this.frames = 0;
      this.start = now;
      if (this.preset === "Auto" && this.auto.sample(this.ms)) this.refresh();
      this.report();
    }
    this.frame = requestAnimationFrame(this.monitor);
  };
  private clear() {
    window.clearTimeout(this.wake);
    this.expiry = 0;
    for (const el of this.nodes.values()) el.remove();
    this.nodes.clear();
  }
  begin(p: Preset, hex: number, panel: HTMLElement | null) {
    this.panel = panel ?? undefined;
    this.preset = p;
    this.quality = policy(
      p,
      this.auto.level,
      hex,
      this.busy || this.asleep || this.reduced,
    );
    this.pending = [];
    this.hexes = 0;
  }
  get detail() {
    return this.quality.detail;
  }
  count() {
    this.hexes++;
  }
  offer(a: Candidate) {
    this.pending.push(a);
    const old = this.nodes.get(a.key);
    return (
      !!a.image &&
      !!old &&
      this.sources.get(old) === a.image &&
      old.dataset.ready === "yes"
    );
  }
  finish(host: HTMLElement, width: number, height: number) {
    const chosen = choose(this.pending, this.quality, width, height),
      keep = new Set(chosen.map((a) => a.key));
    const expiry = chosen.reduce(
      (v, a) => Math.min(v, a.until ?? Infinity),
      Infinity,
    );
    if (this.expiry !== expiry) {
      window.clearTimeout(this.wake);
      this.expiry = expiry;
      if (Number.isFinite(expiry))
        this.wake = window.setTimeout(
          () => {
            this.expiry = 0;
            this.refresh();
          },
          Math.max(0, expiry - performance.now() + 1),
        );
    }
    this.culled = this.pending.length - chosen.length;
    host.dataset.detail = String(this.detail);
    for (const [key, el] of this.nodes)
      if (!keep.has(key)) {
        if (el.dataset.ready === "yes") this.refresh();
        el.remove();
        this.nodes.delete(key);
      }
    for (const a of chosen) {
      let node = this.nodes.get(a.key);
      const src = a.image || "";
      if (!node || this.sources.get(node) !== src) {
        if (node?.dataset.ready === "yes") this.refresh();
        node?.remove();
        node = document.createElement("div");
        this.sources.set(node, src);
        node.dataset.motion = a.key;
        this.nodes.set(a.key, node);
        if (src) {
          const img = new Image();
          img.alt = "";
          const entry = node;
          img.onload = () => {
            if (this.nodes.get(a.key) !== entry) return;
            entry.dataset.ready = "yes";
            this.refresh();
          };
          img.onerror = () => {
            if (this.nodes.get(a.key) === entry) {
              img.remove();
              entry.dataset.ready = "failed";
              this.failed++;
              this.refresh();
            }
          };
          img.src = src;
          node.append(img);
        }
        host.append(node);
      }
      const cls = "map-motion motion-" + a.kind;
      if (node.className !== cls) node.className = cls;
      const style = node.style;
      style.left = a.x - a.size / 2 + "px";
      style.top = a.y - a.size / 2 + "px";
      style.width = style.height = a.size + "px";
      if (a.color) style.setProperty("--flag", a.color);
      if (a.dx != null) {
        style.setProperty("--dx", a.dx + "px");
        style.setProperty("--dy", a.dy + "px");
      }
      if (a.sheet && this.detail === 2) {
        const s = a.sheet;
        style.backgroundImage = "url(" + JSON.stringify(s.url) + ")";
        style.backgroundSize = s.frames * 100 + "% 100%";
        style.animation =
          "spriteRun " + s.ms + "ms steps(" + s.frames + ") infinite";
        style.setProperty("--strip", -s.frames * a.size + "px");
      } else if (style.backgroundImage) {
        style.backgroundImage = "";
        style.animation = "";
      }
    }
    if (
      !this.detail ||
      (!chosen.length &&
        !(
          this.preset === "Auto" &&
          this.pending.length &&
          this.auto.level < this.auto.ceiling
        )) ||
      (!this.panel && this.preset !== "Auto")
    )
      this.stop();
    else if (!this.frame) this.frame = requestAnimationFrame(this.monitor);
    this.report();
  }
  private report() {
    if (this.panel)
      this.panel.textContent = [
        this.preset +
          " / " +
          this.quality.quality +
          " / " +
          ["static", "simplified", "full"][this.detail],
        this.hexes + " visible hexes",
        this.nodes.size +
          " active / " +
          this.quality.budget +
          " budget / " +
          this.culled +
          " culled",
        this.frame && this.ms
          ? Math.round(1000 / this.ms) + " FPS / " + this.ms.toFixed(1) + " ms"
          : "Frame sampling idle",
        this.assets.size +
          " cached / " +
          this.loaded +
          " loaded / " +
          this.failed +
          " failed / " +
          this.hits +
          " hits",
      ].join("\n");
  }
  asset(url: string, accent = "") {
    const key = url + accent;
    let a = this.assets.get(key);
    if (!a) {
      const img = new Image(),
        entry: Asset = { img, failed: false };
      a = entry;
      this.assets.set(key, entry);
      img.onload = () => {
        if (this.assets.get(key) !== entry) return;
        this.loaded++;
        if (url.startsWith("/game/Improvement/")) {
          const raster = document.createElement("canvas");
          raster.width = raster.height = 100;
          raster.getContext("2d")!.drawImage(img, 0, 0, 100, 100);
          entry.raster = raster;
          img.onload = img.onerror = null;
          img.removeAttribute("src");
        }
        this.refresh();
      };
      img.onerror = () => {
        entry.failed = true;
        this.failed++;
        this.refresh();
      };
      if (accent)
        coloredSource(url, accent).then((s) => {
          if (this.assets.get(key) === entry) img.src = s;
        });
      else img.src = url;
      if (this.assets.size > rules.cache)
        for (const [id, old] of this.assets)
          if (id !== key && (old.img.complete || old.failed || old.raster)) {
            this.assets.delete(id);
            break;
          }
    } else this.hits++;
    return a.raster ?? (a.img.naturalWidth ? a.img : undefined);
  }
}
