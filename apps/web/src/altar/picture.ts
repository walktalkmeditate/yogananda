const pictures = import.meta.glob<{ default: { src: string; width: number; height: number } }>(
  "../../../../private/photos/*.jpg",
  { eager: true },
);

export function pictureNamed(file: string): { src: string; width: number; height: number } {
  const found = Object.entries(pictures).find(([path]) => path.endsWith(`/${file}`));
  if (!found) throw new Error(`private/photos/${file} is missing`);
  return found[1].default;
}
