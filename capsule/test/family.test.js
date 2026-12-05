import assert from "node:assert/strict";
import test from "node:test";
import { Keypair } from "@solana/web3.js";
import * as multisig from "@sqds/multisig";
import {
  SQUADS_CREATE_V2_DISC,
  assembleMembers,
  assertThreshold,
  defaultThreshold,
  deriveFamily,
} from "../src/family.js";
import { SQUADS_PROGRAM_ID } from "../src/config.js";

test("family wallet is a Squads v4 multisig and vault index 0", () => {
  const creator = Keypair.generate();
  const kin = Keypair.generate();
  const extra = Keypair.generate();
  const createKey = Keypair.generate();
  const members = assembleMembers(creator.publicKey.toBase58(), [
    kin.publicKey.toBase58(),
    extra.publicKey.toBase58(),
  ]);
  const threshold = assertThreshold(2, members.length);
  assert.equal(defaultThreshold(3), 2);
  const built = deriveFamily({
    createKey,
    members,
    threshold,
    treasury: Keypair.generate().publicKey,
    creator: creator.publicKey,
  });
  assert.equal(built.ix.programId.toBase58(), SQUADS_PROGRAM_ID);
  assert.equal(multisig.PROGRAM_ID.toBase58(), SQUADS_PROGRAM_ID);
  assert.deepEqual([...built.ix.data.subarray(0, 8)], SQUADS_CREATE_V2_DISC);
  const [multisigPda] = multisig.getMultisigPda({ createKey: createKey.publicKey });
  const [vault] = multisig.getVaultPda({ multisigPda, index: 0 });
  assert.equal(built.multisigPda.toBase58(), multisigPda.toBase58());
  assert.equal(built.vaultPda.toBase58(), vault.toBase58());
  const names = ["programConfig", "treasury", "multisig", "createKey", "creator", "systemProgram"];
  assert.equal(built.ix.keys.length, names.length);
  assert.equal(built.ix.keys[2].pubkey.toBase58(), multisigPda.toBase58());
  assert.equal(built.ix.keys[3].isSigner, true);
  assert.equal(built.ix.keys[3].pubkey.toBase58(), createKey.publicKey.toBase58());
  assert.equal(built.ix.keys[4].isSigner, true);
  assert.equal(built.ix.keys[4].isWritable, true);
  assert.equal(built.ix.keys[5].pubkey.toBase58(), "11111111111111111111111111111111");
  assert.throws(() => assembleMembers(creator.publicKey.toBase58(), [creator.publicKey.toBase58()]));
  assert.throws(() => assembleMembers(creator.publicKey.toBase58(), []));
  assert.throws(() => assertThreshold(4, 3));
  assert.throws(() => assembleMembers(creator.publicKey.toBase58(), ["not-an-address"]));
});
