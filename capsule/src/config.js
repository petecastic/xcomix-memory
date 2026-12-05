// Family Capsule constants. Addresses are public program and mint ids.
// Nothing here is a secret, and the page never asks for a seed or a private key.

export const LOCK_PROGRAM_ID = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn";
export const SQUADS_PROGRAM_ID = "SQDS4ep65T869zMMBKyuUq6aD6EgTu8psMjkvj52pCf";
export const MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk";
export const DECIMALS = 6;
export const TOKEN_NAME = "$DKORN";

export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const ASSOCIATED_TOKEN_PROGRAM_ID = "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL";
export const MEMO_PROGRAM_ID = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const SYSTEM_PROGRAM_ID = "11111111111111111111111111111111";

// This mint's token accounts are 170 bytes (Token-2022 metadata pointer).
// Measured on mainnet 5 Dec 2026. Rent below matches getMinimumBalanceForRentExemption.
export const TOKEN_ACCOUNT_SIZE = 170;
export const ESCROW_SIZE = 296;
export const FALLBACK_RENT_ESCROW = 2_153_920;
export const FALLBACK_RENT_TOKEN = 1_513_840;

export const MINT_OFFSET = 40;
export const RECIPIENT_OFFSET = 8;
export const CREATOR_OFFSET = 72;

// Anchor discriminators from the Jupiter Lock IDL (see idl/locker-fragment.json).
export const CREATE_VESTING_ESCROW_V2_DISC = [181, 155, 104, 183, 182, 128, 35, 47];
export const CREATE_VESTING_ESCROW_METADATA_DISC = [93, 78, 33, 103, 173, 125, 70, 0];
export const CLAIM_V2_DISC = [229, 87, 46, 162, 21, 157, 231, 114];
export const VESTING_ESCROW_DISC = [244, 119, 183, 4, 73, 116, 135, 195];
export const VESTING_ESCROW_METADATA_DISC = [24, 204, 166, 104, 87, 158, 76, 13];

// IDL error 6001 FrequencyIsZero. A single cliff still sends frequency = 1.
// Live escrows of this mint use that shape: cliff holds the whole amount,
// amount_per_period = 0, number_of_period = 0.
export const SINGLE_CLIFF_FREQUENCY = 1;

export const CANCEL_MODE_NONE = 0;
export const UPDATE_RECIPIENT_MODE_NONE = 0;

export const TITLE_MAX = 48;
export const DESCRIPTION = "A family capsule sealed at the X-COMIX arcade.";

export const CU_LIMIT_CREATE = 250_000;
export const CU_LIMIT_CLAIM = 150_000;

export const DEFAULT_RPCS = [
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
];

export const STORAGE_RPC = "xcomix-capsule-rpc-v1";
export const STORAGE_CAPS = "xcomix-capsule-escrows-v1";
export const STORAGE_FAMS = "xcomix-capsule-families-v1";
export const STORAGE_DRY = "xcomix-capsule-dry-v1";

export const MAX_MEMBERS = 10;
export const MIN_UNLOCK_LEAD_SEC = 60;
