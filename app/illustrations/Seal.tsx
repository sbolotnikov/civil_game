import { memo, useEffect, useRef } from "react";
import { useArt } from "./library";
import { sprite } from "./sprites";
export const Seal = memo(function Seal({
  name,
  kind,
  scene = false,
}: {
  name: string;
  kind: string;
  scene?: boolean;
}) {
  const version = useArt((s) => s.version);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, 160, 160);
    const img = sprite(name, kind, scene);
    if (scene) c.drawImage(img, 0, 18, 216, 169, 0, 0, 160, 125);
    else c.drawImage(img, 0, 0, 160, 160);
  }, [name, kind, scene, version]);
  return (
    <canvas
      width="160"
      height={scene ? 125 : 160}
      ref={ref}
      aria-hidden
      className={scene ? "wonder-scene" : "catalog-seal"}
    />
  );
});
