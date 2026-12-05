// Squads v4 family wallet.
// Built with @sqds/multisig multisigCreateV2 (not the deprecated multisigCreate).
// Program id SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf.
// The vault the family shares is the index-0 vault PDA. It is an address, not
// an account, until someone sends to it. A mainnet simulation of this
// instruction succeeded on 5 Dec 2026. Nothing was sent.
// The creation fee is whatever ProgramConfig.multisigCreationFee says at the
// moment of the quote (it was 0 lamports that day). Rent is Multisig.byteSize
// for this member list, via the SDK, then getMinimumBalanceForRentExemption.

import * as multisig from "@sqds/multisig";
import { PublicKey, SystemProgram, TransactionMessage } from "@solana/web3.js";
import { MAX_MEMBERS, SQUADS_PROGRAM_ID } from "./config.js";

export const SQUADS_CREATE_V2_DISC = [50, 221, 199, 93, 40, 245, 139, 233];

function pk(x) {
  if (x instanceof PublicKey) return x;
  if (x?.publicKey) return x.publicKey;
  return new PublicKey(x);
}

export function parseAddress(text) {
  const s = String(text ?? "").trim();
  try {
    return new PublicKey(s).toBase58();
  } catch {
    const err = new Error("That is not a Solana address.");
    err.code = "BAD_ADDRESS";
    throw err;
  }
}

export function assembleMembers(creator, extras) {
  const all = [parseAddress(creator), ...extras.map(parseAddress)];
  const seen = new Set();
  for (const key of all) {
    if (seen.has(key)) {
      const err = new Error("Each family member can only be listed once.");
      err.code = "DUP_MEMBER";
      throw err;
    }
    seen.add(key);
  }
  if (all.length < 2) {
    const err = new Error("Add at least one other family Phantom.");
    err.code = "NEED_MEMBERS";
    throw err;
  }
  if (all.length > MAX_MEMBERS) {
    const err = new Error(`This cabinet holds up to ${MAX_MEMBERS} Phantoms.`);
    err.code = "TOO_MANY";
    throw err;
  }
  return all;
}

export function assertThreshold(threshold, count) {
  const t = Number(threshold);
  if (!Number.isInteger(t) || t < 1 || t > count) {
    const err = new Error(`The agreement count has to be a whole number from 1 to ${count}.`);
    err.code = "BAD_THRESHOLD";
    throw err;
  }
  return t;
}

export function defaultThreshold(count) {
  if (count < 2) return 1;
  return Math.min(2, count);
}

export function memberRecords(addresses) {
  return addresses.map((key) => ({
    key: pk(key),
    permissions: multisig.types.Permissions.all(),
  }));
}

export function deriveFamily({ createKey, members, threshold, treasury, creator }) {
  const createKeyPk = pk(createKey);
  const [multisigPda] = multisig.getMultisigPda({ createKey: createKeyPk });
  const [vaultPda, vaultBump] = multisig.getVaultPda({ multisigPda, index: 0 });
  const ix = multisig.instructions.multisigCreateV2({
    treasury: pk(treasury),
    creator: pk(creator),
    multisigPda,
    configAuthority: null,
    threshold,
    members: memberRecords(members),
    timeLock: 0,
    createKey: createKeyPk,
    rentCollector: null,
    memo: "X-COMIX family capsule",
  });
  if (ix.programId.toBase58() !== SQUADS_PROGRAM_ID) {
    throw new Error("Squads SDK returned an unexpected program id.");
  }
  return { multisigPda, vaultPda, vaultBump, ix, createKey: createKeyPk };
}

export function multisigRentArgs(members) {
  return {
    createKey: PublicKey.default,
    configAuthority: SystemProgram.programId,
    threshold: 1,
    timeLock: 0,
    transactionIndex: 0,
    staleTransactionIndex: 0,
    rentCollector: null,
    bump: 255,
    members: memberRecords(members),
  };
}

export async function quoteFamily(connection, { creator, members, threshold, createKey }) {
  const [configPda] = multisig.getProgramConfigPda({});
  const cfg = await multisig.accounts.ProgramConfig.fromAccountAddress(connection, configPda);
  const derived = deriveFamily({
    createKey,
    members,
    threshold,
    treasury: cfg.treasury,
    creator,
  });
  const byteSize = multisig.accounts.Multisig.byteSize(multisigRentArgs(members));
  const rent = await connection.getMinimumBalanceForRentExemption(byteSize);
  const { blockhash } = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({
    payerKey: pk(creator),
    recentBlockhash: blockhash,
    instructions: [derived.ix],
  }).compileToV0Message();
  const feeRes = await connection.getFeeForMessage(message, "confirmed");
  const fee = BigInt(feeRes?.value ?? 10_000);
  const creationFee = BigInt(cfg.multisigCreationFee.toString());
  return {
    ...derived,
    configPda,
    treasury: cfg.treasury,
    byteSize,
    rent: BigInt(rent),
    fee,
    creationFee,
    total: BigInt(rent) + fee + creationFee,
  };
}
