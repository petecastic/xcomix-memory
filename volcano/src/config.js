// Feed the Volcano. Public constants only.
// This page never asks for, stores, or sends a private key or seed phrase.
// The player's own wallet signs every feed. Coins are burned, never sent here.

export const MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const DECIMALS = 6;
export const FIXED_SUPPLY_UI = 1_000_000_000n;
export const FIXED_SUPPLY_RAW = FIXED_SUPPLY_UI * 1_000_000n;

// Solana mainnet-beta genesis. Any other hash means we refuse to build a feed.
export const MAINNET_GENESIS = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";

// Browser-friendly public mainnet RPCs. publicnode first, then the public fallback.
export const RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

// Small compute budget. The only cost is Solana's own fee. The game takes no cut.
export const CU_LIMIT = 40_000;
export const CU_PRICE = 50_000;

export const SOLSCAN = "https://solscan.io/";
