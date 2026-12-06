/* Direct checkout. No key lives here. A listing must already be in listings.json. */
(function () {
  function solanaWallet() {
    return (window.phantom && window.phantom.solana) || window.solflare || null;
  }
  function loadBundle() {
    if (window.XCOMIX_BUY_SOLANA) return Promise.resolve();
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = "checkout/buy-solana.bundle.js";
      s.onload = resolve;
      s.onerror = function () { reject(new Error("The Solana checkout file did not load.")); };
      document.head.appendChild(s);
    });
  }
  window.XCOMIX_DIRECT = {
    solana: async function (listing, status) {
      var wallet = solanaWallet();
      if (!wallet) throw new Error("Open this page in a browser with Phantom or Solflare.");
      status.textContent = "Connecting Phantom or Solflare…";
      if (!wallet.isConnected) await wallet.connect();
      status.textContent = "Your wallet is asking you to finish this in one transaction…";
      await loadBundle();
      var sig = await window.XCOMIX_BUY_SOLANA(listing, wallet);
      status.textContent = "Sent. " + sig;
    },
    base: async function (listing, status) {
      var eth = window.ethereum;
      if (!eth) throw new Error("Open this page in a browser with Coinbase Wallet or another injected wallet.");
      status.textContent = "Connecting the Base wallet…";
      var accounts = await eth.request({ method: "eth_requestAccounts" });
      var chain = "0x" + Number(listing.chainId).toString(16);
      try {
        await eth.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain }] });
      } catch (err) {
        if (!err || err.code !== 4902) throw err;
        await eth.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chain,
            chainName: Number(listing.chainId) === 84532 ? "Base Sepolia" : "Base",
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: [Number(listing.chainId) === 84532 ? "https://sepolia.base.org" : "https://mainnet.base.org"],
          }],
        });
      }
      status.textContent = "Your wallet is asking you to finish the sale…";
      var tx = await eth.request({
        method: "eth_sendTransaction",
        params: [{
          from: accounts[0],
          to: listing.to,
          data: listing.data,
          value: "0x" + BigInt(listing.valueWei).toString(16),
        }],
      });
      status.textContent = "Sent. " + tx;
    },
  };
})();
