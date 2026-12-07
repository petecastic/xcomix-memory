/* Throwaway devnet keys only. Creates an Auction House with a 0 shop fee,
   lists one test card, and buys it from a second throwaway wallet.
   Keys stay in memory and are not written. */
const fs = require("fs");
const path = require("path");
const {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  Transaction,
  sendAndConfirmTransaction,
} = require("@solana/web3.js");
const { getAccount } = require("@solana/spl-token");
const sol = require("./solana.cjs");

const RPC = process.env.SOLANA_DEVNET_RPC || "https://api.devnet.solana.com";
const PRICE = 10_000_000; // 0.01 SOL, a test amount, not a shop listing

async function airdrop(connection, pubkey) {
  for (const amount of [1.5, 1, 0.5]) {
    try {
      const sig = await connection.requestAirdrop(pubkey, amount * LAMPORTS_PER_SOL);
      await connection.confirmTransaction(sig, "confirmed");
      return;
    } catch (err) {
      console.log("airdrop retry", amount, err.message || err);
    }
  }
  throw new Error("devnet airdrop failed");
}

async function send(connection, ixs, signers) {
  const tx = new Transaction().add(...ixs);
  const before = await connection.getBalance(signers[0].publicKey);
  const sig = await sendAndConfirmTransaction(connection, tx, signers, { commitment: "confirmed" });
  const after = await connection.getBalance(signers[0].publicKey);
  return { sig, spent: before - after };
}

async function main() {
  const connection = new Connection(RPC, "confirmed");
  const seller = Keypair.generate();
  const buyer = Keypair.generate();
  const mint = Keypair.generate();
  console.log("seller", seller.publicKey.toBase58());
  console.log("buyer", buyer.publicKey.toBase58());
  await airdrop(connection, seller.publicKey);
  await airdrop(connection, buyer.publicKey);

  const sellerBeforeHouse = await connection.getBalance(seller.publicKey);
  const house = await sol.createHouseInstruction(seller);
  const houseSend = await send(connection, [house.ix], [seller]);
  const houseInfo = await connection.getAccountInfo(house.auctionHouse);
  const feeInfo = await connection.getAccountInfo(house.feeAccount);
  const treasuryInfo = await connection.getAccountInfo(house.treasury);
  console.log("house", house.auctionHouse.toBase58(), "sig", houseSend.sig);

  const rent = await connection.getMinimumBalanceForRentExemption(82);
  const minted = await sol.mintNftInstructions(seller, mint, "https://example.invalid/xcomix-test.json", rent);
  const mintSend = await send(connection, minted.ixs, [seller, mint]);
  console.log("mint", mint.publicKey.toBase58(), "sig", mintSend.sig);

  const sellerBeforeList = await connection.getBalance(seller.publicKey);
  const listed = await sol.sellInstruction(
    seller.publicKey,
    house.auctionHouse,
    seller.publicKey,
    mint.publicKey,
    minted.ata,
    PRICE
  );
  const listSend = await send(connection, [listed.ix], [seller]);
  const listSpent = sellerBeforeList - (await connection.getBalance(seller.publicKey));
  console.log("list", listSend.sig, "lamports", listSpent);

  const feeBefore = await connection.getBalance(house.feeAccount);
  const sellerBeforeBuy = await connection.getBalance(seller.publicKey);
  const buyerBefore = await connection.getBalance(buyer.publicKey);
  const listing = sol.listingFromParts({
    cluster: "devnet",
    mint: mint.publicKey.toBase58(),
    auctionHouse: house.auctionHouse.toBase58(),
    authority: seller.publicKey.toBase58(),
    seller: seller.publicKey.toBase58(),
    tokenAccount: minted.ata.toBase58(),
    priceLamports: PRICE,
    creators: [seller.publicKey.toBase58()],
  });
  const buy = await sol.buyInstructions(buyer.publicKey, listing);
  const buySend = await send(connection, buy.ixs, [buyer]);
  const owned = await getAccount(connection, buy.buyerAta);
  if (owned.owner.toBase58() !== buyer.publicKey.toBase58() || owned.amount !== 1n) {
    throw new Error("buyer did not receive the token");
  }
  const sellerAfter = await connection.getBalance(seller.publicKey);
  const creatorReceived = sellerAfter - sellerBeforeBuy;
  const feeAfter = await connection.getBalance(house.feeAccount);
  const buyerSpent = buyerBefore - (await connection.getBalance(buyer.publicKey));
  const report = {
    cluster: "devnet",
    houseSig: houseSend.sig,
    listSig: listSend.sig,
    buySig: buySend.sig,
    mint: mint.publicKey.toBase58(),
    auctionHouse: house.auctionHouse.toBase58(),
    houseDataBytes: houseInfo.data.length,
    houseRentLamports: houseInfo.lamports,
    feeAccountLamports: feeInfo.lamports,
    treasuryLamports: treasuryInfo.lamports,
    houseSetupLamports: sellerBeforeHouse - (await connection.getBalance(seller.publicKey)) + listSpent + (sellerAfter - sellerBeforeBuy),
    listLamports: listSpent,
    buyerSpentLamports: buyerSpent,
    sellerReceivedLamports: creatorReceived,
    feeAccountDelta: feeAfter - feeBefore,
    marketplaceFeeBps: 0,
    creatorRoyaltyBps: 500,
    listing,
  };
  // Seller is also the creator, so sellerReceived includes the royalty and the rest of the sale.
  const out = path.join("/tmp", "xcomix-devnet-report.json");
  fs.writeFileSync(out, JSON.stringify(report, null, 2));
  console.log(JSON.stringify({
    ok: true,
    buySig: buySend.sig,
    houseRentLamports: report.houseRentLamports,
    feeAccountLamports: report.feeAccountLamports,
    treasuryLamports: report.treasuryLamports,
    listLamports: report.listLamports,
    buyerSpentLamports: report.buyerSpentLamports,
    sellerReceivedLamports: report.sellerReceivedLamports,
    feeAccountDelta: report.feeAccountDelta,
  }, null, 2));
}

main().catch(function (err) {
  console.error(err);
  process.exit(1);
});
