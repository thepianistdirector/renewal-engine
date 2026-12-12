"""Synthetic shop batch. Only consumes the private rehearsal directory."""
import calendar
import datetime
import json
from pathlib import Path
import sys


def transactions(layout):
    for line in Path("sales").read_text(encoding="utf-8").splitlines():
        encoding = "jsonl/2" if line.startswith("{") else "tab/1"
        if layout not in (encoding, "dual"):
            raise SystemExit(42)
        if encoding == "tab/1":
            key, date, channel, amount = line.split("\t")
            yield dict(id=key, date=date, channel=channel, cents=int(amount))
        else:
            yield json.loads(line)


def close(date, policy):
    if policy == "book":
        return date in Path("book").read_text(encoding="ascii").splitlines()
    if policy == "none":
        return False
    if policy not in ("weekday", "calendar"):
        raise ValueError("Unknown settlement policy")
    day = datetime.date.fromisoformat(date)
    end = day.replace(day=calendar.monthrange(day.year, day.month)[1])
    if policy == "weekday":
        while end.weekday() >= 5:
            end -= datetime.timedelta(days=1)
    return day == end


def settle(row, policy):
    amount = row["cents"]
    if amount <= 0:
        return dict(paid=None, error="INVALID_AMOUNT", postings=[])
    hold = row["channel"] == "trade" and close(row["date"], policy)
    reserve = min(250, amount) if hold else 0
    postings = [dict(account="bank", cents=amount - reserve)]
    if reserve:
        postings.append(dict(account="reserve", cents=reserve))
    return dict(paid=amount - reserve, error=None, postings=postings)


config = json.loads(Path("config").read_text(encoding="ascii"))
receipts = [
    dict(id=row["id"], receipt=settle(row, config["policy"]))
    for row in transactions(config["input"])
]
print(json.dumps(dict(python=sys.version.split()[0], receipts=receipts)))
