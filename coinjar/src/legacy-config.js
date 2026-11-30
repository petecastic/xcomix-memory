// LEGACY: Jupiter Lock config for old jars (read + take-out only). New drops use config.js and the Coin Jar program.
export const PROGRAM_ID = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn";
export const MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const ASSOCIATED_TOKEN_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

export const DECIMALS = 6;
export const COIN_UNITS = 1_000_000; // 1 $DKORN
export const DAILY_CAP = 10;
export const JAR_CAP = 100;
export const WITHDRAW = 1;
export const FREQ_SEC = 86400;

export const CU_LIMIT_DROP = 80_000;
export const CU_LIMIT_CLAIM = 100_000;
export const CU_PRICE = 50_000; // microlamports per CU

// Verified 30 Nov 2026 from the 1-coin test: 170-byte Token-2022 token account.
export const RENT_ESCROW = 2_153_920;
export const RENT_TOKEN = 1_513_840;
export const RENT_SOL_ABOUT = "0.0037";

export const RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

export const TOWN_FILL = 1000;
export const LOOKS = [
  { id: "clear", name: "Clear Glass" },
  { id: "yellow", name: "Yellow Lid" },
  { id: "night", name: "Night Glow" },
  { id: "spark", name: "Spark Rim" },
  { id: "house", name: "Full House" },
];

export const MEMO_PREFIX = "XCOMIX-CJ|n=";
export const STORAGE_KEY = "xcomix-coinjar-v1";

export const CREATE_VESTING_ESCROW_V2_DISC = [181, 155, 104, 183, 182, 128, 35, 47];
export const CLAIM_V2_DISC = [229, 87, 46, 162, 21, 157, 231, 114];
export const VESTING_ESCROW_DISC = [244, 119, 183, 4, 73, 116, 135, 195];
export const ESCROW_SIZE = 296;
export const MINT_OFFSET = 40;

export const DISCLOSURE = [
  "This moves real $DKORN tokens from your wallet into a public on-chain jar.",
  "Deposits are visible to everyone.",
  "Withdrawals are 1 coin per day.",
  "No rewards.",
];
