# Listing runbook

This is the one-time setup for direct checkout. Nothing in this file spends mainnet funds. Each step waits for Pete's OK before anyone runs it on mainnet.

The live site reads `shop/listings.json`. That file ships with an empty list. A card stays **Not listed yet** until a real signed listing is added. The page does not invent an amount.

The shop keeps no cut (`sellerFeeBasisPoints` 0 on the Auction House, and no marketplace recipient in a Seaport order). Creator royalties stay in the card's own metadata or in the signed order.

Keys never go in the repo, in GitHub Pages, or in this file.

## What a buyer does

Solana: Phantom or Solflare signs one transaction. The listing is already on chain. The buyer's wallet finishes it.

Base: Coinbase Wallet or another injected wallet submits the seller's signed Seaport order. Seaport 1.5 is already deployed. This run confirmed the bytecode (24,367 bytes) at `0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC` on Base mainnet and on Base Sepolia.

Doge: **Buy direct coming soon.** Browser wallets on Dogecoin do not share one trustless PSBT sale for an inscription. A half-signed inscription sale can lose the inscription if the sighash is wrong, and a static page has no safe place to assemble that PSBT. The sheet says so. Do not paste a fake buy button.

Card and Apple Pay are not on this page. That checkout needs a payment processor and a minting service. It is a later option, after Pete asks for it.

## Solana: one-time Auction House

Program (already on mainnet and devnet, do not deploy a new one): `hausS13jsjafwWwGqZTUQRmWyvyxn9EQpqMwV1PBBmk`.

Authority is the LLC wallet. Treasury mint is wrapped SOL. `requiresSignOff` false. `canChangeSalePrice` false. Seller fee basis points **0**.

Rent-exempt minimums, read from devnet `getMinimumBalanceForRentExemption` on 6 Dec 2026. Mainnet uses the same rent schedule.

| Account | Data bytes | Lamports | SOL |
| --- | ---: | ---: | --- |
| Auction House | 280 | 1,050,600 | 0.001050600 |
| Fee account (0 bytes) | 0 | 329,600 | 0.000329600 |
| Treasury token account | 165 | 754,475 | 0.000754475 |
| Listing trade state, if the program uses 1 byte | 1 | 332,175 | 0.000332175 |

Plus 5,000 lamports (0.000005 SOL) for each signature on a transaction. Creating the house is one signature. Each listing is one signature. Each buy is one signature.

Rough one-time house setup, rent only: **0.002134675 SOL** (house + fee account + treasury). A listing adds about **0.000337175 SOL** (trade state + signature) if the trade state is 1 byte. The first devnet listing should be checked against the wallet debit before mainnet, because that byte size is the historical program layout and was not re-measured from a live create (see the block below).

The buyer's wallet also pays the listing amount and the rent for their new token account (165 bytes, 0.000754475 SOL). That token-account rent stays with the account. It is not a shop cut. Closing the account later returns it.

### How a listing is signed and added

1. On devnet first, with a throwaway key, run `shop/checkout/test-devnet.cjs` after a devnet SOL drip. It creates a house, mints a test card, lists it, and buys it from a second throwaway key. Keys are generated in memory and are not written.
2. When Pete says yes for mainnet, the LLC wallet signs `createCreateAuctionHouseInstruction` from `shop/checkout/solana.cjs` (fee 0). Record the auction house address.
3. For each card, the LLC wallet signs the sell instruction. Record mint, auction house, authority, seller, seller token account, lamports, and creator addresses.
4. Append that object to `shop/listings.json` and deploy the static site. Example shape:

```json
{
  "chain": "solana",
  "cluster": "mainnet-beta",
  "asset": "<mint>",
  "auctionHouse": "<house>",
  "authority": "<llc>",
  "seller": "<llc>",
  "tokenAccount": "<seller token account>",
    "lamports": "<lamports the buyer wallet sends>",
  "tokenSize": "1",
  "creators": ["<creator>"],
  "marketplaceFeeBps": 0
}
```

## Base: signed Seaport order

No new contract. The seller signs an EIP-712 Seaport 1.5 order. `shop/checkout/base.cjs` builds a native sale: the offer is the ERC-721, the consideration is the seller plus any creator royalty, and there is no marketplace recipient. `signOrder` checks that the signature recovers to the seller. `fulfillCalldata` is what the buyer's wallet sends to Seaport, and the wallet attaches the sum of the consideration.

The seller must `setApprovalForAll` for Seaport once per contract. That is one transaction. Gas is whatever Base charges at that moment. This run did not measure gas, because no Sepolia test ether was available.

Listing shape:

```json
{
  "chain": "base",
  "chainId": 8453,
  "asset": "<contract>/<tokenId>",
  "to": "0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC",
  "data": "<fulfillOrder calldata>",
  "valueWei": "<wei the buyer wallet sends>"
}
```

Use chain id 84532 and a throwaway key on Base Sepolia before mainnet.

## What this run could not broadcast

- Devnet `requestAirdrop` on `https://api.devnet.solana.com` returns **410 Gone**. The public faucet is closed on that cluster.
- `https://faucet.solana.com/api/request` answers **GitHub authentication is required**. This run did not send a GitHub token to that site.
- Base Sepolia faucets that were tried returned a web page, not test ether.

So no mainnet house was created, no mainnet contract was deployed, no mainnet listing was signed, and no devnet or Sepolia sale was broadcast. `npm run test:unit` in `shop/checkout` does run: it checks that `listings.json` is empty, that a throwaway key's Seaport signature recovers, and that the order has a seller and a royalty recipient and no one else.

Fiction. Not financial advice.
