/* Metaplex Auction House helpers. No keys. The seller listing is already
   on chain; the buyer wallet signs one transaction that finishes the sale.
   Marketplace fee on the house is 0. Creator royalties ride on the NFT metadata. */
const { PublicKey, SystemProgram, SYSVAR_RENT_PUBKEY, Transaction } = require("@solana/web3.js");
const { BN } = require("bn.js");
const {
  createCreateAuctionHouseInstruction,
  createSellInstruction,
  createBuyInstruction,
  createExecuteSaleInstruction,
} = require("@metaplex-foundation/mpl-auction-house");
const {
  createCreateMetadataAccountV3Instruction,
  PROGRAM_ID: TOKEN_METADATA_PROGRAM_ID,
} = require("@metaplex-foundation/mpl-token-metadata");
const {
  ASSOCIATED_TOKEN_PROGRAM_ID,
  TOKEN_PROGRAM_ID,
  createAssociatedTokenAccountInstruction,
  createInitializeMintInstruction,
  createMintToInstruction,
  getAssociatedTokenAddress,
  MINT_SIZE,
} = require("@solana/spl-token");

const AUCTION_HOUSE_PROGRAM_ID = new PublicKey("hausS13jsjafwWwGqZTUQRmWyvyxn9EQpqMwV1PBBmk");
const WRAPPED_SOL = new PublicKey("So11111111111111111111111111111111111111112");

function u64(n) {
  return new BN(n.toString());
}

async function pda(seeds) {
  return PublicKey.findProgramAddress(seeds, AUCTION_HOUSE_PROGRAM_ID);
}

async function auctionHousePda(authority) {
  return pda([Buffer.from("auction_house"), authority.toBuffer(), WRAPPED_SOL.toBuffer()]);
}
async function feeAccountPda(auctionHouse) {
  return pda([Buffer.from("auction_house"), auctionHouse.toBuffer(), Buffer.from("fee_payer")]);
}
async function treasuryPda(auctionHouse) {
  return pda([Buffer.from("auction_house"), auctionHouse.toBuffer(), Buffer.from("treasury")]);
}
async function programAsSignerPda() {
  return pda([Buffer.from("auction_house"), Buffer.from("signer")]);
}
async function escrowPda(auctionHouse, wallet) {
  return pda([Buffer.from("auction_house"), auctionHouse.toBuffer(), wallet.toBuffer()]);
}
async function tradeStatePda(wallet, auctionHouse, tokenAccount, mint, price, size) {
  const priceBuf = Buffer.alloc(8);
  const sizeBuf = Buffer.alloc(8);
  u64(price).toArrayLike(Buffer, "le", 8).copy(priceBuf);
  u64(size).toArrayLike(Buffer, "le", 8).copy(sizeBuf);
  return pda([
    Buffer.from("auction_house"),
    wallet.toBuffer(),
    auctionHouse.toBuffer(),
    tokenAccount.toBuffer(),
    WRAPPED_SOL.toBuffer(),
    mint.toBuffer(),
    priceBuf,
    sizeBuf,
  ]);
}
async function metadataPda(mint) {
  return PublicKey.findProgramAddress(
    [Buffer.from("metadata"), TOKEN_METADATA_PROGRAM_ID.toBuffer(), mint.toBuffer()],
    TOKEN_METADATA_PROGRAM_ID
  );
}

function ahAccounts(authority, auctionHouse, feeAccount, treasury) {
  return { authority, auctionHouse, auctionHouseFeeAccount: feeAccount, auctionHouseTreasury: treasury };
}

async function createHouseInstruction(payer) {
  const [auctionHouse, bump] = await auctionHousePda(payer.publicKey);
  const [feeAccount, feePayerBump] = await feeAccountPda(auctionHouse);
  const [treasury, treasuryBump] = await treasuryPda(auctionHouse);
  const ix = createCreateAuctionHouseInstruction(
    {
      treasuryMint: WRAPPED_SOL,
      payer: payer.publicKey,
      authority: payer.publicKey,
      feeWithdrawalDestination: payer.publicKey,
      treasuryWithdrawalDestination: payer.publicKey,
      treasuryWithdrawalDestinationOwner: payer.publicKey,
      auctionHouse,
      auctionHouseFeeAccount: feeAccount,
      auctionHouseTreasury: treasury,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      ataProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      rent: SYSVAR_RENT_PUBKEY,
    },
    {
      bump,
      feePayerBump,
      treasuryBump,
      sellerFeeBasisPoints: 0,
      requiresSignOff: false,
      canChangeSalePrice: false,
    }
  );
  return { ix, auctionHouse, feeAccount, treasury };
}

async function mintNftInstructions(payer, mint, uri, rentLamports) {
  const ata = await getAssociatedTokenAddress(mint.publicKey, payer.publicKey);
  const [metadata] = await metadataPda(mint.publicKey);
  const ixs = [
    SystemProgram.createAccount({
      fromPubkey: payer.publicKey,
      newAccountPubkey: mint.publicKey,
      space: MINT_SIZE,
      lamports: rentLamports,
      programId: TOKEN_PROGRAM_ID,
    }),
    createInitializeMintInstruction(mint.publicKey, 0, payer.publicKey, payer.publicKey),
    createAssociatedTokenAccountInstruction(payer.publicKey, ata, payer.publicKey, mint.publicKey),
    createMintToInstruction(mint.publicKey, ata, payer.publicKey, 1),
    createCreateMetadataAccountV3Instruction(
      {
        metadata,
        mint: mint.publicKey,
        mintAuthority: payer.publicKey,
        payer: payer.publicKey,
        updateAuthority: payer.publicKey,
      },
      {
        createMetadataAccountArgsV3: {
          data: {
            name: "X-COMIX test card",
            symbol: "XTEST",
            uri,
            sellerFeeBasisPoints: 500,
            creators: [{ address: payer.publicKey, verified: true, share: 100 }],
            collection: null,
            uses: null,
          },
          isMutable: true,
          collectionDetails: null,
        },
      }
    ),
  ];
  return { ixs, ata, metadata };
}

async function sellInstruction(seller, auctionHouse, authority, mint, tokenAccount, priceLamports) {
  const [feeAccount] = await feeAccountPda(auctionHouse);
  const [metadata] = await metadataPda(mint);
  const [sellerTradeState, tradeStateBump] = await tradeStatePda(seller, auctionHouse, tokenAccount, mint, priceLamports, 1);
  const [freeSellerTradeState, freeTradeStateBump] = await tradeStatePda(seller, auctionHouse, tokenAccount, mint, 0, 1);
  const [programAsSigner, programAsSignerBump] = await programAsSignerPda();
  const ix = createSellInstruction(
    {
      wallet: seller,
      tokenAccount,
      metadata,
      authority,
      auctionHouse,
      auctionHouseFeeAccount: feeAccount,
      sellerTradeState,
      freeSellerTradeState,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      programAsSigner,
      rent: SYSVAR_RENT_PUBKEY,
    },
    {
      tradeStateBump,
      freeTradeStateBump,
      programAsSignerBump,
      buyerPrice: u64(priceLamports),
      tokenSize: u64(1),
    }
  );
  return { ix, sellerTradeState, metadata };
}

async function buyInstructions(buyer, listing) {
  const auctionHouse = new PublicKey(listing.auctionHouse);
  const authority = new PublicKey(listing.authority);
  const seller = new PublicKey(listing.seller);
  const mint = new PublicKey(listing.asset);
  const tokenAccount = new PublicKey(listing.tokenAccount);
  const price = listing.lamports || listing.priceLamports;
  const [feeAccount] = await feeAccountPda(auctionHouse);
  const [treasury] = await treasuryPda(auctionHouse);
  const [metadata] = await metadataPda(mint);
  const [programAsSigner, programAsSignerBump] = await programAsSignerPda();
  const [escrowPaymentAccount, escrowPaymentBump] = await escrowPda(auctionHouse, buyer);
  const [buyerTradeState, tradeStateBump] = await tradeStatePda(buyer, auctionHouse, tokenAccount, mint, price, 1);
  const [sellerTradeState] = await tradeStatePda(seller, auctionHouse, tokenAccount, mint, price, 1);
  const [freeTradeState, freeTradeStateBump] = await tradeStatePda(seller, auctionHouse, tokenAccount, mint, 0, 1);
  const buyerAta = await getAssociatedTokenAddress(mint, buyer);
  const creators = (listing.creators || []).map(function (c) {
    return { pubkey: new PublicKey(c), isSigner: false, isWritable: true };
  });
  const buyIx = createBuyInstruction(
    {
      wallet: buyer,
      paymentAccount: buyer,
      transferAuthority: programAsSigner,
      treasuryMint: WRAPPED_SOL,
      tokenAccount,
      metadata,
      escrowPaymentAccount,
      authority,
      auctionHouse,
      auctionHouseFeeAccount: feeAccount,
      buyerTradeState,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      rent: SYSVAR_RENT_PUBKEY,
    },
    {
      tradeStateBump,
      escrowPaymentBump,
      buyerPrice: u64(price),
      tokenSize: u64(1),
    }
  );
  const executeIx = createExecuteSaleInstruction(
    {
      buyer,
      seller,
      tokenAccount,
      tokenMint: mint,
      metadata,
      treasuryMint: WRAPPED_SOL,
      escrowPaymentAccount,
      sellerPaymentReceiptAccount: seller,
      buyerReceiptTokenAccount: buyerAta,
      authority,
      auctionHouse,
      auctionHouseFeeAccount: feeAccount,
      auctionHouseTreasury: treasury,
      buyerTradeState,
      sellerTradeState,
      freeTradeState,
      tokenProgram: TOKEN_PROGRAM_ID,
      systemProgram: SystemProgram.programId,
      ataProgram: ASSOCIATED_TOKEN_PROGRAM_ID,
      programAsSigner,
      rent: SYSVAR_RENT_PUBKEY,
      anchorRemainingAccounts: creators,
    },
    {
      escrowPaymentBump,
      freeTradeStateBump,
      programAsSignerBump,
      buyerPrice: u64(price),
      tokenSize: u64(1),
    }
  );
  const ixs = [];
  ixs.push(createAssociatedTokenAccountInstruction(buyer, buyerAta, buyer, mint));
  ixs.push(buyIx);
  ixs.push(executeIx);
  return { ixs, buyerAta };
}

function listingFromParts(parts) {
  return {
    chain: "solana",
    cluster: parts.cluster || "devnet",
    asset: parts.mint,
    auctionHouse: parts.auctionHouse,
    authority: parts.authority,
    seller: parts.seller,
    tokenAccount: parts.tokenAccount,
    lamports: String(parts.priceLamports),
    tokenSize: "1",
    creators: parts.creators || [],
    marketplaceFeeBps: 0,
  };
}

module.exports = {
  AUCTION_HOUSE_PROGRAM_ID,
  WRAPPED_SOL,
  TOKEN_METADATA_PROGRAM_ID,
  createHouseInstruction,
  mintNftInstructions,
  sellInstruction,
  buyInstructions,
  listingFromParts,
  feeAccountPda,
  metadataPda,
  Transaction,
};
