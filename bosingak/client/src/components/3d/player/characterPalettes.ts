export interface CharacterPalette {
  robe: string;
  sash: string;
  trim: string;
}

export const DEFAULT_PALETTES: Record<string, CharacterPalette> = {
  local: {
    robe: "#1e3a5f", // Deep Royal Indigo Hanbok
    sash: "#cda043", // Golden Dancheong belt
    trim: "#ffffff", // Pure white dongjeong collar
  },
  emerald: {
    robe: "#164e43",
    sash: "#e2b866",
    trim: "#ffffff",
  },
  crimson: {
    robe: "#5f1e24",
    sash: "#e8c37b",
    trim: "#ffffff",
  },
  purple: {
    robe: "#3e245a",
    sash: "#dfb05b",
    trim: "#ffffff",
  },
  charcoal: {
    robe: "#2a2d34",
    sash: "#2dd4bf",
    trim: "#ffffff",
  },
  amber: {
    robe: "#5a3d1e",
    sash: "#f1c40f",
    trim: "#ffffff",
  },
};
