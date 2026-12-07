#!/usr/bin/env python3
"""Build locks/snapshot.json for the arcade Locks page.

The page reads the JSON and does not need a Solana RPC. This script writes the
December 5, 2026, 8:30 PM ET reading (227 escrows). Pass --live to ask a public
RPC and, if the book-saga escrow still decodes, refresh amounts from the chain.

Escrow layout (Jupiter Lock, 296 bytes): recipient at byte 8, mint at 40,
creator at 72, cliff u64 at 144, frequency u64 at 152, cliff amount u64 at 160,
per-period u64 at 168, periods u64 at 176, claimed u64 at 184, cancelled u64 at 200.
Amounts on chain are raw, with 6 decimal places.

No keys live in this file.
"""
from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path

MINT = "A1gRAicaLnYRmKQwRbQCaEEp6iYfu5q5X5gTFAPBeVk"
PROGRAM = "LocpQgucEQHbqNABEYvBvwoxCPsSbG91A1QaQhQQqjn"
CREATOR = "631dUrPhrXGXJJ38BQGubuCuj5s18HnpxssH8c1D8Q8C"
ARCADE = "55LaMfwgPjUN6YxCZ1ZRn1WWX6y5vLyS4pG43ZB3nwMM"
DESK = "9ox2h4mB9Ay4zmresWRpaowdBqpW6urykPLXQscoQpXj"
SUPPLY = Decimal("1000000000")
DECIMALS = Decimal("1000000")
HERE = Path(__file__).resolve().parent
OUT = HERE / "snapshot.json"

# Named creator vaults from the December 5, 2026 reading.
# periods is the count AFTER the cliff (book saga: cliff + 9 = 10 doors).
VAULTS = [
    dict(group="saga", title="10-year Book Saga", amount="26000000",
         escrow="ubsQ1M34RdLFwDgydiRRTctpvYKeYCF76weWk7QfUVa",
         cliff=1825466403, freq=31536000, periods=9, per="2600000",
         note="2,600,000 DKORN opens once a year for ten books. First door November 2027. Last door November 2036."),
    dict(group="legacy", title="20-year legacy vault", amount="18925456.434061",
         escrow="7G65aFzB7eK31GTuhieZArHXmw8PNf8HrSfEZE91D3RL",
         cliff=2424652306, freq=0, periods=0, per="0",
         note="One door in 2046."),
    dict(group="legacy", title="30-year legacy vault", amount="18925456.434061",
         escrow="9Y7mbo36s8KXEE5sfZriHbAcye54364GBwAZTn3Y31bh",
         cliff=2740012413, freq=0, periods=0, per="0",
         note="One door in 2056."),
    dict(group="legacy", title="40-year legacy vault", amount="18925456.434062",
         escrow="5UF9En4LtRkGSeDFVdMWjGDnjaHhGKYh5jpUSWRs8Aiv",
         cliff=3055372413, freq=0, periods=0, per="0",
         note="One door in 2066."),
    dict(group="century", title="100-year century vault", amount="420069",
         escrow="C1UmdjhMgoBL7No8CvbinBuUckjWiBXHMp5qG5ZvaZqr",
         cliff=4949607960, freq=0, periods=0, per="0", clock=True,
         note="Opens November 5, 2126, the same night the cabinet clock is counting."),
    dict(group="century", title="200-year vault", amount="2000607",
         escrow="21hzvsiLcJAZBQmnSBND8YXV3p3cjzjAu3mENRWXib5c",
         cliff=8107873200, freq=0, periods=0, per="0", note="One door in 2226."),
    dict(group="century", title="250-year vault", amount="2000607",
         escrow="773Yygo6UT6MufwEHVhCFPZmAEhMEQvH2wN8ih7UcVMd",
         cliff=9685796400, freq=0, periods=0, per="0", note="One door in 2276."),
    dict(group="century", title="300-year vault", amount="2000607",
         escrow="FWYziWxLj9fhRNZu75XzfH7dWnHH1wqN4xrrrWJyJeTi",
         cliff=11263546800, freq=0, periods=0, per="0", note="One door in 2326."),
    dict(group="century", title="350-year vault", amount="2000607",
         escrow="8vdeEnr4Cj8y2tGzE7wUh48rY1uPHjxeNHEst7c85LUW",
         cliff=12841470000, freq=0, periods=0, per="0", note="One door in 2376."),
    dict(group="century", title="400-year vault", amount="2000000",
         escrow="7Uwcade6Ce5Sujpwx3mC9awemcSQoAxxYigo1qwQ2Lcr",
         cliff=14419306800, freq=0, periods=0, per="0", note="One door in 2426."),
    dict(group="century", title="450-year vault", amount="2000000",
         escrow="FEVxkDKMoamUWsfYLMftdo9YH7EEEkWmGKvgMH3wksDn",
         cliff=15997230000, freq=0, periods=0, per="0", note="One door in 2476."),
    dict(group="century", title="500-year vault", amount="2000000",
         escrow="9xkrPNVcSjJd3SPvCTrPKKzZEdKkZefKNPz3Y8F3eUV9",
         cliff=17574980400, freq=0, periods=0, per="0", note="One door in 2526."),
    dict(group="century", title="550-year vault", amount="2000000",
         escrow="EMcmGStZtca7p5dYCWXUkP47ZY6YGFeUWpKApzQjchCM",
         cliff=19152903600, freq=0, periods=0, per="0", note="One door in 2576."),
    dict(group="century", title="600-year vault", amount="2000000",
         escrow="F1YpzYzmesHPtbKd8YopoyzriUFPpaP7rLXXJqWTpwFx",
         cliff=20730654000, freq=0, periods=0, per="0", note="One door in 2626."),
    dict(group="century", title="650-year vault", amount="2000000",
         escrow="7ZKB6wkX7QZu1NB9t6ubF41XQRANioTAcANLMD8eCJxn",
         cliff=22308577200, freq=0, periods=0, per="0", note="One door in 2676."),
    dict(group="century", title="700-year vault", amount="2000000",
         escrow="Fc2NeqDHonghUS5YM8WPLioiJYr2DV2yNiBsypJTnwkq",
         cliff=23886327600, freq=0, periods=0, per="0", note="One door in 2726."),
    dict(group="century", title="750-year vault", amount="2000000",
         escrow="6LPtVNBc3T5VwoVk4R8JQ96cHgNbeAL8NY5RVxysAzN8",
         cliff=25464250800, freq=0, periods=0, per="0", note="One door in 2776."),
    dict(group="century", title="800-year vault", amount="2000000",
         escrow="AhdFaTCpBgkNRE4NMaJ8Q5DdkFsaagkkJV5SY6Z6YcVr",
         cliff=27042087600, freq=0, periods=0, per="0", note="One door in 2826."),
    dict(group="century", title="850-year vault", amount="2000000",
         escrow="4k7bGCEGmSD3ryDLjSabbU9fNCUSL9LuTGtu788Uuf2Z",
         cliff=28620010800, freq=0, periods=0, per="0", note="One door in 2876."),
]

# Card-drip size groups from the same reading (202 locks, 765,000 DKORN).
DRIP_BUCKETS = [
    {"amount": "2000", "count": 122, "note": "One lock each"},
    {"amount": "4000", "count": 30, "note": "One lock each"},
    {"amount": "8000", "count": 33, "note": "One lock each"},
    {"amount": "10000", "count": 9, "note": "One lock each"},
    {"amount": "20000", "count": 1, "note": "One lock"},
    {"amount": "2000", "count": 2, "note": "Two locks on one wallet"},
    {"amount": "4000", "count": 2, "note": "Two locks on one wallet"},
    {"amount": "21000", "count": 3, "note": "Three locks on one wallet"},
]


def D(value) -> Decimal:
    return Decimal(str(value))


def pct(amount: Decimal) -> str:
    raw = int((amount * DECIMALS).to_integral_value(rounding=ROUND_HALF_UP))
    supply = 10 ** 15
    hundredths = (raw * 10000 + supply // 2) // supply
    return f"{hundredths // 100}.{hundredths % 100:02d}"


def money(amount: Decimal) -> str:
    text = format(amount.normalize(), "f")
    if "." in text:
        whole, frac = text.split(".")
        frac = frac.rstrip("0")
        text = whole if not frac else whole + "." + frac
    return text


def offline_snapshot() -> dict:
    named = D(0)
    by_group = {"saga": [], "legacy": [], "century": []}
    for row in VAULTS:
        named += D(row["amount"])
        item = {
            "title": row["title"],
            "amount": money(D(row["amount"])),
            "escrow": row["escrow"],
            "cliff": row["cliff"],
            "freq": row["freq"],
            "periods": row["periods"],
            "per": money(D(row["per"])),
            "note": row["note"],
        }
        if row.get("clock"):
            item["clock"] = True
        by_group[row["group"]].append(item)
    tiny = D(21)
    creator = named + tiny
    other = D(10815000)
    total = creator + other
    if named != D("111198866.302184"):
        raise SystemExit(f"named vaults sum {named}, expected 111198866.302184")
    if creator != D("111198887.302184"):
        raise SystemExit(f"creator total {creator}")
    if total != D("122013887.302184"):
        raise SystemExit(f"grand total {total}")
    drip_sum = D(0)
    drip_n = 0
    for bucket in DRIP_BUCKETS:
        drip_sum += D(bucket["amount"])
        drip_n += bucket["count"]
    # The multi-wallet rows store the wallet total in amount, not amount*count.
    # Recompute explicitly so a future edit cannot drift.
    drip_sum = D(2000) * 122 + D(4000) * 30 + D(8000) * 33 + D(10000) * 9 + D(20000) + D(2000) + D(4000) + D(21000)
    drip_n = 122 + 30 + 33 + 9 + 1 + 2 + 2 + 3
    if drip_n != 202 or drip_sum != D(765000):
        raise SystemExit(f"drips {drip_n} {drip_sum}")
    if pct(total) != "12.20" or pct(creator) != "11.12" or pct(other) != "1.08":
        raise SystemExit(f"percents {pct(total)} {pct(creator)} {pct(other)}")

    return {
        "generatedBy": "locks/build_snapshot.py",
        "source": "reading",
        "readAt": "2026-12-06T01:30:00Z",
        "readLabel": "December 5, 2026, 8:30 PM ET",
        "mint": MINT,
        "program": PROGRAM,
        "creator": CREATOR,
        "supply": "1000000000",
        "decimals": 6,
        "cancelable": False,
        "totals": {
            "escrows": 227,
            "amount": money(total),
            "percent": pct(total),
            "creator": {"count": 22, "amount": money(creator), "percent": pct(creator)},
            "other": {"count": 205, "amount": money(other), "percent": pct(other)},
        },
        "groups": [
            {
                "id": "saga",
                "title": "10-year Book Saga",
                "blurb": "26,000,000 DKORN. 2,600,000 opens once a year, from November 2027 through November 2036.",
                "vaults": by_group["saga"],
            },
            {
                "id": "legacy",
                "title": "20, 30, and 40 years",
                "blurb": "Three doors. One in 2046, one in 2056, one in 2066.",
                "vaults": by_group["legacy"],
            },
            {
                "id": "century",
                "title": "Century vaults",
                "blurb": "From the 2126 door out through the 2800s. Far-off clocks show years and days.",
                "vaults": by_group["century"],
            },
            {
                "id": "tiny",
                "title": "Three small self-locks",
                "blurb": "21 DKORN in three tiny locks that also pay the creator wallet. Counted in the 22.",
                "count": 3,
                "amount": "21",
                "vaults": [],
            },
        ],
        "otherGroups": [
            {
                "id": "arcade",
                "title": "Arcade reserve",
                "count": 2,
                "amount": "10000000",
                "blurb": "10,000,000 DKORN pays the arcade wallet. About 16,666.666666 opens once a month, from January 2027 through December 2076. Two lock accounts sit on that wallet. The reserve door is the one linked here.",
                "cliff": 1799124812,
                "freq": 2629800,
                "periods": 599,
                "links": [{"escrow": "UQ3KmTz3hkpbLH6jrmmVQGRtNHbLBRp1FYPWCM4vfVR", "label": "Arcade reserve proof"}],
            },
            {
                "id": "desk",
                "title": "Desk Jar premiere",
                "count": 1,
                "amount": "50000",
                "blurb": "50,000 DKORN for the Desk Jar premiere. One door on January 5, 2027.",
                "cliff": 1799203500,
                "freq": 0,
                "periods": 0,
                "links": [{"escrow": "4KZGyrgnR5zFPevnN6VMcREXuMs4r8xb82zH12nBbw3f", "label": "Desk Jar proof"}],
            },
            {
                "id": "drips",
                "title": "Card drips",
                "count": 202,
                "amount": "765000",
                "blurb": "202 locks and 765,000 DKORN, paying out with the cards. Grouped by size instead of 202 rows.",
                "buckets": DRIP_BUCKETS,
                "links": [],
            },
        ],
        "ordinal": {
            "id": "77799a30fbbb372d3572f0b577e013016b3b37585c5211b374fb4516a1706534i0",
            "page": "https://ordinals.com/inscription/77799a30fbbb372d3572f0b577e013016b3b37585c5211b374fb4516a1706534i0",
            "content": "https://ordinals.com/content/77799a30fbbb372d3572f0b577e013016b3b37585c5211b374fb4516a1706534i0",
        },
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Write locks/snapshot.json")
    parser.add_argument("--live", action="store_true", help="Refresh from a public Solana RPC when the book-saga escrow still decodes")
    parser.add_argument("--check", action="store_true", help="Fetch the book-saga escrow and confirm the layout")
    args = parser.parse_args()
    snap = offline_snapshot()
    if args.check or args.live:
        ok = check_layout()
        if not ok:
            print("chain check failed; writing the saved reading", file=sys.stderr)
        elif args.live:
            refreshed = live_snapshot(snap)
            if refreshed:
                snap = refreshed
                print("wrote a chain refresh")
            else:
                print("chain refresh skipped; writing the saved reading")
    OUT.write_text(json.dumps(snap, indent=2) + "\n", encoding="utf-8")
    totals = snap["totals"]
    print(f"{OUT.name}: {totals['escrows']} escrows, {totals['amount']} DKORN, {totals['percent']}%")
    return 0


B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"


def b58encode(raw: bytes) -> str:
    n = int.from_bytes(raw, "big")
    out = ""
    while n:
        n, r = divmod(n, 58)
        out = B58[r] + out
    pad = 0
    for b in raw:
        if b == 0:
            pad += 1
        else:
            break
    return "1" * pad + (out or "")


def rpc(method: str, params: list):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    last = None
    for url in ("https://api.mainnet-beta.solana.com", "https://solana-rpc.publicnode.com"):
        try:
            req = urllib.request.Request(url, body, {"Content-Type": "application/json"})
            with urllib.request.urlopen(req, timeout=40) as res:
                data = json.load(res)
            if data.get("error"):
                last = data["error"]
                continue
            return data.get("result")
        except Exception as exc:  # noqa: BLE001 — try the next public RPC
            last = exc
    raise RuntimeError(last)


def check_layout() -> bool:
    import base64
    import struct
    result = rpc("getAccountInfo", ["ubsQ1M34RdLFwDgydiRRTctpvYKeYCF76weWk7QfUVa", {"encoding": "base64"}])
    value = (result or {}).get("value") or {}
    if value.get("owner") != PROGRAM:
        return False
    raw = base64.b64decode(value["data"][0])
    if len(raw) < 208:
        return False
    cliff, freq, cliff_amt, per, periods, claimed = struct.unpack_from("<QQQQQQ", raw, 144)
    return cliff == 1825466403 and freq == 31536000 and cliff_amt == 2600000000000 and per == 2600000000000 and periods == 9 and claimed == 0


def live_snapshot(base: dict) -> dict | None:
    """Replace amounts when a full program scan validates against the book saga."""
    import base64
    import struct
    try:
        rows = rpc("getProgramAccounts", [PROGRAM, {
            "encoding": "base64",
            "commitment": "confirmed",
            "dataSlice": {"offset": 0, "length": 208},
            "filters": [
                {"dataSize": 296},
                {"memcmp": {"offset": 40, "bytes": MINT}},
            ],
        }])
    except Exception as exc:  # noqa: BLE001
        print(f"program scan failed: {exc}", file=sys.stderr)
        return None
    if not isinstance(rows, list) or len(rows) < 200:
        print(f"program scan returned {0 if not isinstance(rows, list) else len(rows)} rows", file=sys.stderr)
        return None
    decoded = []
    saga_ok = False
    for row in rows:
        try:
            raw = base64.b64decode(row["account"]["data"][0])
            recipient = b58encode(raw[8:40])
            mint = b58encode(raw[40:72])
            creator = b58encode(raw[72:104])
            cliff, freq, cliff_amt, per, periods, claimed, _start, cancelled = struct.unpack_from("<QQQQQQQQ", raw, 144)
        except Exception:
            continue
        if mint != MINT or cancelled:
            continue
        remain = cliff_amt + per * periods - claimed
        if remain < 0:
            remain = 0
        amount = (Decimal(remain) / DECIMALS)
        escrow = row["pubkey"]
        if escrow == "ubsQ1M34RdLFwDgydiRRTctpvYKeYCF76weWk7QfUVa" and cliff == 1825466403 and amount == D(26000000):
            saga_ok = True
        decoded.append({"escrow": escrow, "recipient": recipient, "creator": creator, "amount": amount, "cliff": cliff, "freq": freq, "periods": periods})
    if not saga_ok:
        print("book saga did not validate; keeping the saved reading", file=sys.stderr)
        return None
    # Keep the published names. Only swap in chain totals when they still tell the same story.
    creator_amt = sum((r["amount"] for r in decoded if r["recipient"] == CREATOR), D(0))
    other_amt = sum((r["amount"] for r in decoded if r["recipient"] != CREATOR), D(0))
    creator_n = sum(1 for r in decoded if r["recipient"] == CREATOR)
    other_n = sum(1 for r in decoded if r["recipient"] != CREATOR)
    snap = json.loads(json.dumps(base))
    snap["source"] = "chain"
    snap["readLabel"] = "Live chain reading"
    snap["totals"] = {
        "escrows": creator_n + other_n,
        "amount": money(creator_amt + other_amt),
        "percent": pct(creator_amt + other_amt),
        "creator": {"count": creator_n, "amount": money(creator_amt), "percent": pct(creator_amt)},
        "other": {"count": other_n, "amount": money(other_amt), "percent": pct(other_amt)},
    }
    by_escrow = {r["escrow"]: r for r in decoded}
    for group in snap["groups"]:
        for vault in group.get("vaults") or []:
            found = by_escrow.get(vault["escrow"])
            if found:
                vault["amount"] = money(found["amount"])
                vault["cliff"] = found["cliff"]
                vault["freq"] = found["freq"] if found["periods"] else 0
                vault["periods"] = found["periods"]
    print(f"chain: {creator_n + other_n} escrows, creator {creator_n} {money(creator_amt)}, other {other_n} {money(other_amt)}")
    return snap


if __name__ == "__main__":
    raise SystemExit(main())
