/* Seaport 1.5 order signing. The seller signs off chain. The buyer wallet
   submits that exact order. No key is stored. No marketplace recipient. */
const { ethers } = require("ethers");

const SEAPORT_15 = "0x00000000000000ADc04C56Bf30aC9d3c0aAF14dC";
const ZERO = "0x0000000000000000000000000000000000000000";
const ZERO32 = "0x" + "00".repeat(32);

const ORDER_TYPES = {
  OrderComponents: [
    { name: "offerer", type: "address" },
    { name: "zone", type: "address" },
    { name: "offer", type: "OfferItem[]" },
    { name: "consideration", type: "ConsiderationItem[]" },
    { name: "orderType", type: "uint8" },
    { name: "startTime", type: "uint256" },
    { name: "endTime", type: "uint256" },
    { name: "zoneHash", type: "bytes32" },
    { name: "salt", type: "uint256" },
    { name: "conduitKey", type: "bytes32" },
    { name: "counter", type: "uint256" },
  ],
  OfferItem: [
    { name: "itemType", type: "uint8" },
    { name: "token", type: "address" },
    { name: "identifierOrCriteria", type: "uint256" },
    { name: "startAmount", type: "uint256" },
    { name: "endAmount", type: "uint256" },
  ],
  ConsiderationItem: [
    { name: "itemType", type: "uint8" },
    { name: "token", type: "address" },
    { name: "identifierOrCriteria", type: "uint256" },
    { name: "startAmount", type: "uint256" },
    { name: "endAmount", type: "uint256" },
    { name: "recipient", type: "address" },
  ],
};

const FULFILL_ABI = [
  "function fulfillOrder(((address offerer,address zone,(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount)[] offer,(uint8 itemType,address token,uint256 identifierOrCriteria,uint256 startAmount,uint256 endAmount,address recipient)[] consideration,uint8 orderType,uint256 startTime,uint256 endTime,bytes32 zoneHash,uint256 salt,bytes32 conduitKey,uint256 totalOriginalConsiderationItems) parameters,bytes signature) order,bytes32 fulfillerConduitKey) payable returns (bool fulfilled)",
];

function domain(chainId) {
  return {
    name: "Seaport",
    version: "1.5",
    chainId: Number(chainId),
    verifyingContract: SEAPORT_15,
  };
}

function nativeSaleOrder(seller, token, tokenId, valueWei, royalty) {
  const offer = [{
    itemType: 2,
    token: token,
    identifierOrCriteria: tokenId,
    startAmount: 1,
    endAmount: 1,
  }];
  const consideration = [];
  let remaining = BigInt(valueWei);
  (royalty || []).forEach(function (part) {
    const share = (remaining * BigInt(part.bps)) / 10000n;
    remaining -= share;
    consideration.push({
      itemType: 0,
      token: ZERO,
      identifierOrCriteria: 0,
      startAmount: share.toString(),
      endAmount: share.toString(),
      recipient: part.recipient,
    });
  });
  consideration.unshift({
    itemType: 0,
    token: ZERO,
    identifierOrCriteria: 0,
    startAmount: remaining.toString(),
    endAmount: remaining.toString(),
    recipient: seller,
  });
  const now = Math.floor(Date.now() / 1000);
  return {
    offerer: seller,
    zone: ZERO,
    offer: offer,
    consideration: consideration,
    orderType: 0,
    startTime: now,
    endTime: now + 60 * 60 * 24 * 30,
    zoneHash: ZERO32,
    salt: BigInt(ethers.hexlify(ethers.randomBytes(16))),
    conduitKey: ZERO32,
    counter: 0,
  };
}

async function signOrder(wallet, chainId, order) {
  const signature = await wallet.signTypedData(domain(chainId), ORDER_TYPES, order);
  const recovered = ethers.verifyTypedData(domain(chainId), ORDER_TYPES, order, signature);
  if (recovered.toLowerCase() !== wallet.address.toLowerCase()) {
    throw new Error("signature did not recover to the seller");
  }
  return signature;
}

function fulfillCalldata(order, signature) {
  const iface = new ethers.Interface(FULFILL_ABI);
  const parameters = {
    offerer: order.offerer,
    zone: order.zone,
    offer: order.offer,
    consideration: order.consideration,
    orderType: order.orderType,
    startTime: order.startTime,
    endTime: order.endTime,
    zoneHash: order.zoneHash,
    salt: order.salt,
    conduitKey: order.conduitKey,
    totalOriginalConsiderationItems: order.consideration.length,
  };
  return iface.encodeFunctionData("fulfillOrder", [{ parameters: parameters, signature: signature }, ZERO32]);
}

function valueWei(order) {
  return order.consideration.reduce(function (sum, item) {
    return sum + BigInt(item.startAmount);
  }, 0n);
}

module.exports = {
  SEAPORT_15,
  nativeSaleOrder,
  signOrder,
  fulfillCalldata,
  valueWei,
};
