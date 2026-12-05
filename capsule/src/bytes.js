export function u64le(n) {
  const b = new Uint8Array(8);
  new DataView(b.buffer).setBigUint64(0, BigInt(n), true);
  return b;
}

export function u32le(n) {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, Number(n), true);
  return b;
}

export function concatBytes(parts) {
  const list = parts.map((p) => (p instanceof Uint8Array ? p : Uint8Array.from(p)));
  const len = list.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of list) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function borshString(text) {
  const bytes = new TextEncoder().encode(String(text ?? ""));
  return concatBytes([u32le(bytes.length), bytes]);
}

export function readU64(raw, offset) {
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  return view.getBigUint64(offset, true);
}

export function bytesEq(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

export function shortAddress(addr, n = 4) {
  const s = String(addr || "");
  if (s.length <= n * 2 + 1) return s;
  return s.slice(0, n) + "…" + s.slice(-n);
}

export function formatSol(lamports) {
  const n = BigInt(lamports);
  const neg = n < 0n;
  const v = neg ? -n : n;
  const whole = v / 1_000_000_000n;
  let frac = (v % 1_000_000_000n).toString().padStart(9, "0").replace(/0+$/, "");
  const body = frac ? `${whole}.${frac}` : `${whole.toString()}`;
  return (neg ? "-" : "") + body;
}

export function solscanAccount(address, rpcUrl = "") {
  const cluster = /devnet/i.test(String(rpcUrl)) ? "?cluster=devnet" : "";
  return `https://solscan.io/account/${address}${cluster}`;
}

export function solscanTx(signature, rpcUrl = "") {
  const cluster = /devnet/i.test(String(rpcUrl)) ? "?cluster=devnet" : "";
  return `https://solscan.io/tx/${signature}${cluster}`;
}

export function lockEscrowUrl(escrow) {
  return `https://lock.jup.ag/escrow/${escrow}`;
}
