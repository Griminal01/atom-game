export type Iso = 'p' | 'd' | 'he3' | 'he4' | 'c12' | 'n14' | 'o16' | 'li7' | 'be9' | 'b11'
  | 'f19' | 'ne20' | 'na23' | 'mg24' | 'al27' | 'si28' | 'p31' | 's32' | 'cl35' | 'ar36' | 'k39' | 'ca40' | 'sc45' | 'ti44' | 'v51' | 'cr48' | 'mn55' | 'ni56' | 'co56' | 'fe56'
  // Phase 3: free neutrons, captured the step they're made
  | 'n';

export interface IsoDef {
  id: Iso;
  label: string; // e.g. ⁴He
  el: string; // element symbol
  z: number;
  n: number;
}

export const ISOTOPES: Record<Iso, IsoDef> = {
  p: { id: 'p', label: '¹H', el: 'H', z: 1, n: 0 },
  d: { id: 'd', label: '²H', el: 'H', z: 1, n: 1 },
  he3: { id: 'he3', label: '³He', el: 'He', z: 2, n: 1 },
  he4: { id: 'he4', label: '⁴He', el: 'He', z: 2, n: 2 },
  c12: { id: 'c12', label: '¹²C', el: 'C', z: 6, n: 6 },
  n14: { id: 'n14', label: '¹⁴N', el: 'N', z: 7, n: 7 },
  o16: { id: 'o16', label: '¹⁶O', el: 'O', z: 8, n: 8 },
  li7: { id: 'li7', label: '⁷Li', el: 'Li', z: 3, n: 4 },
  be9: { id: 'be9', label: '⁹Be', el: 'Be', z: 4, n: 5 },
  b11: { id: 'b11', label: '¹¹B', el: 'B', z: 5, n: 6 },
  // stellar burning (Phase 2)
  f19: { id: 'f19', label: '¹⁹F', el: 'F', z: 9, n: 10 },
  ne20: { id: 'ne20', label: '²⁰Ne', el: 'Ne', z: 10, n: 10 },
  na23: { id: 'na23', label: '²³Na', el: 'Na', z: 11, n: 12 },
  mg24: { id: 'mg24', label: '²⁴Mg', el: 'Mg', z: 12, n: 12 },
  al27: { id: 'al27', label: '²⁷Al', el: 'Al', z: 13, n: 14 },
  si28: { id: 'si28', label: '²⁸Si', el: 'Si', z: 14, n: 14 },
  p31: { id: 'p31', label: '³¹P', el: 'P', z: 15, n: 16 },
  s32: { id: 's32', label: '³²S', el: 'S', z: 16, n: 16 },
  cl35: { id: 'cl35', label: '³⁵Cl', el: 'Cl', z: 17, n: 18 },
  ar36: { id: 'ar36', label: '³⁶Ar', el: 'Ar', z: 18, n: 18 },
  k39: { id: 'k39', label: '³⁹K', el: 'K', z: 19, n: 20 },
  ca40: { id: 'ca40', label: '⁴⁰Ca', el: 'Ca', z: 20, n: 20 },
  sc45: { id: 'sc45', label: '⁴⁵Sc', el: 'Sc', z: 21, n: 24 },
  ti44: { id: 'ti44', label: '⁴⁴Ti', el: 'Ti', z: 22, n: 22 },
  v51: { id: 'v51', label: '⁵¹V', el: 'V', z: 23, n: 28 },
  cr48: { id: 'cr48', label: '⁴⁸Cr', el: 'Cr', z: 24, n: 24 },
  mn55: { id: 'mn55', label: '⁵⁵Mn', el: 'Mn', z: 25, n: 30 },
  ni56: { id: 'ni56', label: '⁵⁶Ni', el: 'Ni', z: 28, n: 28 },
  co56: { id: 'co56', label: '⁵⁶Co', el: 'Co', z: 27, n: 29 },
  fe56: { id: 'fe56', label: '⁵⁶Fe', el: 'Fe', z: 26, n: 30 },
  n: { id: 'n', label: 'n', el: 'n', z: 0, n: 1 },
};

export const ISO_LIST = Object.keys(ISOTOPES) as Iso[];

/** Radioactive stocks: half-life in game seconds (1 day = 5 s) and decay product. */
export const DECAYS: Partial<Record<Iso, { into: Iso; halfLife: number; q: number; real: string }>> = {
  ni56: { into: 'co56', halfLife: 6.08 * 5, q: 2.136, real: '6.1 days' },
  co56: { into: 'fe56', halfLife: 77.2 * 5, q: 4.566, real: '77 days' },
};
