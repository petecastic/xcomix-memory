/* Local checks. No network. No keys written. */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { ethers } = require("ethers");
const base = require("./base.cjs");

const listings = JSON.parse(fs.readFileSync(path.join(__dirname, "../listings.json"), "utf8"));
assert.deepStrictEqual(listings.listings, [], "listings.json must ship empty");

(async function () {
  const seller = ethers.Wallet.createRandom();
  const creator = ethers.Wallet.createRandom();
  const order = base.nativeSaleOrder(
    seller.address,
    "0x1111111111111111111111111111111111111111",
    1,
    1000000000000000n,
    [{ recipient: creator.address, bps: 500 }]
  );
  const recipients = order.consideration.map(function (item) { return item.recipient.toLowerCase(); });
  assert.strictEqual(recipients.length, 2);
  assert.ok(recipients.includes(seller.address.toLowerCase()));
  assert.ok(recipients.includes(creator.address.toLowerCase()));
  const signature = await base.signOrder(seller, 84532, order);
  const data = base.fulfillCalldata(order, signature);
  assert.ok(data.startsWith("0x"));
  assert.strictEqual(base.valueWei(order), 1000000000000000n);
  console.log("unit ok", { seaport: base.SEAPORT_15, calldataBytes: (data.length - 2) / 2 });
})().catch(function (err) {
  console.error(err);
  process.exit(1);
});
