const SI = ['', 'k', 'M', 'G', 'T', 'P', 'E', 'Z', 'Y', 'R', 'Q'];
const SHORT = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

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
  const exp = Math.floor(Math.log10(n) / 3);
  if (exp < SHORT.length) {
    const v = n / Math.pow(1000, exp);
    if (v >= 999.5 && exp + 1 < SHORT.length) return `${sig(v / 1000)}${SHORT[exp + 1]}`;
    return `${sig(v)}${SHORT[exp]}`;
  }
  return sci(n);
}

export function sci(n: number): string {
  const e = Math.floor(Math.log10(n));
  return `${(n / Math.pow(10, e)).toFixed(2)}e${e}`;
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
