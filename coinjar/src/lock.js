// LEGACY Jupiter Lock helpers: read old jars and take coins out of them. The old deposit flow is removed;
// new drops only go into the Coin Jar program (jar.js).
// The ephemeral base keypair lives in memory for one drop, is never written, and is dropped after use.
import {
  Connection,
  PublicKey,
  Keypair,
  TransactionMessage,
  VersionedTransaction,
  TransactionInstruction,
  ComputeBudgetProgram,
  SystemProgram,
} from "@solana/web3.js";
import {
  PROGRAM_ID, MINT, TOKEN_2022_PROGRAM_ID, ASSOCIATED_TOKEN_PROGRAM_ID,
  MEMO_PROGRAM_ID, DECIMALS, COIN_UNITS, DAILY_CAP, JAR_CAP, FREQ_SEC,
  CU_LIMIT_DROP, CU_LIMIT_CLAIM, CU_PRICE, RPCS, MEMO_PREFIX,
  CREATE_VESTING_ESCROW_V2_DISC, CLAIM_V2_DISC, VESTING_ESCROW_DISC,
  ESCROW_SIZE, MINT_OFFSET,
} from "./legacy-config.js";

const EVENT_SEED = "__event_authority";

export function coinUnits(n) {
  return BigInt(n) * BigInt(COIN_UNITS);
}

export function unitsToCoins(u) {
  return Number(BigInt(u) / BigInt(COIN_UNITS));
}

export function dayIndex(unixSec) {
  return Math.floor(Number(unixSec) / FREQ_SEC);
}

export function secondsUntilUtcReset(nowMs = Date.now()) {
  const s = Math.floor(nowMs / 1000);
  return FREQ_SEC - (s % FREQ_SEC);
}

export function fmtCountdown(sec) {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return [h, m, s].map((x) => String(x).padStart(2, "0")).join(":");
}

export function nowSec() {
  return Math.floor(Date.now() / 1000);
}

function pk(x) {
  return x instanceof PublicKey ? x : new PublicKey(x);
}

function u64le(n) {
  const b = new Uint8Array(8);
  const v = BigInt(n);
  const view = new DataView(b.buffer);
  view.setBigUint64(0, v, true);
  return b;
}

function concatBytes(parts) {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

function bytesEq(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

const programId = () => pk(PROGRAM_ID);
const mintPk = () => pk(MINT);
const token22 = () => pk(TOKEN_2022_PROGRAM_ID);
const ataProg = () => pk(ASSOCIATED_TOKEN_PROGRAM_ID);
const memoProg = () => pk(MEMO_PROGRAM_ID);

export function eventAuthority() {
  return PublicKey.findProgramAddressSync([new TextEncoder().encode(EVENT_SEED)], programId())[0];
}

export function escrowPda(base) {
  return PublicKey.findProgramAddressSync(
    [new TextEncoder().encode("escrow"), pk(base).toBuffer()],
    programId(),
  );
}

export function ataAddress(owner, mint = mintPk(), tokenProgram = token22(), allowOwnerOffCurve = false) {
  return PublicKey.findProgramAddressSync(
    [pk(owner).toBuffer(), pk(tokenProgram).toBuffer(), pk(mint).toBuffer()],
    ataProg(),
  )[0];
}

export function createAtaIdempotentIx({ payer, ata, owner, mint = mintPk(), tokenProgram = token22() }) {
  return new TransactionInstruction({
    programId: ataProg(),
    keys: [
      { pubkey: pk(payer), isSigner: true, isWritable: true },
      { pubkey: pk(ata), isSigner: false, isWritable: true },
      { pubkey: pk(owner), isSigner: false, isWritable: false },
      { pubkey: pk(mint), isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: pk(tokenProgram), isSigner: false, isWritable: false },
    ],
    data: new Uint8Array([1]),
  });
}

export function memoIx(text, signer) {
  const keys = signer
    ? [{ pubkey: pk(signer), isSigner: true, isWritable: false }]
    : [];
  return new TransactionInstruction({
    programId: memoProg(),
    keys,
    data: new TextEncoder().encode(text),
  });
}

export function jarMemo(name) {
  const n = name && String(name).trim() ? String(name).trim() : "-";
  return MEMO_PREFIX + n;
}

export function parseJarMemo(text) {
  const s = String(text || "");
  if (!s.startsWith(MEMO_PREFIX)) return null;
  const n = s.slice(MEMO_PREFIX.length).trim();
  if (!n || n === "-") return { name: null };
  return { name: n };
}

export function claimV2Ix({ escrow, escrowToken, recipient, recipientToken, maxAmount }) {
  const data = concatBytes([
    new Uint8Array(CLAIM_V2_DISC),
    u64le(maxAmount),
    new Uint8Array([0]), // remaining_accounts_info None
  ]);
  return new TransactionInstruction({
    programId: programId(),
    keys: [
      { pubkey: pk(escrow), isSigner: false, isWritable: true },
      { pubkey: mintPk(), isSigner: false, isWritable: false },
      { pubkey: pk(escrowToken), isSigner: false, isWritable: true },
      { pubkey: pk(recipient), isSigner: true, isWritable: true },
      { pubkey: pk(recipientToken), isSigner: false, isWritable: true },
      { pubkey: memoProg(), isSigner: false, isWritable: false },
      { pubkey: token22(), isSigner: false, isWritable: false },
      { pubkey: eventAuthority(), isSigner: false, isWritable: false },
      { pubkey: programId(), isSigner: false, isWritable: false },
    ],
    data,
  });
}

export function decodeEscrow(data, address) {
  const raw = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (raw.length < ESCROW_SIZE) return null;
  if (!bytesEq(raw.subarray(0, 8), new Uint8Array(VESTING_ESCROW_DISC))) return null;
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  const at = (o) => new PublicKey(raw.subarray(o, o + 32)).toBase58();
  const u64 = (o) => view.getBigUint64(o, true);
  return {
    address: address || null,
    recipient: at(8),
    mint: at(40),
    creator: at(72),
    base: at(104),
    bump: raw[136],
    updateRecipientMode: raw[137],
    cancelMode: raw[138],
    tokenProgramFlag: raw[139],
    cliffTime: Number(u64(144)),
    frequency: Number(u64(152)),
    cliffUnlockAmount: Number(u64(160)),
    amountPerPeriod: Number(u64(168)),
    numberOfPeriod: Number(u64(176)),
    totalClaimedAmount: Number(u64(184)),
    vestingStartTime: Number(u64(192)),
    cancelledAt: Number(u64(200)),
  };
}

/** Coin Jar shape: self-lock, 1 coin/day drip, 1–10 coins, not cancelled. Excludes long-term locks. */
export function isCoinJarEscrow(e) {
  if (!e) return false;
  if (e.mint !== MINT) return false;
  if (e.recipient !== e.creator) return false;
  if (e.frequency !== FREQ_SEC) return false;
  if (e.cliffUnlockAmount !== 0) return false;
  // Shape A (original): 1 coin a day for 1..10 days.
  const dripShape = e.amountPerPeriod === COIN_UNITS && e.numberOfPeriod >= 1 && e.numberOfPeriod <= DAILY_CAP;
  // Shape B (daily-routine drops): one single period holding 1..10 whole coins.
  const lumpShape = e.numberOfPeriod === 1 && e.amountPerPeriod >= COIN_UNITS
    && e.amountPerPeriod <= DAILY_CAP * COIN_UNITS && e.amountPerPeriod % COIN_UNITS === 0;
  if (!dripShape && !lumpShape) return false;
  if (e.cancelledAt && Number(e.cancelledAt) > 0) return false;
  return true;
}

export function totalLocked(e) {
  return e.cliffUnlockAmount + e.amountPerPeriod * e.numberOfPeriod;
}

export function remainingUnits(e) {
  return Math.max(0, totalLocked(e) - e.totalClaimedAmount);
}

export function claimableUnits(e, now = nowSec()) {
  if (e.cancelledAt && e.cancelledAt > 0) return 0;
  if (now < e.cliffTime) return 0;
  const freq = e.frequency || 0;
  let periods = 0;
  if (freq > 0) periods = Math.floor((now - e.cliffTime) / freq);
  periods = Math.min(e.numberOfPeriod, Math.max(0, periods));
  const unlocked = e.cliffUnlockAmount + periods * e.amountPerPeriod;
  return Math.max(0, unlocked - e.totalClaimedAmount);
}

let rpcIndex = 0;
let connection = null;

export function getConnection(commitment = "confirmed") {
  if (!connection) connection = new Connection(RPCS[rpcIndex], commitment);
  return connection;
}

export async function rpc(method, params, { attempts = 3 } = {}) {
  let last;
  for (let i = 0; i < attempts; i++) {
    const url = RPCS[(rpcIndex + i) % RPCS.length];
    try {
      const r = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      if (r.status === 429) { last = new Error("429"); continue; }
      const j = await r.json();
      if (j.error) { last = new Error(j.error.message || "rpc"); continue; }
      rpcIndex = (rpcIndex + i) % RPCS.length;
      connection = new Connection(url, "confirmed");
      return j.result;
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error("rpc");
}

export async function fetchCoinJarEscrows() {
  const mint = mintPk().toBase58 ? mintPk() : mintPk();
  const result = await rpc("getProgramAccounts", [
    PROGRAM_ID,
    {
      encoding: "base64",
      filters: [
        { dataSize: ESCROW_SIZE },
        { memcmp: { offset: MINT_OFFSET, bytes: MINT } },
      ],
      commitment: "confirmed",
    },
  ]);
  const list = [];
  for (const row of result || []) {
    const raw = Uint8Array.from(atob(row.account.data[0]), (c) => c.charCodeAt(0));
    const e = decodeEscrow(raw, row.pubkey);
    if (isCoinJarEscrow(e)) list.push(e);
  }
  return list;
}

export async function fetchTokenBalance(owner) {
  // Prefer getAccountInfo on the ATA. Indexed token-account scans are often blocked on public RPCs.
  const ata = ataAddress(owner).toBase58();
  const res = await rpc("getAccountInfo", [ata, { encoding: "base64", commitment: "confirmed" }]);
  const val = res?.value;
  if (!val) return 0n;
  const raw = Uint8Array.from(atob(val.data[0]), (c) => c.charCodeAt(0));
  if (raw.length < 72) return 0n;
  const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
  return view.getBigUint64(64, true);
}

export async function fetchEscrowsByAddress(addresses) {
  const uniq = [...new Set((addresses || []).filter(Boolean))];
  const out = [];
  for (let i = 0; i < uniq.length; i += 100) {
    const chunk = uniq.slice(i, i + 100);
    const res = await rpc("getMultipleAccounts", [chunk, { encoding: "base64", commitment: "confirmed" }]);
    const values = res?.value || [];
    values.forEach((v, j) => {
      if (!v?.data?.[0]) return;
      const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
      const e = decodeEscrow(raw, chunk[j]);
      if (isCoinJarEscrow(e)) out.push(e);
    });
  }
  return out;
}

// Long-term $DKORN Jupiter Locks (not daily Coin Jar drips). Read-only.
export const LONG_LOCK_ESCROWS = [
  "ubsQ1M34RdLFwDgydiRRTctpvYKeYCF76weWk7QfUVa",
  "7G65aFzB7eK31GTuhieZArHXmw8PNf8HrSfEZE91D3RL",
  "9Y7mbo36s8KXEE5sfZriHbAcye54364GBwAZTn3Y31bh",
  "5UF9En4LtRkGSeDFVdMWjGDnjaHhGKYh5jpUSWRs8Aiv",
  "C1UmdjhMgoBL7No8CvbinBuUckjWiBXHMp5qG5ZvaZqr",
];

export function finalUnlockTime(e) {
  return e.numberOfPeriod > 0 ? e.cliffTime + e.frequency * e.numberOfPeriod : e.cliffTime;
}

export function nextUnlockTime(e, now = nowSec()) {
  if (e.cancelledAt && e.cancelledAt > 0) return null;
  const final = finalUnlockTime(e);
  if (now >= final) return null;
  if (now < e.cliffTime) return e.cliffTime;
  if (!e.numberOfPeriod || !e.frequency) return final;
  const n = Math.floor((now - e.cliffTime) / e.frequency) + 1;
  return Math.min(final, e.cliffTime + n * e.frequency);
}

export function lockYears(e) {
  const start = e.vestingStartTime || e.cliffTime;
  return Math.round((finalUnlockTime(e) - start) / 31_536_000);
}

export async function fetchLongLocks(addresses = LONG_LOCK_ESCROWS) {
  const uniq = [...new Set((addresses || []).filter(Boolean))];
  const out = [];
  for (let i = 0; i < uniq.length; i += 100) {
    const chunk = uniq.slice(i, i + 100);
    const res = await rpc("getMultipleAccounts", [chunk, { encoding: "base64", commitment: "confirmed" }]);
    const values = res?.value || [];
    values.forEach((v, j) => {
      if (!v?.data?.[0]) return;
      const raw = Uint8Array.from(atob(v.data[0]), (c) => c.charCodeAt(0));
      const e = decodeEscrow(raw, chunk[j]);
      if (!e || e.mint !== MINT) return;
      if (e.cancelledAt && Number(e.cancelledAt) > 0) return;
      if (isCoinJarEscrow(e)) return;
      out.push(e);
    });
  }
  out.sort((a, b) => finalUnlockTime(a) - finalUnlockTime(b));
  return out;
}

export function aggregatePlayers(escrows, { names = {}, now = nowSec() } = {}) {
  const by = new Map();
  for (const e of escrows) {
    const id = e.recipient;
    if (!by.has(id)) {
      by.set(id, {
        address: id,
        name: names[id] || null,
        deposits: [],
        remaining: 0,
        deposited: 0,
        claimed: 0,
        claimable: 0,
        lastDepositDay: -1,
        lastDepositTime: 0,
        escrows: [],
      });
    }
    const p = by.get(id);
    p.escrows.push(e);
    const locked = totalLocked(e);
    p.deposited += locked;
    p.remaining += remainingUnits(e);
    p.claimed += e.totalClaimedAmount;
    p.claimable += claimableUnits(e, now);
    p.deposits.push(e.vestingStartTime);
    if (e.vestingStartTime > p.lastDepositTime) {
      p.lastDepositTime = e.vestingStartTime;
      p.lastDepositDay = dayIndex(e.vestingStartTime);
    }
  }
  const players = [];
  for (const p of by.values()) {
    p.deposits.sort((a, b) => a - b);
    const days = [...new Set(p.deposits.map(dayIndex))].sort((a, b) => a - b);
    let best = 0, curRun = 0, prev = null;
    for (const d of days) {
      if (prev != null && d === prev + 1) curRun += 1;
      else curRun = 1;
      if (curRun > best) best = curRun;
      prev = d;
    }
    const today = dayIndex(now);
    const last = days.length ? days[days.length - 1] : -1;
    const live = last === today || last === today - 1 ? (function () {
      // current streak ending at last drop day
      let run = 0;
      for (let i = days.length - 1; i >= 0; i--) {
        if (days[i] === last - run) run++;
        else break;
      }
      return last === today || last === today - 1 ? run : 0;
    })() : 0;
    const inJarUnits = Math.min(p.remaining, JAR_CAP * COIN_UNITS);
    const depositedCapped = Math.min(p.deposited, JAR_CAP * COIN_UNITS);
    players.push({
      address: p.address,
      name: p.name,
      inJar: unitsToCoins(inJarUnits),
      inJarUnits,
      depositedCoins: unitsToCoins(depositedCapped),
      depositedUnitsCapped: depositedCapped,
      claimableCoins: unitsToCoins(p.claimable),
      claimableUnits: p.claimable,
      streak: live,
      best,
      lastDepositDay: p.lastDepositDay,
      lastDepositTime: p.lastDepositTime,
      droppedToday: p.lastDepositDay === today,
      escrows: p.escrows,
    });
  }
  return players;
}

export function townFromPlayers(players) {
  const total = players.reduce((n, p) => n + p.depositedCoins, 0);
  const fills = Math.floor(total / 1000);
  const into = total % 1000;
  const unlocked = Math.min(LOOKS_LEN(), 1 + fills); // Clear Glass + one per fill
  return { total, fills, into, fillSize: 1000, unlockedLooks: unlocked };
}

function LOOKS_LEN() { return 5; }

export function buildClaimPlan({ owner, escrow, maxCoins = 1 }) {
  const ownerPk = pk(owner);
  const escrowPk = pk(escrow.address || escrow);
  const escrowToken = ataAddress(escrowPk, mintPk(), token22(), true);
  const recipientToken = ataAddress(ownerPk);
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT_CLAIM }),
    ComputeBudgetProgram.setComputeUnitPrice({ microLamports: CU_PRICE }),
    createAtaIdempotentIx({ payer: ownerPk, ata: recipientToken, owner: ownerPk }),
    claimV2Ix({
      escrow: escrowPk,
      escrowToken,
      recipient: ownerPk,
      recipientToken,
      maxAmount: coinUnits(maxCoins),
    }),
  ];
  return { ixs, escrowToken, recipientToken };
}

export async function compileAndPartialSign({ payer, ixs, extraSigners = [] }) {
  const conn = getConnection();
  const { blockhash, lastValidBlockHeight } = await conn.getLatestBlockhash("confirmed");
  const msg = new TransactionMessage({
    payerKey: pk(payer),
    recentBlockhash: blockhash,
    instructions: ixs,
  }).compileToV0Message();
  const tx = new VersionedTransaction(msg);
  if (extraSigners.length) tx.sign(extraSigners);
  return { tx, blockhash, lastValidBlockHeight };
}

export function serializeTx(tx) {
  return Buffer.from(tx.serialize()).toString("base64");
}

export async function simulateB64(b64) {
  return rpc("simulateTransaction", [
    b64,
    {
      encoding: "base64",
      sigVerify: false,
      replaceRecentBlockhash: true,
      innerInstructions: true,
      commitment: "confirmed",
    },
  ]);
}

export async function sendSigned(txOrSigned) {
  const conn = getConnection();
  const raw = txOrSigned.serialize ? txOrSigned.serialize() : txOrSigned;
  const sig = await conn.sendRawTransaction(raw, { skipPreflight: false, preflightCommitment: "confirmed" });
  return sig;
}

export async function confirmSig(sig, lastValidBlockHeight) {
  const conn = getConnection();
  const bh = await conn.getLatestBlockhash("confirmed");
  return conn.confirmTransaction({
    signature: sig,
    blockhash: bh.blockhash,
    lastValidBlockHeight: lastValidBlockHeight || bh.lastValidBlockHeight,
  }, "confirmed");
}

export { PublicKey, Keypair, VersionedTransaction, Connection };
