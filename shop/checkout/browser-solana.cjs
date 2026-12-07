/* Browser entry. Builds the buyer transaction for a listing already on chain.
   Loaded only after the buyer asks to finish in their wallet. */
const { Connection, PublicKey, Transaction } = require("@solana/web3.js");
const { buyInstructions } = require("./solana.cjs");

function endpoint(cluster) {
  if (cluster === "devnet") return "https://api.devnet.solana.com";
  if (cluster === "mainnet-beta") return "https://api.mainnet-beta.solana.com";
  throw new Error("This listing does not name devnet or mainnet-beta.");
}

async function buySolana(listing, provider) {
  const connection = new Connection(endpoint(listing.cluster), "confirmed");
  const buyer = new PublicKey(provider.publicKey.toString());
  const built = await buyInstructions(buyer, listing);
  const existing = await connection.getAccountInfo(built.buyerAta);
  const ixs = existing ? built.ixs.slice(1) : built.ixs;
  const tx = new Transaction().add(...ixs);
  tx.feePayer = buyer;
  const latest = await connection.getLatestBlockhash("confirmed");
  tx.recentBlockhash = latest.blockhash;
  var sig;
  if (provider.signAndSendTransaction) {
    const sent = await provider.signAndSendTransaction(tx);
    sig = sent.signature || sent;
  } else {
    const signed = await provider.signTransaction(tx);
    sig = await connection.sendRawTransaction(signed.serialize());
  }
  await connection.confirmTransaction({ signature: sig, ...latest }, "confirmed");
  return sig;
}

window.XCOMIX_BUY_SOLANA = buySolana;
