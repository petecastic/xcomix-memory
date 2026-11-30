// Browser client for the Coin Jar program. Builds instructions and reads state.
// Signing always happens in the player's wallet. Mirrors custom_program/client/jar.mjs.
import {
  Connection, PublicKey, SystemProgram, TransactionInstruction, TransactionMessage,
  VersionedTransaction, ComputeBudgetProgram,
} from "@solana/web3.js";
import {
  PROGRAM_ID, MINT, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID, DISC, ERRORS,
  CU_LIMIT, CU_PRICE, RPCS, JAR_SIZE, VAULT_SIZE, RENT_JAR, RENT_VAULT, DAY_SEC, COIN_UNITS,
} from "./config.js";

const pk = (x) => (x instanceof PublicKey ? x : new PublicKey(x));
export const programId = () => pk(PROGRAM_ID);
export const mintPk = () => pk(MINT);
const token22 = () => pk(TOKEN_2022_PROGRAM_ID);
const enc = (s) => new TextEncoder().encode(s);

export function jarPda(owner, mint = mintPk()) {
  return PublicKey.findProgramAddressSync([enc("jar"), mint.toBytes(), pk(owner).toBytes()], programId())[0];
}
export function vaultPda(jar) {
  return PublicKey.findProgramAddressSync([enc("vault"), pk(jar).toBytes()], programId())[0];
}
export function ownerAta(owner) {
  return PublicKey.findProgramAddressSync(
    [pk(owner).toBytes(), token22().toBytes(), mintPk().toBytes()], pk(ASSOCIATED_TOKEN_PROGRAM_ID))[0];
}

const m = (pubkey, isSigner, isWritable) => ({ pubkey, isSigner, isWritable });
const data = (name, extra = []) => Uint8Array.from([...DISC[name], ...extra]);

export function openJarIx(owner) {
  const o = pk(owner), jar = jarPda(o), vault = vaultPda(jar);
  return new TransactionInstruction({ programId: programId(), data: data("open_jar"), keys: [
    m(o, true, true), m(mintPk(), false, false), m(jar, false, true), m(vault, false, true),
    m(token22(), false, false), m(SystemProgram.programId, false, false)] });
}
function jarKeys(owner, ownerWritable = false) {
  const o = pk(owner), jar = jarPda(o), vault = vaultPda(jar);
  return [m(o, true, ownerWritable), m(mintPk(), false, false), m(jar, false, true), m(vault, false, true),
    m(ownerAta(o), false, true), m(token22(), false, false)];
}
export function depositIx(owner, coins) {
  if (!Number.isInteger(coins) || coins < 1 || coins > 10) throw new Error("BAD_AMOUNT");
  return new TransactionInstruction({ programId: programId(), data: data("deposit", [coins]), keys: jarKeys(owner) });
}
export function withdrawIx(owner) {
  return new TransactionInstruction({ programId: programId(), data: data("withdraw"), keys: jarKeys(owner) });
}
export function closeJarIx(owner) {
  return new TransactionInstruction({ programId: programId(), data: data("close_jar"), keys: jarKeys(owner, true) });
}
export function budgetIxs() {
  return [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: CU_PRICE }),
  ];
}

// action: "open" (open + first drop), "drop", "take", "close"
export function buildIxs(action, owner, coins = 1) {
  const ixs = budgetIxs();
  if (action === "open") ixs.push(openJarIx(owner), depositIx(owner, coins));
  else if (action === "drop") ixs.push(depositIx(owner, coins));
  else if (action === "take") ixs.push(withdrawIx(owner));
  else if (action === "close") ixs.push(closeJarIx(owner));
  else throw new Error("BAD_ACTION");
  return ixs;
}

export function decodeJar(raw, address) {
  const b = raw instanceof Uint8Array ? raw : Uint8Array.from(raw);
  for (let i = 0; i < 8; i++) if (b[i] !== DISC.Jar[i]) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  let o = 8;
  const key = () => { const p = new PublicKey(b.subarray(o, o + 32)); o += 32; return p.toBase58(); };
  const u8 = () => b[o++];
  const u64 = () => { const x = v.getBigUint64(o, true); o += 8; return x; };
  const i64 = () => { const x = v.getBigInt64(o, true); o += 8; return Number(x); };
  const u32 = () => { const x = v.getUint32(o, true); o += 4; return x; };
  const j = { address, owner: key(), mint: key(), vault: key(), decimals: u8(), bump: u8(), vaultBump: u8(),
    lastDepositCoins: u8(), balance: u64(), lastDepositDay: i64(), lastWithdrawDay: i64(), streakDays: u32(),
    bestStreak: u32(), totalDeposited: u64(), totalWithdrawn: u64(), openedAt: i64(), version: u8(), level: u8() };
  j.coins = Number(j.balance / COIN_UNITS);
  return j;
}

export const todayIndex = (nowMs = Date.now()) => Math.floor(nowMs / 1000 / DAY_SEC);
export function liveStreak(j, today = todayIndex()) {
  if (!j || j.lastDepositDay < 0) return 0;
  return j.lastDepositDay >= today - 1 ? j.streakDays : 0;
}

let rpcIndex = 0;
const b64ToBytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const bytesToB64 = (u) => { let s = ""; for (const x of u) s += String.fromCharCode(x); return btoa(s); };

export async function rpc(method, params, attempts = 4) {
  let last;
  for (let i = 0; i < attempts; i++) {
    const idx = (rpcIndex + i) % RPCS.length;
    try {
      const r = await fetch(RPCS[idx], { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }) });
      if (r.status === 429) { last = new Error("429"); await new Promise((ok) => setTimeout(ok, 500 * (i + 1))); continue; }
      const j = await r.json();
      if (j.error) { last = new Error(j.error.message || "rpc"); continue; }
      rpcIndex = idx;
      return j.result;
    } catch (e) { last = e; }
  }
  throw last || new Error("rpc");
}

export async function fetchMyJar(owner) {
  const jar = jarPda(owner).toBase58();
  const res = await rpc("getAccountInfo", [jar, { encoding: "base64", commitment: "confirmed" }]);
  if (!res?.value?.data?.[0]) return null;
  return decodeJar(b64ToBytes(res.value.data[0]), jar);
}

// Public RPCs block getProgramAccounts from browsers, so jars are found from the program's recent
// transactions (fee payer -> jar PDA), plus seed/known jar addresses, then read with getMultipleAccounts.
const SIG_CACHE = "xcomix-coinjar-v2-payers";
export async function discoverOwners({ maxTx = 30 } = {}) {
  let cache = {};
  try { cache = JSON.parse(localStorage.getItem(SIG_CACHE) || "{}"); } catch {}
  const sigs = (await rpc("getSignaturesForAddress", [PROGRAM_ID, { limit: 1000, commitment: "confirmed" }])) || [];
  let fetched = 0;
  for (const s of sigs) {
    if (s.err || cache[s.signature] !== undefined) continue;
    if (fetched >= maxTx) break;
    fetched++;
    try {
      const t = await rpc("getTransaction", [s.signature, { encoding: "json", maxSupportedTransactionVersion: 0, commitment: "confirmed" }], 2);
      cache[s.signature] = t?.transaction?.message?.accountKeys?.[0] || null;
    } catch { break; }
  }
  try { localStorage.setItem(SIG_CACHE, JSON.stringify(cache)); } catch {}
  return [...new Set(Object.values(cache).filter(Boolean))];
}

export async function fetchJarsByAddress(addresses) {
  const uniq = [...new Set(addresses.filter(Boolean))];
  const out = [];
  for (let i = 0; i < uniq.length; i += 100) {
    const chunk = uniq.slice(i, i + 100);
    const res = await rpc("getMultipleAccounts", [chunk, { encoding: "base64", commitment: "confirmed" }]);
    (res?.value || []).forEach((v, k) => {
      if (!v?.data?.[0] || v.owner !== PROGRAM_ID) return;
      const j = decodeJar(b64ToBytes(v.data[0]), chunk[k]);
      if (j && j.mint === MINT) out.push(j);
    });
  }
  return out;
}

export async function fetchAllJars({ seedJars = [], extraOwners = [] } = {}) {
  let owners = [];
  try { owners = await discoverOwners(); } catch {}
  const addrs = [...seedJars, ...[...owners, ...extraOwners].map((o) => { try { return jarPda(o).toBase58(); } catch { return null; } })];
  return fetchJarsByAddress(addrs);
}

export async function fetchWalletCoins(owner) {
  const res = await rpc("getAccountInfo", [ownerAta(owner).toBase58(), { encoding: "base64", commitment: "confirmed" }]);
  const d = res?.value?.data?.[0];
  if (!d) return { exists: false, coins: 0 };
  const raw = b64ToBytes(d);
  if (raw.length < 72) return { exists: true, coins: 0 };
  const amt = new DataView(raw.buffer, raw.byteOffset, raw.byteLength).getBigUint64(64, true);
  return { exists: true, coins: Number(amt / COIN_UNITS) };
}

export async function fetchSolLamports(owner) {
  const res = await rpc("getBalance", [pk(owner).toBase58(), { commitment: "confirmed" }]);
  return Number(res?.value ?? 0);
}

export async function compile(owner, ixs) {
  const bh = await rpc("getLatestBlockhash", [{ commitment: "confirmed" }]);
  const msg = new TransactionMessage({ payerKey: pk(owner), recentBlockhash: bh.value.blockhash, instructions: ixs })
    .compileToV0Message();
  return { tx: new VersionedTransaction(msg), lastValidBlockHeight: bh.value.lastValidBlockHeight };
}

export async function simulate(tx) {
  const res = await rpc("simulateTransaction", [bytesToB64(tx.serialize()),
    { encoding: "base64", sigVerify: false, replaceRecentBlockhash: true, commitment: "confirmed" }]);
  return res?.value;
}

// Exact lamports for an action: live rent (open only) + live network fee for this exact message.
export async function exactCost(action, tx) {
  let rent = 0;
  if (action === "open") {
    try {
      const [a, b] = await Promise.all([
        rpc("getMinimumBalanceForRentExemption", [JAR_SIZE]),
        rpc("getMinimumBalanceForRentExemption", [VAULT_SIZE]),
      ]);
      rent = Number(a) + Number(b);
    } catch { rent = RENT_JAR + RENT_VAULT; }
  }
  let fee = null;
  try {
    const r = await rpc("getFeeForMessage", [bytesToB64(tx.message.serialize()), { commitment: "confirmed" }]);
    fee = r?.value ?? null;
  } catch {}
  if (fee == null) fee = 5000 + Math.ceil((CU_LIMIT * CU_PRICE) / 1e6);
  return { rent, fee, total: rent + fee };
}

export function errorName(err) {
  const code = err?.InstructionError?.[1]?.Custom;
  if (typeof code === "number" && code >= 6000) return ERRORS[code - 6000] || "Custom" + code;
  return null;
}

export async function sendSigned(signed) {
  const raw = signed.serialize();
  return rpc("sendTransaction", [bytesToB64(raw), { encoding: "base64", preflightCommitment: "confirmed" }], 2);
}

export async function waitFor(sig, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await rpc("getSignatureStatuses", [[sig]]);
      const s = r?.value?.[0];
      if (s?.err) return { ok: false, err: s.err };
      if (s && (s.confirmationStatus === "confirmed" || s.confirmationStatus === "finalized")) return { ok: true };
    } catch {}
    await new Promise((r) => setTimeout(r, 1500));
  }
  return { ok: false, err: "TIMEOUT" };
}

export { PublicKey, Connection };
