const SI = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
// short-scale names stop at trillions: past that, Qa/Qi would clash with the SI Q (quetta) on energy
const SHORT = ['', 'K', 'M', 'B', 'T'];

export type Notation = 'std' | 'sci' | 'eng';
let NOTATION: Notation = 'std';
/** Number style for every formatter: named prefixes, scientific, or engineering. */
export function setNotation(n: Notation): void {
  NOTATION = n;
}
export function getNotation(): Notation {
  return NOTATION;
}

function sig(v: number): string {
  if (v >= 100) return v.toFixed(0);
  if (v >= 10) return v.toFixed(1);
  return v.toFixed(2);
}

/** Energy in eV with SI prefixes up to quetta (10³⁰), then scientific. */
export function fmtEnergy(ev: number): string {
  if (!isFinite(ev)) return '∞ eV';
  if (ev < 0) return '−' + fmtEnergy(-ev);
  if (ev < 1) return '0 eV';
  if (NOTATION !== 'std' && ev >= 1e6) return `${sci(ev)} eV`;
  const exp = Math.floor(Math.log10(ev) / 3);
  if (exp < SI.length) {
    // guard 999.99 rounding up to 1000
    const v = ev / Math.pow(1000, exp);
    if (v >= 999.5 && exp + 1 < SI.length) return `${sig(v / 1000)} ${SI[exp + 1]}eV`;
    return `${sig(v)} ${SI[exp]}eV`;
  }
  return `${sci(ev)} eV`;
}

/** Plain counts (atoms, data, stardust). */
export function fmtNum(n: number, decimals = false): string {
  if (!isFinite(n)) return '∞';
  if (n < 0) return '−' + fmtNum(-n, decimals);
  if (n < 1000) {
    if (!decimals) return Math.floor(n).toString();
    return n < 10 ? n.toFixed(2) : n < 100 ? n.toFixed(1) : n.toFixed(0);
  }
  if (NOTATION !== 'std') return sci(n);
  const exp = Math.floor(Math.log10(n) / 3);
  if (exp < SHORT.length) {
    const v = n / Math.pow(1000, exp);
    if (v >= 999.5 && exp + 1 < SHORT.length) return `${sig(v / 1000)}${SHORT[exp + 1]}`;
    return `${sig(v)}${SHORT[exp]}`;
  }
  return sci(n);
}

export function sci(n: number): string {
  let e = Math.floor(Math.log10(n));
  let v = n / Math.pow(10, e);
  if (v >= 9.995) { v /= 10; e += 1; }
  if (NOTATION === 'eng') {
    const k = ((e % 3) + 3) % 3;
    return `${sig(v * Math.pow(10, k))}e${e - k}`;
  }
  return `${v.toFixed(2)}e${e}`;
}

export function fmtMeV(mev: number): string {
  return fmtEnergy(mev * 1e6);
}

export function fmtTime(sec: number): string {
  sec = Math.max(0, Math.floor(sec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m.toString().padStart(2, '0')}m`;
  if (m > 0) return `${m}m ${s.toString().padStart(2, '0')}s`;
  return `${s}s`;
}

export function fmtMult(x: number): string {
  if (x >= 1000) return '×' + fmtNum(x);
  return '×' + (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
}
