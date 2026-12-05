// Local checks for the burn builder. No network, no signatures.
import { TOKEN_2022_PROGRAM_ID } from "@solana/spl-token";
import {
  MINT, DECIMALS, FIXED_SUPPLY_RAW, TOKEN_2022_PROGRAM_ID as TOKEN_STR,
} from "./config.js";
import {
  buildBurnIxs, parseAmount, formatRaw, burnsFromTx, topFeeders, ownerAta,
} from "./burn.js";

const CREATOR = "631dUrPhrXGXJJ38BQGubuCuj5s18HnpxssH8c1D8Q8C";
const ATA = "6fDf9yxDimtF6kabfnwrk2wUDH7bqTZby813Yddgufz4";
let failed = 0;
function check(name, cond) {
  if (!cond) { failed++; console.error("FAIL", name); }
  else console.log("ok", name);
}

check("ata", ownerAta(CREATOR).toBase58() === ATA);
check("mint program string", TOKEN_2022_PROGRAM_ID.toBase58() === TOKEN_STR);

const one = parseAmount("0.000001");
check("parse dust", one.ok && one.raw === 1n);
const whole = parseAmount("1,000");
check("parse commas", whole.ok && whole.raw === 1_000_000_000n);
check("parse dot", parseAmount(".5").raw === 500_000n);
check("parse trailing dot", parseAmount("1.").raw === 1_000_000n);
check("reject extra decimals", parseAmount("1.0000001").error === "decimals");
check("reject zero", parseAmount("0").ok === false);
check("reject sci", parseAmount("1e6").ok === false);
check("reject negative", parseAmount("-2").ok === false);
check("format whole", formatRaw(1_000_000n) === "1");
check("format frac", formatRaw(1_500_000n) === "1.5");
check("format dust", formatRaw(1n) === "0.000001");
check("format billion", formatRaw(FIXED_SUPPLY_RAW) === "1,000,000,000");

const ixs = buildBurnIxs(CREATOR, ATA, 1n);
check("three ixs", ixs.length === 3);
const programs = ixs.map((ix) => ix.programId.toBase58());
check("only budget + token-2022", programs[0] === "ComputeBudget111111111111111111111111111111"
  && programs[1] === "ComputeBudget111111111111111111111111111111"
  && programs[2] === TOKEN_STR);
const burn = ixs[2];
const data = Buffer.from(burn.data);
check("burnChecked opcode", data[0] === 15 && data.length === 10);
check("amount le", data.readBigUInt64LE(1) === 1n);
check("decimals", data[9] === DECIMALS);
const keys = burn.keys.map((k) => k.pubkey.toBase58());
check("accounts are source, mint, owner", keys.join("|") === [ATA, MINT, CREATOR].join("|"));
check("source writable", burn.keys[0].isWritable && !burn.keys[0].isSigner);
check("mint writable", burn.keys[1].isWritable && !burn.keys[1].isSigner);
check("owner signer", burn.keys[2].isSigner && !burn.keys[2].isWritable);
check("no system program", !programs.includes("11111111111111111111111111111111"));

const big = buildBurnIxs(CREATOR, ATA, 1_000n * 1_000_000n);
check("crate amount", Buffer.from(big[2].data).readBigUInt64LE(1) === 1_000_000_000n);

let threw = false;
try { buildBurnIxs(CREATOR, ATA, 0n); } catch { threw = true; }
check("reject zero raw", threw);

const sig = "BurnSig111";
const tx = {
  blockTime: 1_700_000_000,
  meta: {
    err: null,
    innerInstructions: [{ instructions: [{ parsed: { type: "burnChecked", info: {
      mint: MINT, authority: CREATOR, account: ATA,
      tokenAmount: { amount: "2500000", decimals: 6 },
    } } }] }],
  },
  transaction: { message: { instructions: [
    { parsed: { type: "transferChecked", info: { mint: MINT, tokenAmount: { amount: "9" } } } },
    { parsed: { type: "burn", info: { mint: "NotTheMint", amount: "5", authority: "someone" } } },
    { parsed: { type: "burn", info: { mint: MINT, amount: "1000000", authority: "Feed1111111111111111111111111111111111111", account: ATA } } },
  ] } },
};
const burns = burnsFromTx(tx, sig);
check("two real burns", burns.length === 2);
check("skips transfer and other mint", burns.every((b) => b.raw === 2_500_000n || b.raw === 1_000_000n));
check("failed tx ignored", burnsFromTx({ meta: { err: { InstructionError: [] } }, transaction: tx.transaction }, sig).length === 0);
const board = topFeeders(burns);
check("top feeder sums", board[0].raw >= board[board.length - 1].raw);

if (failed) {
  console.error(failed + " failed");
  process.exit(1);
}
console.log("selfcheck passed");
