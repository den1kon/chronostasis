import chestsUrl from './assets/sprites/chests.png';
import itemsUrl from './assets/sprites/items.png';

const CELL_PX = 16;

const sheets = {
  items: {url: itemsUrl, columns: 8, rows: 8},
  chests: {url: chestsUrl, columns: 8, rows: 6},
} as const;

export type SpriteSheet = keyof typeof sheets;

// Crops one 16×16 cell from a spritesheet and scales it without smoothing.
// A cell outside the sheet renders an empty frame so bad catalogue data
// never breaks the page.
export function Sprite({
  sheet,
  x,
  y,
  label,
  scale = 4,
}: {
  sheet: SpriteSheet;
  x: number;
  y: number;
  label: string;
  scale?: number;
}) {
  const {url, columns, rows} = sheets[sheet];
  const cell = CELL_PX * scale;
  const inside = x >= 0 && y >= 0 && x < columns && y < rows;
  return (
    <span
      role="img"
      aria-label={label}
      className="inline-block shrink-0"
      style={{
        width: `${String(cell)}px`,
        height: `${String(cell)}px`,
        imageRendering: 'pixelated',
        ...(inside && {
          backgroundImage: `url("${url}")`,
          backgroundRepeat: 'no-repeat',
          backgroundSize: `${String(columns * cell)}px ${String(rows * cell)}px`,
          backgroundPosition: `${String(-x * cell)}px ${String(-y * cell)}px`,
        }),
      }}
    />
  );
}
