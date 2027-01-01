import files from "./improvementPack.json";

export function improvementArt(id: string) {
  return Object.hasOwn(files, id)
    ? "/game/Improvement/" + files[id as keyof typeof files]
    : "/game/book.svg";
}
