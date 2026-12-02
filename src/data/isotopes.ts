export type Iso = 'p' | 'd' | 'he3' | 'he4' | 'c12' | 'n14' | 'o16' | 'li7' | 'be9' | 'b11';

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
};

export const ISO_LIST = Object.keys(ISOTOPES) as Iso[];
