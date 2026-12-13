import { generateWorld } from "./engine/generate";
import { validateWorld } from "./engine/model";
self.onmessage = ({ data }) => {
  const w = generateWorld(
    data.settings,
    (stage) => postMessage({ stage }),
    data.base,
    data.keepLand,
    data.heightmap,
    data.layers,
  );
  postMessage({ stage: "Validation" });
  postMessage({ w, issues: validateWorld(w).length });
};
