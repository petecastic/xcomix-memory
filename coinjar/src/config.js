// Coin Jar config (Coin Jar program, launched 30 Nov 2026).
// This page never asks for, stores, or sends a private key or seed phrase. The player's own wallet signs.
export const PROGRAM_ID = "4wDqS3v2vKQQS1sa9m4MkRFfMbLEjo6oeRstSGtXyJrc";
export const MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const ASSOCIATED_TOKEN_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
export const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

export const DECIMALS = 6;
export const COIN_UNITS = 1_000_000n;
export const DAILY_MAX = 10;   // drop 1-10 coins, once per UTC day
export const JAR_CAP = 100;    // level 0 cap, enforced by the program
export const DAY_SEC = 86400;

// Same budget as Pete's first drop (finalized 30 Nov 2026): 5,000 base + 3,000 priority = 8,000 lamports.
export const CU_LIMIT = 60_000;
export const CU_PRICE = 50_000; // micro-lamports per CU

// Account sizes and mainnet rent read 30 Nov 2026 (jar 196 bytes, vault 165 bytes). Re-read live at confirm.
export const JAR_SIZE = 196;
export const VAULT_SIZE = 165;
export const RENT_JAR = 1_645_920;
export const RENT_VAULT = 1_488_440;
export const FEE_LAMPORTS = 8_000;

// Anchor discriminators: sha256("global:<name>")[0..8] and sha256("account:Jar")[0..8].
export const DISC = {
  open_jar: [191, 12, 221, 211, 16, 80, 106, 231],
  deposit: [242, 35, 198, 137, 82, 225, 242, 182],
  withdraw: [183, 18, 70, 156, 148, 109, 161, 34],
  close_jar: [92, 189, 114, 36, 186, 123, 0, 163],
  Jar: [197, 50, 234, 142, 247, 216, 114, 137],
};

// Anchor custom errors start at 6000, in declaration order.
export const ERRORS = ["DropOutOfRange", "AlreadyDepositedToday", "JarCapReached", "AlreadyWithdrewToday",
  "JarEmpty", "JarNotEmpty", "UnsupportedMintExtension", "MintHasFreezeAuthority", "WrongMint",
  "UnexpectedTransferAmount", "MathOverflow", "CloseTooSoon"];

export const RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

export const STORAGE_KEY = "xcomix-coinjar-v2";

// Jar looks by current streak (preview of the coming jar levels; art only).
export const LEVELS = [
  { id: "glass", name: "Glass", days: 0 },
  { id: "copper", name: "Copper", days: 7 },
  { id: "neon", name: "Neon", days: 30 },
  { id: "kastle", name: "Kastle Vault", days: 100 },
];
