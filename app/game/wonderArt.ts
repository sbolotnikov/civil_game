import files from "./wonderPack.json";

export function wonderArt(key: string) {
  return Object.hasOwn(files, key)
    ? "/game/Wonder/wonder_pack/" + files[key as keyof typeof files]
    : undefined;
}
