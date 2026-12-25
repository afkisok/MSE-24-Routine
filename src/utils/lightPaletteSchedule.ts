export type LightPaletteMode = 'warm-bone' | 'terracotta';

export const TERRACOTTA_START_HOUR = 19; // 7:00 PM
export const WARM_BONE_START_HOUR = 7; // 7:00 AM

export const LIGHT_PALETTE_COLORS: Record<
  LightPaletteMode,
  {
    canvas: string;
    tray: string;
    surface: string;
    surfaceHover: string;
    accent: string;
    darkAccent: string;
    sheetOpenMeta: string;
  }
> = {
  'warm-bone': {
    canvas: '#F4F3EF',
    tray: '#EAE8E2',
    surface: '#FFFFFF',
    surfaceHover: '#FAF9F7',
    accent: '#9E2C2C',
    darkAccent: '#DC6B6B',
    sheetOpenMeta: '#868683',
  },
  terracotta: {
    canvas: '#F6EFE8',
    tray: '#EDE0D4',
    surface: '#FEF9F6',
    surfaceHover: '#FAF3EC',
    accent: '#B4432C',
    darkAccent: '#E07862',
    sheetOpenMeta: '#87807A',
  },
};

export function isTerracottaTime(date: Date = new Date()): boolean {
  const hour = date.getHours();
  return hour >= TERRACOTTA_START_HOUR || hour < WARM_BONE_START_HOUR;
}

export function getScheduledLightPalette(date: Date = new Date()): LightPaletteMode {
  return isTerracottaTime(date) ? 'terracotta' : 'warm-bone';
}

export function msUntilNextLightPaletteBoundary(date: Date = new Date()): number {
  const next = new Date(date.getTime());
  const hour = date.getHours();

  if (hour < WARM_BONE_START_HOUR) {
    next.setHours(WARM_BONE_START_HOUR, 0, 0, 50);
  } else if (hour < TERRACOTTA_START_HOUR) {
    next.setHours(TERRACOTTA_START_HOUR, 0, 0, 50);
  } else {
    next.setDate(next.getDate() + 1);
    next.setHours(WARM_BONE_START_HOUR, 0, 0, 50);
  }

  return Math.max(250, next.getTime() - date.getTime());
}
