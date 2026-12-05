import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  CLAIM_V2_ACCOUNT_NAMES,
  CREATE_V2_ACCOUNT_NAMES,
  METADATA_ACCOUNT_NAMES,
  claimV2Ix,
  claimableUnits,
  createVestingEscrowV2Data,
  createVestingEscrowV2Ix,
  decodeEscrow,
  decodeMetadata,
  escrowPda,
  metadataAccountLength,
  metadataData,
} from "../src/lock.js";
import {
  CANCEL_MODE_NONE,
  CLAIM_V2_DISC,
  CREATE_VESTING_ESCROW_METADATA_DISC,
  CREATE_VESTING_ESCROW_V2_DISC,
  DESCRIPTION,
  ESCROW_SIZE,
  UPDATE_RECIPIENT_MODE_NONE,
  VESTING_ESCROW_DISC,
  VESTING_ESCROW_METADATA_DISC,
} from "../src/config.js";

const idl = JSON.parse(readFileSync(new URL("../idl/locker-fragment.json", import.meta.url), "utf8"));

test("create_vesting_escrow_v2 matches the IDL account order and byte layout", () => {
  const spec = idl.instructions.create_vesting_escrow_v2;
  assert.deepEqual(CREATE_V2_ACCOUNT_NAMES, spec.accounts);
  assert.deepEqual(CREATE_VESTING_ESCROW_V2_DISC, spec.discriminator);
  const base = Keypair.generate();
  const sender = Keypair.generate().publicKey;
  const recipient = Keypair.generate().publicKey;
  const ix = createVestingEscrowV2Ix({
    base: base.publicKey,
    sender,
    recipient,
    start: 1_700_000_000n,
    cliff: 1_800_000_000n,
    amount: 1_500_000n,
  });
  assert.equal(ix.programId.toBase58(), idl.address);
  assert.equal(ix.keys.length, spec.accounts.length);
  assert.equal(ix.keys[0].isSigner, true);
  assert.equal(ix.keys[4].isSigner, true);
  assert.equal(ix.keys[6].isSigner, false);
  assert.equal(ix.keys[6].pubkey.toBase58(), recipient.toBase58());
  const [escrow] = escrowPda(base.publicKey);
  assert.equal(ix.keys[1].pubkey.toBase58(), escrow.toBase58());
  const data = Buffer.from(ix.data);
  assert.equal(data.length, 59);
  assert.deepEqual([...data.subarray(0, 8)], spec.discriminator);
  assert.equal(data.readBigUInt64LE(8), 1_700_000_000n);
  assert.equal(data.readBigUInt64LE(16), 1_800_000_000n);
  assert.equal(data.readBigUInt64LE(24), 1n);
  assert.equal(data.readBigUInt64LE(32), 1_500_000n);
  assert.equal(data.readBigUInt64LE(40), 0n);
  assert.equal(data.readBigUInt64LE(48), 0n);
  assert.equal(data[56], UPDATE_RECIPIENT_MODE_NONE);
  assert.equal(data[57], CANCEL_MODE_NONE);
  assert.equal(data[58], 0);
  const again = createVestingEscrowV2Data({ start: 1n, cliff: 2n, amount: 3n });
  assert.equal(again.length, 59);
});

test("metadata and claim_v2 follow the IDL", () => {
  const meta = idl.instructions.create_vesting_escrow_metadata;
  const claim = idl.instructions.claim_v2;
  assert.deepEqual(METADATA_ACCOUNT_NAMES, meta.accounts);
  assert.deepEqual(CREATE_VESTING_ESCROW_METADATA_DISC, meta.discriminator);
  assert.deepEqual(CLAIM_V2_ACCOUNT_NAMES, claim.accounts);
  assert.deepEqual(CLAIM_V2_DISC, claim.discriminator);
  const raw = metadataData("For Jo");
  assert.deepEqual([...raw.subarray(0, 8)], meta.discriminator);
  const nameLen = new DataView(raw.buffer, raw.byteOffset + 8, 4).getUint32(0, true);
  assert.equal(nameLen, 6);
  assert.equal(new TextDecoder().decode(raw.subarray(12, 18)), "For Jo");
  assert.equal(metadataAccountLength("For Jo"), 8 + 32 + 4 + 6 + 4 + new TextEncoder().encode(DESCRIPTION).length + 4 + 4);
  const escrow = Keypair.generate().publicKey;
  const recipient = Keypair.generate().publicKey;
  const ix = claimV2Ix({ escrow, recipient, amount: 1_000_000n });
  assert.equal(ix.programId.toBase58(), idl.address);
  assert.equal(ix.keys[3].isSigner, true);
  assert.equal(Buffer.from(ix.data).readBigUInt64LE(8), 1_000_000n);
  assert.equal(ix.data[16], 0);
});

test("escrow decoder uses the IDL offsets and a single cliff unlocks in full", () => {
  const raw = new Uint8Array(ESCROW_SIZE);
  raw.set(VESTING_ESCROW_DISC, 0);
  const recipient = Keypair.generate().publicKey;
  const mint = new PublicKey("A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk");
  const creator = Keypair.generate().publicKey;
  const base = Keypair.generate().publicKey;
  raw.set(recipient.toBytes(), 8);
  raw.set(mint.toBytes(), 40);
  raw.set(creator.toBytes(), 72);
  raw.set(base.toBytes(), 104);
  raw[137] = 0;
  raw[138] = 0;
  const view = new DataView(raw.buffer);
  view.setBigUint64(144, 5_000n, true);
  view.setBigUint64(152, 1n, true);
  view.setBigUint64(160, 2_500_000n, true);
  view.setBigUint64(168, 0n, true);
  view.setBigUint64(176, 0n, true);
  view.setBigUint64(184, 0n, true);
  view.setBigUint64(192, 4_000n, true);
  view.setBigUint64(200, 0n, true);
  const e = decodeEscrow(raw, "escrow");
  for (const field of idl.vestingEscrow.fields) {
    assert.ok(field.name in {
      recipient: 1,
      token_mint: 1,
      creator: 1,
      base: 1,
      escrow_bump: 1,
      update_recipient_mode: 1,
      cancel_mode: 1,
      token_program_flag: 1,
      cliff_time: 1,
      frequency: 1,
      cliff_unlock_amount: 1,
      amount_per_period: 1,
      number_of_period: 1,
      total_claimed_amount: 1,
      vesting_start_time: 1,
      cancelled_at: 1,
    });
  }
  assert.equal(e.recipient, recipient.toBase58());
  assert.equal(e.mint, mint.toBase58());
  assert.equal(e.creator, creator.toBase58());
  assert.equal(e.cliffTime, 5_000n);
  assert.equal(e.cliffUnlockAmount, 2_500_000n);
  assert.equal(e.cancelMode, 0);
  assert.equal(claimableUnits(e, 4_999), 0n);
  assert.equal(claimableUnits(e, 5_000), 2_500_000n);
  e.cancelledAt = 1n;
  assert.equal(claimableUnits(e, 9_000), 0n);

  const meta = new Uint8Array(80);
  meta.set(VESTING_ESCROW_METADATA_DISC, 0);
  meta.set(recipient.toBytes(), 8);
  const name = new TextEncoder().encode("Hi");
  new DataView(meta.buffer).setUint32(40, name.length, true);
  meta.set(name, 44);
  const decoded = decodeMetadata(meta);
  assert.equal(decoded.name, "Hi");
  assert.equal(decoded.escrow, recipient.toBase58());
});
