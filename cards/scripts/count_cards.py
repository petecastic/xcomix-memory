#!/usr/bin/env python3
"""Read-only count of the kept X-Comix collection. No keys, no signing, no spending.
Solana: Metaplex Core collection accounts (num_minted / current_size) via public RPC getAccountInfo.
Base: totalMinted() via public eth_call.
Doge: workspace records
Usage: python3 count_cards.py [--write /workspace/xcomix-memory/cards/data/counter.json] (catalog.json as of its updated_et + daily arc receipts since + Frame 1 Orange ledger).
"""
import json, base64, struct, subprocess, sys

SOL_RPC = "https://api.mainnet-beta.solana.com"
BASE_RPC = "https://mainnet.base.org"
SOL = {
    "Series 1": "7d45SUgecbTtJ5UinP2RVuHLzaY3birhVzC57b1KiQAG",
    "Motion": "4LQqPmTBDRzZfbjKQMhKWgs3J4nZuRdKLQS6wr5atGWy",
    "Collector Edition": "2jV9R2QgMS5TKMyQ1fy6fW6Mp8W4HgVVEwyShrnk1Ckv",
    "Series 2 Orbit Crew": "hTscEAeMV3M4BP8AezyvPP2wfGLq2QcsFnVBVECbcvr",
    "Multiverse Dkorn Costume Set": "Cxv6p1pZWAQAg3i42kMQHtQ7q8hVH7DiTNLtZEYCQHEQ",
}
SOL_EXTRA = {"Founder #000 (standalone, from receipt)": 1}
BASE = {
    "Base Edition": "0xF4CB33F4b15c45194a53A8aEBF5178b3f267cCdf",
    "Locked Editions": "0x9B73bF3dB6eB377422643e69c4D1012C907A7029",
    "Series 2 Harbor Watch": "0x88889f4F7F333115092C6765F2Ba5A1Aac6E39Ae",
    "Frame 1 Fill (Blue)": "0x1293B0C4c7B378DbD27B6fA3DC69A0bF0671D725",
}
CATALOG = "/workspace/xcomix-memory/cards/data/catalog.json"
DOGE_ARC_SINCE_CATALOG = 8   # A1-09..A1-16 (Arc 1 Days 5-8), per daily_arc/doge/arc1/RECEIPTS.md
DOGE_FILL_LEDGER = "/workspace/petecastic/nested_collection/fill1/doge/ledger.json"

def post(url, payload):
    out = subprocess.run(["curl", "-s", "-m", "20", "-X", "POST", "-H", "Content-Type: application/json",
                          url, "--data", json.dumps(payload)], capture_output=True, text=True).stdout
    return json.loads(out)

def core_count(addr):
    v = post(SOL_RPC, {"jsonrpc": "2.0", "id": 1, "method": "getAccountInfo",
                       "params": [addr, {"encoding": "base64"}]})["result"]["value"]
    d = base64.b64decode(v["data"][0]); o = 33
    for _ in range(2):
        n = struct.unpack_from("<I", d, o)[0]; o += 4 + n
    return struct.unpack_from("<II", d, o)[1]  # current_size

def base_count(addr):
    r = post(BASE_RPC, {"jsonrpc": "2.0", "id": 1, "method": "eth_call",
                        "params": [{"to": addr, "data": "0xa2309ff8"}, "latest"]})
    return int(r["result"], 16)

def main():
    rows = []
    for k, a in SOL.items(): rows.append(("solana", k, core_count(a), "on-chain"))
    for k, n in SOL_EXTRA.items(): rows.append(("solana", k, n, "receipt"))
    for k, a in BASE.items(): rows.append(("base", k, base_count(a), "on-chain"))
    cat = json.load(open(CATALOG))
    doge_cat = sum(1 for i in cat["items"] if i["chain"] == "doge" and i.get("kind") == "card")
    rows.append(("doge", f"Catalog cards (as of {cat['updated_et']})", doge_cat, "workspace"))
    rows.append(("doge", "Daily Arc 1 Days 5-8 since catalog", DOGE_ARC_SINCE_CATALOG, "workspace"))
    rows.append(("doge", "Frame 1 Fill (Orange)", len(json.load(open(DOGE_FILL_LEDGER))["inscriptions"]), "workspace"))
    total = sum(r[2] for r in rows)
    by_chain = {}
    for c, _, n, _ in rows: by_chain[c] = by_chain.get(c, 0) + n
    import datetime
    out = {"schema": 1, "label": f"Card #{total} of the X-Comix World", "total": total, "by_chain": by_chain,
           "counted_et": datetime.datetime.now().strftime("%Y-%m-%d %H:%M") + " ET",
           "note": "A count of story cards we made and keep. Not a price or a value.",
           "rows": [dict(chain=c, group=g, count=n, source=s) for c, g, n, s in rows]}
    text = json.dumps(out, indent=1, ensure_ascii=False)
    if "--write" in sys.argv:
        path = sys.argv[sys.argv.index("--write") + 1]
        open(path, "w").write(text + "\n")
        print(f"wrote {path}: {out['label']}")
    else:
        print(text)

if __name__ == "__main__":
    main()
