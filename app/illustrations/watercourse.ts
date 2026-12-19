// Local coordinates follow the eastern edge. At each vertex the next
// segment turns by 60 degrees, so both curves share the halfway tangent.
export function watercourse(
  c: CanvasRenderingContext2D,
  rand: () => number,
  top: boolean,
  bottom: boolean,
  flow: number,
) {
  const x = Math.sqrt(3) / 2;
  const bend = (rand() - 0.5) * (flow ? 0.31 : 0.26);
  const drift = (rand() - 0.5) * 0.17;
  const mid = (rand() - 0.5) * 0.18;
  const start = top ? 0.105 : -0.105,
    end = bottom ? 0.105 : -0.105;
  c.lineCap = "round";
  c.lineJoin = "round";
  function curve(offset: number) {
    const p = new Path2D();
    const a = x + offset;
    p.moveTo(x, -0.5);
    p.bezierCurveTo(
      a + start,
      -0.32,
      a + bend - drift,
      mid - 0.16,
      a + bend,
      mid,
    );
    p.bezierCurveTo(a + bend + drift, mid + 0.16, a + end, 0.32, x, 0.5);
    return p;
  }
  const line = curve(0);
  function stroke(p: Path2D, color: string, width: number) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(p);
  }
  if (flow) {
    const width = 0.066 + Math.min(0.13, Math.sqrt(flow) * 0.032);
    stroke(line, "#365d4666", width + 0.105);
    stroke(line, "#42634a", width + 0.042);
    stroke(line, "#176f91", width);
    stroke(line, "#4db8d1", width * 0.61);
    stroke(curve(-width * 0.12), "#b3f6f6bd", width * 0.16);
    return;
  }
  // Cover the straight land/water seam on both sides of the new shoreline.
  for (const side of [-1, 1]) {
    const strip = curve(0);
    strip.lineTo(x + side * 0.19, 0.39);
    strip.lineTo(x + side * 0.19, -0.39);
    strip.closePath();
    const sand = side > 0;
    const g = c.createLinearGradient(x, 0, x + side * 0.19, 0);
    g.addColorStop(0, sand ? "#e6ca87" : "#53ccca");
    g.addColorStop(1, sand ? "#dfc48300" : "#48c3bf00");
    c.fillStyle = g;
    c.fill(strip);
  }
  stroke(line, "#fff0bc85", 0.105);
  stroke(line, "#fffae2", 0.039);
  stroke(curve(-0.083), "#d8fff797", 0.016);
}
