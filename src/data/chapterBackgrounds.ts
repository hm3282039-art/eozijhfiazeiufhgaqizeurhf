/**
 * Une illustration différente pour chacun des 30 chapitres.
 * Les trois premières conservent les décors historiques ; les chapitres 4 à 30
 * utilisent chacun leur propre panorama afin d'éviter les répétitions.
 */
const CHAPTER_ART: Record<number, string> = {
  1: './assets/arenas/arena-solar.png?v=px3',
  2: './assets/arenas/arena-eclipse.png?v=px3',
  3: './assets/hub/citadel-split-sun-px.png?v=px3',
  4: './assets/arenas/chapter-04.png?v=px10',
};

for (let chapter = 5; chapter <= 30; chapter += 1) {
  const id = String(chapter).padStart(2, '0');
  CHAPTER_ART[chapter] = `./assets/arenas/chapter-${id}.svg?v=ch30`;
}

export function getChapterBackground(chapterNumber: number): string {
  return CHAPTER_ART[chapterNumber] ?? CHAPTER_ART[1];
}

export const CHAPTER_BACKGROUNDS = CHAPTER_ART;
