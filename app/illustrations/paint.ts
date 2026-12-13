export type Brush = CanvasRenderingContext2D;
type Ink = string | CanvasGradient;
export function studio(c: Brush) {
  c.lineCap = "round";
  c.lineJoin = "round";
  function gradient(
    x: number,
    y: number,
    u: number,
    v: number,
    ...colors: string[]
  ) {
    const g = c.createLinearGradient(x, y, u, v);
    colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
    return g;
  }
  function path(data: string, fill: Ink, stroke?: Ink, width = 2) {
    const p = new Path2D(data);
    if (fill) {
      c.fillStyle = fill;
      c.fill(p);
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke(p);
    }
  }
  function line(data: string, stroke: Ink, width = 2) {
    path(data, "", stroke, width);
  }
  function dot(x: number, y: number, r: number, h: number, fill: Ink, a = 0) {
    c.fillStyle = fill;
    c.beginPath();
    c.ellipse(x, y, r, h, a, 0, Math.PI * 2);
    c.fill();
  }
  function ball(
    x: number,
    y: number,
    r: number,
    h: number,
    light: string,
    base: string,
    dark: string,
    a = 0,
  ) {
    const g = c.createRadialGradient(
      x - r * 0.35,
      y - h * 0.48,
      0,
      x,
      y,
      Math.max(r, h),
    );
    g.addColorStop(0, light);
    g.addColorStop(0.46, base);
    g.addColorStop(1, dark);
    dot(x, y, r, h, g, a);
  }
  function star(x: number, y: number, size: number) {
    c.save();
    c.translate(x, y);
    c.scale(size, size);
    path("M0 -1L.21 -.2 1 0 .21 .2 0 1 -.21 .2 -1 0 -.21 -.2Z", "#fffad4");
    c.restore();
  }
  return { gradient, path, line, dot, ball, star };
}
