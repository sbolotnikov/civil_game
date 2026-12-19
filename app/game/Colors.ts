export const colors = ["#ffd77f", "#64e3ff", "#ff9078", "#8af8ad"];

export const rim = (i: number, color?: string) =>
  ({
    "--unit-rim": color ?? colors[i] ?? colors[0],
  }) as import("react").CSSProperties;
