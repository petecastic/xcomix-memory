// Jupiter Lock V2 encoding.
// Layout checked against idl/locker-fragment.json, which was taken from the
// locker IDL (program LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn) shipped in
// github.com/jup-ag/jup-lock-starter. github.com/jup-ag/jup-lock itself
// returned 404 on 5 Dec 2026. The same bytes were simulated against the live
// mainnet program (CreateVestingEscrowV2 + CreateVestingEscrowMetadata) and
// the program accepted them. Nothing was sent.
//
// Single cliff: cliff_time = unlock unix time, cliff_unlock_amount = the whole
// amount, amount_per_period = 0, number_of_period = 0, frequency = 1
// (frequency 0 is rejected, IDL error 6001). cancel_mode 0 and
// update_recipient_mode 0 mean nobody can cancel or redirect.
// Live escrows of this mint already use that shape.

import {
  ComputeBudgetProgram,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
} from "@solana/web3.js";
import {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  CANCEL_MODE_NONE,
  CLAIM_V2_DISC,
  CREATE_VESTING_ESCROW_METADATA_DISC,
  CREATE_VESTING_ESCROW_V2_DISC,
  CU_LIMIT_CLAIM,
  CU_LIMIT_CREATE,
  DESCRIPTION,
  ESCROW_SIZE,
  LOCK_PROGRAM_ID,
  MEMO_PROGRAM_ID,
  MINT,
  SINGLE_CLIFF_FREQUENCY,
  TOKEN_2022_PROGRAM_ID,
  UPDATE_RECIPIENT_MODE_NONE,
  VESTING_ESCROW_DISC,
  VESTING_ESCROW_METADATA_DISC,
} from "./config.js";
import { borshString, bytesEq, concatBytes, readU64, u64le } from "./bytes.js";

const text = (s) => new TextEncoder().encode(s);

export const CREATE_V2_ACCOUNT_NAMES = [
  "base",
  "escrow",
  "token_mint",
  "escrow_token",
  "sender",
  "sender_token",
  "recipient",
  "token_program",
  "system_program",
  "event_authority",
  "program",
];

export const CLAIM_V2_ACCOUNT_NAMES = [
  "escrow",
  "token_mint",
  "escrow_token",
  "recipient",
  "recipient_token",
  "memo_program",
  "token_program",
  "event_authority",
  "program",
];

export const METADATA_ACCOUNT_NAMES = [
  "escrow",
  "creator",
  "escrow_metadata",
  "payer",
  "system_program",
];

function pk(x) {
  return x instanceof PublicKey ? x : new PublicKey(x);
}

export const lockProgram = () => pk(LOCK_PROGRAM_ID);
export const mintPk = () => pk(MINT);
export const token2022 = () => pk(TOKEN_2022_PROGRAM_ID);
export const ataProgram = () => pk(ASSOCIATED_TOKEN_PROGRAM_ID);
export const memoProgram = () => pk(MEMO_PROGRAM_ID);

export function escrowPda(base) {
  return PublicKey.findProgramAddressSync(
    [text("escrow"), pk(base).toBuffer()],
    lockProgram(),
  );
}

export function eventAuthority() {
  return PublicKey.findProgramAddressSync([text("__event_authority")], lockProgram())[0];
}

export function metadataPda(escrow) {
  return PublicKey.findProgramAddressSync(
    [text("escrow_metadata"), pk(escrow).toBuffer()],
    lockProgram(),
  )[0];
}

export function ataAddress(owner, mint = mintPk(), tokenProgram = token2022()) {
  return PublicKey.findProgramAddressSync(
    [pk(owner).toBuffer(), pk(tokenProgram).toBuffer(), pk(mint).toBuffer()],
    ataProgram(),
  )[0];
}

export function createAtaIdempotentIx({ payer, ata, owner, mint = mintPk(), tokenProgram = token2022() }) {
  return new TransactionInstruction({
    programId: ataProgram(),
    keys: [
      { pubkey: pk(payer), isSigner: true, isWritable: true },
      { pubkey: pk(ata), isSigner: false, isWritable: true },
      { pubkey: pk(owner), isSigner: false, isWritable: false },
      { pubkey: pk(mint), isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: pk(tokenProgram), isSigner: false, isWritable: false },
    ],
    data: Uint8Array.from([1]),
  });
}

export function createVestingEscrowV2Data({ start, cliff, amount }) {
  return concatBytes([
    Uint8Array.from(CREATE_VESTING_ESCROW_V2_DISC),
    u64le(start),
    u64le(cliff),
    u64le(SINGLE_CLIFF_FREQUENCY),
    u64le(amount),
    u64le(0),
    u64le(0),
    Uint8Array.from([UPDATE_RECIPIENT_MODE_NONE, CANCEL_MODE_NONE, 0]),
  ]);
}

export function createVestingEscrowV2Ix({ base, sender, recipient, start, cliff, amount, mint = mintPk() }) {
  const basePk = pk(base);
  const senderPk = pk(sender);
  const [escrow] = escrowPda(basePk);
  const escrowToken = ataAddress(escrow, mint, token2022());
  const senderToken = ataAddress(senderPk, mint, token2022());
  const data = createVestingEscrowV2Data({ start, cliff, amount });
  const keys = [
    { pubkey: basePk, isSigner: true, isWritable: true },
    { pubkey: escrow, isSigner: false, isWritable: true },
    { pubkey: pk(mint), isSigner: false, isWritable: false },
    { pubkey: escrowToken, isSigner: false, isWritable: true },
    { pubkey: senderPk, isSigner: true, isWritable: true },
    { pubkey: senderToken, isSigner: false, isWritable: true },
    { pubkey: pk(recipient), isSigner: false, isWritable: false },
    { pubkey: token2022(), isSigner: false, isWritable: false },
    { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    { pubkey: eventAuthority(), isSigner: false, isWritable: false },
    { pubkey: lockProgram(), isSigner: false, isWritable: false },
  ];
  return new TransactionInstruction({ programId: lockProgram(), keys, data });
}

export function metadataData(name, description = DESCRIPTION) {
  return concatBytes([
    Uint8Array.from(CREATE_VESTING_ESCROW_METADATA_DISC),
    borshString(name),
    borshString(description),
    borshString(""),
    borshString(""),
  ]);
}

export function metadataAccountLength(name, description = DESCRIPTION) {
  const str = (s) => 4 + new TextEncoder().encode(s).length;
  return 8 + 32 + str(name) + str(description) + str("") + str("");
}

export function createMetadataIx({ escrow, creator, name, description = DESCRIPTION }) {
  const escrowPk = pk(escrow);
  const creatorPk = pk(creator);
  return new TransactionInstruction({
    programId: lockProgram(),
    keys: [
      { pubkey: escrowPk, isSigner: false, isWritable: true },
      { pubkey: creatorPk, isSigner: true, isWritable: false },
      { pubkey: metadataPda(escrowPk), isSigner: false, isWritable: true },
      { pubkey: creatorPk, isSigner: true, isWritable: true },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: metadataData(name, description),
  });
}

export function claimV2Ix({ escrow, recipient, amount, mint = mintPk() }) {
  const escrowPk = pk(escrow);
  const recipientPk = pk(recipient);
  const data = concatBytes([
    Uint8Array.from(CLAIM_V2_DISC),
    u64le(amount),
    Uint8Array.from([0]),
  ]);
  return new TransactionInstruction({
    programId: lockProgram(),
    keys: [
      { pubkey: escrowPk, isSigner: false, isWritable: true },
      { pubkey: pk(mint), isSigner: false, isWritable: false },
      { pubkey: ataAddress(escrowPk, mint, token2022()), isSigner: false, isWritable: true },
      { pubkey: recipientPk, isSigner: true, isWritable: true },
      { pubkey: ataAddress(recipientPk, mint, token2022()), isSigner: false, isWritable: true },
      { pubkey: memoProgram(), isSigner: false, isWritable: false },
      { pubkey: token2022(), isSigner: false, isWritable: false },
      { pubkey: eventAuthority(), isSigner: false, isWritable: false },
      { pubkey: lockProgram(), isSigner: false, isWritable: false },
    ],
    data,
  });
}

export function decodeEscrow(data, address) {
  const raw = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (raw.length < ESCROW_SIZE) return null;
  if (!bytesEq(raw.subarray(0, 8), Uint8Array.from(VESTING_ESCROW_DISC))) return null;
  const at = (o) => new PublicKey(raw.subarray(o, o + 32)).toBase58();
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
    cliffTime: readU64(raw, 144),
    frequency: readU64(raw, 152),
    cliffUnlockAmount: readU64(raw, 160),
    amountPerPeriod: readU64(raw, 168),
    numberOfPeriod: readU64(raw, 176),
    totalClaimedAmount: readU64(raw, 184),
    vestingStartTime: readU64(raw, 192),
    cancelledAt: readU64(raw, 200),
  };
}

function readBorshString(raw, offset) {
  if (offset + 4 > raw.length) return null;
  const len = new DataView(raw.buffer, raw.byteOffset + offset, 4).getUint32(0, true);
  const start = offset + 4;
  if (start + len > raw.length) return null;
  return {
    text: new TextDecoder().decode(raw.subarray(start, start + len)),
    next: start + len,
  };
}

export function decodeMetadata(data) {
  const raw = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (raw.length < 8 + 32) return null;
  if (!bytesEq(raw.subarray(0, 8), Uint8Array.from(VESTING_ESCROW_METADATA_DISC))) return null;
  let o = 8;
  const escrow = new PublicKey(raw.subarray(o, o + 32)).toBase58();
  o += 32;
  const name = readBorshString(raw, o);
  if (!name) return { escrow, name: "" };
  const description = readBorshString(raw, name.next);
  return { escrow, name: name.text, description: description ? description.text : "" };
}

export function totalLocked(e) {
  return e.cliffUnlockAmount + e.amountPerPeriod * e.numberOfPeriod;
}

export function claimableUnits(e, nowSec = BigInt(Math.floor(Date.now() / 1000))) {
  const now = BigInt(nowSec);
  if (e.cancelledAt > 0n) return 0n;
  if (now < e.cliffTime) return 0n;
  let periods = 0n;
  if (e.frequency > 0n) periods = (now - e.cliffTime) / e.frequency;
  if (periods < 0n) periods = 0n;
  if (periods > e.numberOfPeriod) periods = e.numberOfPeriod;
  const unlocked = e.cliffUnlockAmount + periods * e.amountPerPeriod;
  const left = unlocked - e.totalClaimedAmount;
  return left > 0n ? left : 0n;
}

export function buildCapsuleIxs({ payer, recipient, amount, cliff, title, base }) {
  const payerPk = pk(payer);
  const basePk = pk(base);
  const [escrow] = escrowPda(basePk);
  const mint = mintPk();
  const escrowToken = ataAddress(escrow, mint, token2022());
  const senderToken = ataAddress(payerPk, mint, token2022());
  const start = BigInt(Math.floor(Date.now() / 1000));
  const cliffBig = BigInt(cliff);
  if (start > cliffBig) {
    const err = new Error("The unlock has to be after the moment this is built.");
    err.code = "TOO_SOON";
    throw err;
  }
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT_CREATE }),
    createAtaIdempotentIx({ payer: payerPk, ata: senderToken, owner: payerPk }),
    createAtaIdempotentIx({ payer: payerPk, ata: escrowToken, owner: escrow }),
    createVestingEscrowV2Ix({
      base: basePk,
      sender: payerPk,
      recipient,
      start,
      cliff: cliffBig,
      amount,
    }),
    createMetadataIx({ escrow, creator: payerPk, name: title }),
  ];
  return { ixs, escrow, escrowToken, senderToken, start, cliff: cliffBig, metadata: metadataPda(escrow) };
}

export function buildClaimIxs({ recipient, escrow, amount }) {
  const recipientPk = pk(recipient);
  const mint = mintPk();
  const recipientToken = ataAddress(recipientPk, mint, token2022());
  const ixs = [
    ComputeBudgetProgram.setComputeUnitLimit({ units: CU_LIMIT_CLAIM }),
    createAtaIdempotentIx({ payer: recipientPk, ata: recipientToken, owner: recipientPk }),
    claimV2Ix({ escrow, recipient: recipientPk, amount, mint }),
  ];
  return { ixs, recipientToken };
}

export async function compileTx({ connection, payer, ixs }) {
  const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash("confirmed");
  const message = new TransactionMessage({
    payerKey: pk(payer),
    recentBlockhash: blockhash,
    instructions: ixs,
  }).compileToV0Message();
  const tx = new VersionedTransaction(message);
  return { tx, blockhash, lastValidBlockHeight, message };
}

export function summarizeInstructions(ixs) {
  return ixs.map((ix) => ({
    programId: ix.programId.toBase58(),
    dataHex: Buffer.from(ix.data).toString("hex"),
    keys: ix.keys.map((k) => ({
      pubkey: k.pubkey.toBase58(),
      signer: k.isSigner,
      writable: k.isWritable,
    })),
  }));
}
