/* Arcade token shop config. The ONE place Pete fills in the token shop numbers.
   While ENABLED is false, or ARCADE_WALLET is empty, the shop says "Coming soon"
   and no wallet code is ever loaded. Saving and playing stay free either way.
   No dollar values anywhere: the shop only ever shows "1 stack = N DKORN". */
window.XC_TOKEN_CONFIG = {
  ENABLED: false,              // flip to true only after a test-wallet run
  ARCADE_WALLET: "",           // TODO(Pete): the LLC arcade wallet address that receives DKORN
  DKORN_PER_STACK: 0,          // TODO(Pete): flat DKORN amount for one stack (whole DKORN, e.g. 1000)
  TOKENS_PER_STACK: 0,         // TODO(Pete): arcade tokens credited per stack (e.g. 100)

  // Read from the existing repo code (coinjar/src/config.js, the official address on the home page).
  DKORN_MINT: "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk",
  DKORN_DECIMALS: 6,
  TOKEN_PROGRAM: "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb", // Token-2022
  RPCS: ["https://solana-rpc.publicnode.com", "https://api.mainnet-beta.solana.com"],

  // What extras cost, in arcade tokens (not money).
  COST: { CONTINUE: 5, BONUS_PACK: 25, SKIN: 15 }
};
