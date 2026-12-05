import { Connection, PublicKey, TransactionMessage } from "@solana/web3.js";
import {
  CREATOR_OFFSET,
  DEFAULT_RPCS,
  ESCROW_SIZE,
  LOCK_PROGRAM_ID,
  MINT,
  MINT_OFFSET,
  RECIPIENT_OFFSET,
  TOKEN_ACCOUNT_SIZE,
  FALLBACK_RENT_ESCROW,
  FALLBACK_RENT_TOKEN,
} from "./config.js";
import { ataAddress, decodeEscrow, decodeMetadata, metadataAccountLength, metadataPda } from "./lock.js";
import { formatSol } from "./bytes.js";

let customRpc = "";
let rpcIndex = 0;

export function setCustomRpc(url) {
  customRpc = url || "";
  rpcIndex = 0;
}

export function getCustomRpc() {
  return customRpc;
}

export function normalizeRpc(input) {
  const s = String(input ?? "").trim();
  if (!s) return "";
  let url;
  try {
    url = new URL(s);
  } catch {
    const err = new Error("That RPC address is not a URL.");
    err.code = "BAD_RPC";
    throw err;
  }
  const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) {
    const err = new Error("Use an https RPC, or http://localhost for a local validator.");
    err.code = "BAD_RPC";
    throw err;
  }
  return url.toString();
}

export function isDevnet(url = customRpc) {
  return /devnet/i.test(String(url || ""));
}

export function rpcLabel(url) {
  if (!url) return DEFAULT_RPCS[0];
  try {
    const u = new URL(url);
    return u.host;
  } catch {
    return url;
  }
}

function candidates() {
  if (customRpc) return [customRpc];
  return DEFAULT_RPCS;
}

export function currentRpcUrl() {
  const list = candidates();
  return list[rpcIndex % list.length];
}

export function getConnection(url = currentRpcUrl()) {
  return new Connection(url, "confirmed");
}

async function tryEach(fn) {
  const list = candidates();
  let last;
  for (let i = 0; i < list.length; i++) {
    const url = list[(rpcIndex + i) % list.length];
    try {
      const connection = new Connection(url, "confirmed");
      const value = await fn(connection, url);
      rpcIndex = (rpcIndex + i) % list.length;
      return { connection, url, value };
    } catch (e) {
      last = e;
    }
  }
  throw last || new Error("Could not reach a Solana RPC.");
}

export async function withConnection(fn) {
  return tryEach(fn);
}

function b64ToBytes(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function fetchBalances(connection, owner) {
  const ownerPk = new PublicKey(owner);
  const sol = BigInt(await connection.getBalance(ownerPk, "confirmed"));
  const ata = ataAddress(ownerPk);
  const info = await connection.getAccountInfo(ata, "confirmed");
  let tokens = 0n;
  if (info?.data && info.data.length >= 72) {
    const raw = info.data instanceof Uint8Array ? info.data : new Uint8Array(info.data);
    const view = new DataView(raw.buffer, raw.byteOffset, raw.byteLength);
    tokens = view.getBigUint64(64, true);
  }
  return { sol, tokens, ata: ata.toBase58(), senderAtaExists: Boolean(info) };
}

async function scanCapsules(connection, owner) {
  const by = new Map();
  for (const offset of [CREATOR_OFFSET, RECIPIENT_OFFSET]) {
    const rows = await connection.getProgramAccounts(new PublicKey(LOCK_PROGRAM_ID), {
      commitment: "confirmed",
      filters: [
        { dataSize: ESCROW_SIZE },
        { memcmp: { offset: MINT_OFFSET, bytes: MINT } },
        { memcmp: { offset, bytes: owner } },
      ],
    });
    for (const row of rows) {
      const e = decodeEscrow(row.account.data, row.pubkey.toBase58());
      if (e && e.mint === MINT) by.set(e.address, e);
    }
  }
  return [...by.values()];
}

export async function fetchCapsulesFor(connection, owner) {
  // publicnode answers ordinary reads and rejects getProgramAccounts (Dec 2026).
  // Listing tries the cluster RPC that still serves filtered program accounts first.
  const urls = getCustomRpc()
    ? [connection.rpcEndpoint]
    : [DEFAULT_RPCS[1], DEFAULT_RPCS[0]];
  let scanError = null;
  for (const url of urls) {
    try {
      const conn = url === connection?.rpcEndpoint ? connection : new Connection(url, "confirmed");
      const escrows = await scanCapsules(conn, owner);
      return { escrows, scanError: null };
    } catch (e) {
      scanError = e;
    }
  }
  return { escrows: [], scanError };
}

export async function fetchEscrowsByAddress(connection, addresses) {
  const uniq = [...new Set((addresses || []).filter(Boolean))];
  const out = [];
  for (let i = 0; i < uniq.length; i += 100) {
    const chunk = uniq.slice(i, i + 100);
    const infos = await connection.getMultipleAccountsInfo(
      chunk.map((a) => new PublicKey(a)),
      "confirmed",
    );
    infos.forEach((info, j) => {
      if (!info?.data) return;
      const e = decodeEscrow(info.data, chunk[j]);
      if (e && e.mint === MINT) out.push(e);
    });
  }
  return out;
}

export async function fetchMetadataNames(connection, escrows) {
  const names = new Map();
  const pdas = escrows.map((e) => metadataPda(e.address));
  for (let i = 0; i < pdas.length; i += 100) {
    const slice = pdas.slice(i, i + 100);
    const infos = await connection.getMultipleAccountsInfo(slice, "confirmed");
    infos.forEach((info, j) => {
      if (!info?.data) return;
      const meta = decodeMetadata(info.data);
      if (meta?.name) names.set(escrows[i + j].address, meta.name);
    });
  }
  return names;
}

export async function quoteRent(connection, bytes, fallback) {
  try {
    return BigInt(await connection.getMinimumBalanceForRentExemption(bytes));
  } catch {
    return BigInt(fallback);
  }
}

export async function quoteCapsuleFees(connection, { payer, ixs, title, senderAtaExists }) {
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({
    payerKey: new PublicKey(payer),
    recentBlockhash: blockhash,
    instructions: ixs,
  }).compileToV0Message();
  let fee = 10_000n;
  try {
    const res = await connection.getFeeForMessage(message, "confirmed");
    if (res?.value != null) fee = BigInt(res.value);
  } catch {
    fee = 10_000n;
  }
  const rentEscrow = await quoteRent(connection, ESCROW_SIZE, FALLBACK_RENT_ESCROW);
  const rentToken = await quoteRent(connection, TOKEN_ACCOUNT_SIZE, FALLBACK_RENT_TOKEN);
  const rentMeta = await quoteRent(connection, metadataAccountLength(title), FALLBACK_RENT_TOKEN);
  const rentSender = senderAtaExists ? 0n : rentToken;
  const rentAccounts = rentEscrow + rentToken + rentMeta + rentSender;
  return {
    fee,
    rentEscrow,
    rentToken,
    rentMeta,
    rentSender,
    total: fee + rentAccounts,
    lines: [
      ["Network fee", `${formatSol(fee)} SOL`],
      ["Capsule account rent", `${formatSol(rentEscrow)} SOL`],
      ["Capsule token account rent", `${formatSol(rentToken)} SOL`],
      ["Title plate rent", `${formatSol(rentMeta)} SOL`],
      ["Your token account rent", rentSender === 0n ? "already there" : `${formatSol(rentSender)} SOL`],
    ],
  };
}

export function explainChainError(error) {
  const msg = String(error?.message || error || "");
  if (error?.code === "CANCELLED" || error?.code === 4001 || /reject|declin|denied|closed the prompt/i.test(msg)) {
    return "The wallet closed the prompt. Nothing was signed.";
  }
  if (/blockhash not found|block height exceeded|expired/i.test(msg)) {
    return "The network moved on before the signature landed. Nothing was sealed. Try again.";
  }
  if (/insufficient funds for rent|insufficient lamports/i.test(msg)) {
    return "This Phantom needs a little more SOL for the network fee and the new accounts.";
  }
  if (/insufficient funds|0x1\b|Error: insufficient/i.test(msg)) {
    return "The wallet does not hold enough $DKORN, or not enough SOL for the fee.";
  }
  if (/User rejected/i.test(msg)) return "The wallet closed the prompt. Nothing was signed.";
  if (/429|rate limit|too many|indexed requests|403/i.test(msg)) {
    return "This RPC will not list every capsule. Ones sealed in this browser still show here, and you can look an address up. A different RPC can be pasted under Network.";
  }
  if (/failed to get/i.test(msg) || /fetch/i.test(msg)) return "Could not reach the RPC. Check the address under Network, then try again.";
  const code = msg.match(/custom program error: 0x([0-9a-f]+)/i);
  if (code) {
    const n = parseInt(code[1], 16);
    if (n === 6001) return "The lock program rejected a zero frequency. This page sends 1. Try again.";
    if (n === 6009) return "The lock program wants the start at or before the unlock.";
    if (n === 6022) return "The amount has to be more than zero.";
  }
  const clean = msg.replace(/^Error:\s*/i, "").slice(0, 220);
  return clean || "That did not go through.";
}

export { b64ToBytes };
