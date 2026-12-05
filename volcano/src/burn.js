// Builds a Token-2022 burnChecked for the player's own coin account.
// Nothing here can sign. Simulation uses sigVerify:false and does not land a transaction.
// The burned coins are destroyed. They are not transferred to this site or to anyone else.

import {
  ComputeBudgetProgram, PublicKey, TransactionMessage, VersionedTransaction,
} from "@solana/web3.js";
import {
  createBurnCheckedInstruction, getAssociatedTokenAddressSync, TOKEN_2022_PROGRAM_ID,
} from "@solana/spl-token";
import {
  MINT, DECIMALS, FIXED_SUPPLY_RAW, MAINNET_GENESIS, RPCS, CU_LIMIT, CU_PRICE,
} from "./config.js";

const mintPk = () => new PublicKey(MINT);
const pk = (x) => (x instanceof PublicKey ? x : new PublicKey(x));
const U64_MAX = (1n << 64n) - 1n;

export function ownerAta(owner) {
  return getAssociatedTokenAddressSync(mintPk(), pk(owner), false, TOKEN_2022_PROGRAM_ID);
}

export function parseAmount(text) {
  let s = String(text ?? "").trim().replace(/,/g, "");
  if (!s || s === ".") return { ok: false, error: "format" };
  if (s.startsWith(".")) s = "0" + s;
  if (s.endsWith(".")) s = s.slice(0, -1);
  if (!/^\d+(\.\d+)?$/.test(s)) return { ok: false, error: "format" };
  const [w, f = ""] = s.split(".");
  if (f.length > DECIMALS) return { ok: false, error: "decimals" };
  const frac = (f + "0".repeat(DECIMALS)).slice(0, DECIMALS);
  let raw;
  try {
    raw = BigInt(w) * (10n ** BigInt(DECIMALS)) + BigInt(frac);
  } catch {
    return { ok: false, error: "format" };
  }
  if (raw <= 0n) return { ok: false, error: "zero" };
  if (raw > U64_MAX) return { ok: false, error: "huge" };
  return { ok: true, raw };
}

export function formatRaw(raw, { commas = true } = {}) {
  const v = typeof raw === "bigint" ? raw : BigInt(raw);
  const neg = v < 0n;
  const a = neg ? -v : v;
  const base = 10n ** BigInt(DECIMALS);
  let whole = (a / base).toString();
  if (commas) whole = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  const frac = (a % base).toString().padStart(DECIMALS, "0").replace(/0+$/, "");
  return (neg ? "-" : "") + whole + (frac ? "." + frac : "");
}

export function formatSol(lamports) {
  const v = BigInt(lamports);
  const a = v < 0n ? -v : v;
  const whole = a / 1_000_000_000n;
  const frac = (a % 1_000_000_000n).toString().padStart(9, "0").replace(/0+$/, "");
  return (v < 0n ? "-" : "") + whole.toString() + (frac ? "." + frac : "");
}

// Token-2022 burnChecked: source (writable), mint (writable), owner (signer).
// Data: instruction 15, amount u64 LE, decimals u8. No destination account. Nothing is transferred.
export function buildBurnIxs(owner, tokenAccount, amountRaw) {
  if (typeof amountRaw !== "bigint" || amountRaw <= 0n || amountRaw > U64_MAX) {
    throw Object.assign(new Error("BAD_AMOUNT"), { code: "BAD_AMOUNT" });
  }
  const ownerKey = pk(owner);
  const source = pk(tokenAccount);
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: CU_PRICE }),
    createBurnCheckedInstruction(
      source,
      mintPk(),
      ownerKey,
      amountRaw,
      DECIMALS,
      [],
      TOKEN_2022_PROGRAM_ID,
    ),
  ];
}

let rpcIndex = 0;
const badHost = new Set();

function bytesToB64(u) {
  let s = "";
  for (const x of u) s += String.fromCharCode(x);
  return btoa(s);
}

export async function rpc(method, params, attempts = 4) {
  let last;
  for (let i = 0; i < attempts; i++) {
    let idx = (rpcIndex + i) % RPCS.length;
    let hops = 0;
    while (badHost.has(RPCS[idx] + "|" + method) && hops < RPCS.length) {
      idx = (idx + 1) % RPCS.length;
      hops++;
    }
    const url = RPCS[idx];
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 12_000);
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
        signal: ctrl.signal,
      });
      if (r.status === 429 || r.status === 403) {
        last = new Error("HTTP " + r.status);
        if (r.status === 403) badHost.add(url + "|" + method);
        await new Promise((ok) => setTimeout(ok, 350 * (i + 1)));
        continue;
      }
      if (!r.ok) {
        last = new Error("HTTP " + r.status);
        continue;
      }
      const j = await r.json();
      if (j.error) {
        last = new Error(j.error.message || "rpc");
        continue;
      }
      rpcIndex = idx;
      return j.result;
    } catch (e) {
      last = e;
    } finally {
      clearTimeout(timer);
    }
  }
  const err = last instanceof Error ? last : new Error("rpc");
  err.code = err.code || "RPC";
  throw err;
}

export async function assertMainnet() {
  const hash = await rpc("getGenesisHash", []);
  if (hash !== MAINNET_GENESIS) {
    const err = new Error("WRONG_CLUSTER");
    err.code = "WRONG_CLUSTER";
    err.hash = hash;
    throw err;
  }
  return hash;
}

function readParsed(info) {
  if (!info || info.mint !== MINT) return null;
  if (info.state && info.state !== "initialized") return null;
  const t = info.tokenAmount;
  if (!t || t.decimals !== DECIMALS || t.amount == null) return null;
  return BigInt(t.amount);
}

// The player's own token account. Associated account first (one plain read).
// If that is empty, look for another account of the same mint. Never a stranger's account.
export async function fetchHolding(owner) {
  const ownerStr = pk(owner).toBase58();
  const ata = ownerAta(ownerStr).toBase58();
  let best = { address: ata, raw: 0n, exists: false };
  let ataReached = false;
  try {
    const res = await rpc("getAccountInfo", [ata, { encoding: "jsonParsed", commitment: "confirmed" }]);
    ataReached = true;
    const v = res?.value;
    const info = v?.data?.parsed?.info;
    if (v && v.owner === TOKEN_2022_PROGRAM_ID.toBase58() && info?.owner === ownerStr) {
      const raw = readParsed(info);
      if (raw != null) best = { address: ata, raw, exists: true };
    }
  } catch { /* fall through to the indexed read */ }
  if (best.raw > 0n) return best;
  try {
    const res = await rpc("getTokenAccountsByOwner", [
      ownerStr, { mint: MINT }, { encoding: "jsonParsed", commitment: "confirmed" },
    ]);
    for (const row of res?.value || []) {
      if (row?.account?.owner !== TOKEN_2022_PROGRAM_ID.toBase58()) continue;
      const info = row.account?.data?.parsed?.info;
      if (info?.owner !== ownerStr) continue;
      const raw = readParsed(info);
      if (raw == null) continue;
      if (raw > best.raw) best = { address: row.pubkey, raw, exists: true };
    }
    return best;
  } catch (e) {
    if (ataReached) return best;
    throw e;
  }
}

export async function fetchSol(owner) {
  const res = await rpc("getBalance", [pk(owner).toBase58(), { commitment: "confirmed" }]);
  return BigInt(res?.value ?? 0);
}

// Total fed = original billion minus the mint's live supply.
// Read the mint account directly. Some public RPCs reject getTokenSupply from a browser.
export async function fetchFed() {
  try {
    const res = await rpc("getAccountInfo", [MINT, { encoding: "jsonParsed", commitment: "confirmed" }]);
    const info = res?.value?.data?.parsed?.info;
    if (info && info.decimals === DECIMALS && info.supply != null) {
      const supply = BigInt(info.supply);
      return { supply, fed: FIXED_SUPPLY_RAW - supply };
    }
  } catch { /* try the supply method */ }
  const res = await rpc("getTokenSupply", [MINT, { commitment: "confirmed" }]);
  const value = res?.value;
  if (!value || value.decimals !== DECIMALS || value.amount == null) throw new Error("BAD_SUPPLY");
  const supply = BigInt(value.amount);
  return { supply, fed: FIXED_SUPPLY_RAW - supply };
}

export async function compile(owner, ixs) {
  const bh = await rpc("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const msg = new TransactionMessage({
    payerKey: pk(owner),
    recentBlockhash: bh.value.blockhash,
    instructions: ixs,
  }).compileToV0Message();
  return { tx: new VersionedTransaction(msg), lastValidBlockHeight: bh.value.lastValidBlockHeight };
}

// Does not require a signature. Does not broadcast.
export async function simulate(tx) {
  const res = await rpc("simulateTransaction", [bytesToB64(tx.serialize()), {
    encoding: "base64",
    sigVerify: false,
    replaceRecentBlockhash: true,
    commitment: "confirmed",
  }]);
  return res?.value;
}

export async function networkFee(tx) {
  try {
    const r = await rpc("getFeeForMessage", [bytesToB64(tx.message.serialize()), { commitment: "confirmed" }]);
    if (typeof r?.value === "number") return r.value;
  } catch { /* use the budget estimate */ }
  return 5000 + Math.ceil((CU_LIMIT * CU_PRICE) / 1e6);
}

export async function sendSigned(signed) {
  const raw = signed.serialize();
  return rpc("sendTransaction", [bytesToB64(raw), {
    encoding: "base64",
    preflightCommitment: "confirmed",
  }], 3);
}

export async function waitFor(sig, tries = 20) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await rpc("getSignatureStatuses", [[sig]]);
      const s = r?.value?.[0];
      if (s?.err) return { ok: false, err: s.err };
      if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return { ok: true };
    } catch { /* keep polling */ }
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { ok: false, err: "TIMEOUT" };
}

const BURN_TYPES = new Set(["burn", "burnChecked"]);

function pushBurn(out, ix, when, signature) {
  const parsed = ix?.parsed;
  if (!parsed || !BURN_TYPES.has(parsed.type)) return;
  const program = ix.program || "";
  if (program && program !== "spl-token" && program !== "spl-token-2022") return;
  const info = parsed.info || {};
  if (info.mint !== MINT) return;
  const amount = info.tokenAmount?.amount ?? info.amount;
  if (amount == null) return;
  let raw;
  try { raw = BigInt(amount); } catch { return; }
  if (raw <= 0n) return;
  out.push({
    signature,
    when: when || 0,
    owner: info.authority || "",
    account: info.account || "",
    raw,
  });
}

// Pull burn / burnChecked rows out of a jsonParsed transaction. Ignores transfers and failed txs.
export function burnsFromTx(tx, signature) {
  if (!tx || tx.meta?.err) return [];
  const out = [];
  const when = tx.blockTime || 0;
  const ixs = tx.transaction?.message?.instructions || [];
  for (const ix of ixs) pushBurn(out, ix, when, signature);
  for (const group of tx.meta?.innerInstructions || []) {
    for (const ix of group.instructions || []) pushBurn(out, ix, when, signature);
  }
  return out;
}

// Recent burns that mention the mint. Stops early if a public RPC rate-limits us.
export async function fetchRecentBurns({ limit = 8, maxFetch = 4 } = {}) {
  let sigs;
  try {
    sigs = await rpc("getSignaturesForAddress", [MINT, { limit, commitment: "confirmed" }]);
  } catch (e) {
    return { burns: [], note: "busy", scanned: 0, error: String(e?.message || e) };
  }
  const burns = [];
  let scanned = 0;
  let misses = 0;
  let note = "ok";
  for (const s of sigs || []) {
    if (!s?.signature || s.err) continue;
    if (scanned >= maxFetch) break;
    scanned++;
    try {
      const tx = await rpc("getTransaction", [s.signature, {
        encoding: "jsonParsed",
        maxSupportedTransactionVersion: 1,
        commitment: "confirmed",
      }], 2);
      burns.push(...burnsFromTx(tx, s.signature));
    } catch {
      misses++;
      if (misses >= 3) { note = "partial"; break; }
    }
  }
  if (misses && scanned > 0 && misses === scanned) note = "partial";
  burns.sort((a, b) => (b.when || 0) - (a.when || 0));
  return { burns, note, scanned };
}

export function topFeeders(burns, limit = 8) {
  const map = new Map();
  for (const b of burns) {
    if (!b.owner) continue;
    map.set(b.owner, (map.get(b.owner) || 0n) + b.raw);
  }
  return [...map.entries()]
    .sort((a, b) => (a[1] === b[1] ? 0 : a[1] > b[1] ? -1 : 1))
    .slice(0, limit)
    .map(([owner, raw]) => ({ owner, raw }));
}
