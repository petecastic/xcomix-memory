/* Arcade token machine config: the ONE place Pete fills in.
   Tokens are paid with X Money: a player sends the price to the X-COMIX X account,
   gets back a token code, and types it into the machine.
   While SHOP_ENABLED is false, or XMONEY_HANDLE / TOKENS_PER_STACK are not set,
   the machine shows "Coming soon". Saving and every game stay free either way.
   No wallet SDK, no private keys, no secrets live here or anywhere on the site. */
window.XC_TOKEN_CONFIG = {
  SHOP_ENABLED: false,         // flip to true after a test run
  XMONEY_HANDLE: "",           // TODO(Pete): the X account that receives X Money, e.g. "XComixWorld" (no @)
  PRICE_USD: 1,                // what one token stack costs, sent with X Money
  TOKENS_PER_STACK: 0,         // TODO(Pete): arcade tokens one code adds, e.g. 50

  CODES_URL: "arcade/codes.json",       // SHA-256 hashes of valid codes (never the codes themselves)
  CODE_SALT: "xcomix-arcade-codes-v1:", // public prefix hashed in front of each code

  // What extras cost, in arcade tokens.
  COST: { CONTINUE: 5, BONUS_PACK: 25, SKIN: 15 }
};
