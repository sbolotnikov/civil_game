const originals = new Map<string, Promise<string>>();
const variants = new Map<string, string>();

export function usesAccent(url: string) {
  return /^\/(?:Heritage\/Great(?:Explorer|Diplomat)\.svg$|game\/(?:Unit\/Unit_pack\/|District\/|city\.svg$)|assets\/(?:cities|districts)\/)/.test(
    url,
  );
}

export function paintSvg(svg: string, color: string, url: string) {
  if (!usesAccent(url) || !/^#[a-f0-9]{6}$/i.test(color)) return svg;
  if (/#5d8584\b/i.test(svg)) return svg.replace(/#5d8584\b/gi, color);
  if (url.startsWith("/game/District/") && svg.includes('id="circle"')) {
    const icons = svg.match(
      /<svg x="\d+"[^>]*class="lucide [^>]*>[\s\S]*?<\/svg>/g,
    );
    if (icons?.length)
      return (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="6 6 92 92">' +
        icons
          .map((icon) =>
            icon.replace(/stroke="#[\da-f]{6}"/i, 'stroke="' + color + '"'),
          )
          .join("") +
        "</svg>"
      );
  }
  if (url === "/game/city.svg") return svg.replace(/#207d88\b/gi, color);
  if (
    url.startsWith("/assets/") &&
    /<title id="title">(City Center|Agricultural) /.test(svg)
  ) {
    // This traced farm uses a gold pennant instead of teal.
    if (url.endsWith("/agriculture_medieval_small.svg"))
      return svg.replace(/#F1AA23\b/gi, color);
    // Traced architecture has shaded teal paths instead of a flat marker.
    return svg.replace(/#[\da-f]{6}\b/gi, (hex) => {
      const rgb = parseInt(hex.slice(1), 16),
        r = rgb >> 16,
        g = (rgb >> 8) & 255,
        b = rgb & 255;
      return g > r + 22 && Math.abs(g - b) < 18 && g < 164 ? color : hex;
    });
  }
  if (
    url.startsWith("/assets/") &&
    svg.includes('stroke-linecap="round"><title>')
  ) {
    return svg.replace(/#(?:ffdf9e|ce6036|46586a|309589|467a91)\b/gi, color);
  }
  return svg;
}

export async function coloredSource(url: string, color: string) {
  if (!usesAccent(url) || !/^#[\da-f]{6}$/i.test(color)) return url;
  const key = url + color,
    cached = variants.get(key);
  if (cached) return cached;
  let text = originals.get(url);
  if (!text) {
    text = fetch(url)
      .then((response) => {
        if (!response.ok) throw Error(url);
        return response.text();
      })
      .catch(() => {
        originals.delete(url);
        return "";
      });
    originals.set(url, text);
  }
  const svg = await text;
  if (!svg) return url;
  const painted = paintSvg(svg, color, url);
  const result =
    painted === svg ? url : "data:image/svg+xml," + encodeURIComponent(painted);
  if (variants.size >= 128) variants.delete(variants.keys().next().value!);
  variants.set(key, result);
  return result;
}
