// The five gardens of the Lantern Labyrinth. Each is larger than the
// last, with fewer loops knocked through its hedges (braid), a faster
// lantern-oil drain, and more oil flasks hidden in its dead ends —
// so a wrong turn costs more the deeper you go.

export const LEVEL_DESIGNS = [
  { name: 'First Garden', cellsWide: 11, cellsHigh: 7, braid: 0.30, oilDrainPerSecond: 0.45, flasks: 2, parSeconds: 75 },
  { name: 'Maple Court', cellsWide: 13, cellsHigh: 8, braid: 0.22, oilDrainPerSecond: 0.55, flasks: 2, parSeconds: 95 },
  { name: 'Persimmon Rows', cellsWide: 15, cellsHigh: 9, braid: 0.15, oilDrainPerSecond: 0.65, flasks: 3, parSeconds: 120 },
  { name: 'The Long Hedges', cellsWide: 17, cellsHigh: 10, braid: 0.09, oilDrainPerSecond: 0.75, flasks: 3, parSeconds: 150 },
  { name: 'Moon Gate Garden', cellsWide: 19, cellsHigh: 11, braid: 0.05, oilDrainPerSecond: 0.85, flasks: 4, parSeconds: 185 },
];

export const LEAVES_PER_GARDEN = 3;
export const OIL_FULL = 100;
export const OIL_PER_FLASK = 38;
export const GUIDE_USES_PER_GARDEN = 3;
