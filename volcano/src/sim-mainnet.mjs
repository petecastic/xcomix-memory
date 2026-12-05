// Mainnet simulation of a Token-2022 burnChecked from the creator wallet.
// Uses the creator's public key only. sigVerify is false. Nothing is signed or broadcast.
import { VersionedTransaction } from "@solana/web3.js";
import { MINT, MAINNET_GENESIS, TOKEN_2022_PROGRAM_ID } from "./config.js";
import {
  assertMainnet, fetchHolding, fetchSol, fetchFed, buildBurnIxs, compile, simulate, ownerAta,
} from "./burn.js";

const CREATOR = "631dUrPhrXGXJJ38BQGubuCuj5s18HnpxssH8c1D8Q8C";

function accountsOf(tx) {
  const keys = tx.message.staticAccountKeys.map((k) => k.toBase58());
  return tx.message.compiledInstructions.map((ix) => ({
    program: keys[ix.programIdIndex],
    data: Buffer.from(ix.data).toString("hex"),
    accounts: ix.accountKeyIndexes.map((i) => keys[i]),
  }));
}

async function main() {
const hash = await assertMainnet();
if (hash !== MAINNET_GENESIS) throw new Error("not mainnet");
console.log("cluster", hash);

const before = await fetchFed();
console.log("supply", before.supply.toString(), "fed", before.fed.toString());

const holding = await fetchHolding(CREATOR);
const sol = await fetchSol(CREATOR);
console.log("creator ata", holding.address, "raw", holding.raw.toString(), "sol", sol.toString());
if (!holding.exists || holding.raw < 1n) throw new Error("creator token account is empty; cannot simulation-test a burn");
if (holding.address !== ownerAta(CREATOR).toBase58()) throw new Error("unexpected token account");

const amount = 1n; // 0.000001 $DKORN, the smallest unit. Simulation does not burn it.
const ixs = buildBurnIxs(CREATOR, holding.address, amount);
const { tx } = await compile(CREATOR, ixs);
if (!(tx instanceof VersionedTransaction)) throw new Error("expected a versioned tx");
const zeros = tx.signatures.every((s) => s.every((b) => b === 0));
if (!zeros) throw new Error("transaction was signed; this test must not sign");

const compiled = accountsOf(tx);
console.log("instructions", JSON.stringify(compiled, null, 2));
const burn = compiled.find((ix) => ix.program === TOKEN_2022_PROGRAM_ID);
if (!burn) throw new Error("missing token-2022 instruction");
if (!burn.data.startsWith("0f")) throw new Error("not burnChecked: " + burn.data);
if (burn.accounts.join("|") !== [holding.address, MINT, CREATOR].join("|")) {
  throw new Error("burn accounts are not source, mint, owner");
}
const allowed = new Set(["ComputeBudget111111111111111111111111111111", TOKEN_2022_PROGRAM_ID]);
if (compiled.some((ix) => !allowed.has(ix.program))) throw new Error("unexpected program in the feed");

const sim = await simulate(tx);
const logs = sim?.logs || [];
console.log("simulation err", JSON.stringify(sim?.err));
console.log("units", sim?.unitsConsumed);
console.log("logs\n" + logs.join("\n"));
if (!sim || sim.err) {
  console.error("simulation failed");
  process.exit(1);
}
if (!logs.some((line) => /BurnChecked/.test(line))) {
  console.error("program did not log BurnChecked");
  process.exit(1);
}

const after = await fetchFed();
if (after.supply !== before.supply) {
  console.error("supply changed during a simulation-only test");
  process.exit(1);
}
console.log("PASS mainnet simulation of burnChecked for 1 raw unit. Nothing was signed or sent. Supply unchanged.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
