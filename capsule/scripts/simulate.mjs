// Read-only mainnet simulation of the exact instructions this page builds.
// Nothing is signed by HOLDER and nothing is sent.
// Usage: HOLDER=<pubkey with $DKORN and a little SOL> npm run simulate

import { Keypair, PublicKey } from "@solana/web3.js";
import { buildCapsuleIxs, compileTx } from "../src/lock.js";
import { assembleMembers, deriveFamily, quoteFamily } from "../src/family.js";
import { getConnection } from "../src/rpc.js";

const holder = process.env.HOLDER;
if (!holder) {
  console.error("Set HOLDER to a pubkey that holds a little $DKORN and SOL. Nothing is sent.");
  process.exit(1);
}

const connection = getConnection("https://solana-rpc.publicnode.com");
const payer = new PublicKey(holder);
const base = Keypair.generate();
const offCurve = Keypair.generate();
const [vaultLike] = PublicKey.findProgramAddressSync(
  [Buffer.from("capsule-sim"), offCurve.publicKey.toBuffer()],
  new PublicKey("11111111111111111111111111111111"),
);

const plan = buildCapsuleIxs({
  payer,
  recipient: vaultLike,
  amount: 1_000_000n,
  cliff: BigInt(Math.floor(Date.now() / 1000) + 600),
  title: "Practice capsule",
  base: base.publicKey,
});
const built = await compileTx({ connection, payer, ixs: plan.ixs });
built.tx.sign([base]);
const sim = await connection.simulateTransaction(built.tx, {
  sigVerify: false,
  replaceRecentBlockhash: true,
});
const logs = sim.value.logs || [];
console.log("lock err", sim.value.err);
console.log(logs.filter((l) => l.includes("Instruction:")).join("\n"));
if (sim.value.err) process.exit(1);
if (!logs.some((l) => l.includes("Instruction: CreateVestingEscrowV2"))) process.exit(1);
if (!logs.some((l) => l.includes("Instruction: CreateVestingEscrowMetadata"))) process.exit(1);

const createKey = Keypair.generate();
const kin = Keypair.generate().publicKey;
const members = assembleMembers(payer.toBase58(), [kin.toBase58()]);
const quote = await quoteFamily(connection, {
  creator: payer,
  members,
  threshold: 2,
  createKey,
});
const builtFamily = await compileTx({ connection, payer, ixs: [quote.ix] });
builtFamily.tx.sign([createKey]);
const sim2 = await connection.simulateTransaction(builtFamily.tx, {
  sigVerify: false,
  replaceRecentBlockhash: true,
});
console.log("squads err", sim2.value.err);
console.log((sim2.value.logs || []).filter((l) => l.includes("Instruction:")).join("\n"));
console.log("vault", quote.vaultPda.toBase58());
console.log("creation fee", quote.creationFee.toString(), "rent", quote.rent.toString());
if (sim2.value.err) process.exit(1);
if (!(sim2.value.logs || []).some((l) => l.includes("Instruction: MultisigCreateV2"))) process.exit(1);
console.log("ok");
