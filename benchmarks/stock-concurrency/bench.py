"""Concurrency benchmark for decrement_stock_atomic (supabase/atomic_stock_rpc.sql).

50 clients released together make 20 purchase attempts each (1,000 total) against
one item with 500 units, in two modes:

  naive   SELECT the stock, then UPDATE it to the value read minus one
  atomic  SELECT decrement_stock_atomic(...), which locks the row and audits

Each run starts from a clean table. Every run is written to the JSON output, along
with the hardware and the Postgres settings that affect the result.
"""
import argparse, json, os, platform, statistics, subprocess, threading, time, uuid
from datetime import datetime, timezone

import psycopg2

STOCK, WORKERS, ATTEMPTS = 500, 50, 20


def reset(dsn):
    c = psycopg2.connect(dsn); cur = c.cursor()
    item = str(uuid.uuid4())
    cur.execute("TRUNCATE audit_logs, inventory")
    cur.execute("INSERT INTO inventory (id, name, price, quantity_available, quantity_sold, image_url) "
                "VALUES (%s, 'Bench Chair', 100, %s, 0, 'x')", (item, STOCK))
    c.commit(); c.close()
    return item


def attempt(mode, cur, item, actor):
    """One purchase attempt. Returns True if it reported a sale."""
    if mode == "atomic":
        cur.execute("SELECT decrement_stock_atomic(%s, 1, %s)", (item, actor))
        return True
    cur.execute("SELECT quantity_available FROM inventory WHERE id = %s", (item,))
    stock = cur.fetchone()[0]
    if stock <= 0:
        return False
    cur.execute("UPDATE inventory SET quantity_available = %s, quantity_sold = quantity_sold + 1 "
                "WHERE id = %s", (stock - 1, item))
    return True


def run(mode, dsn):
    item, actor = reset(dsn), str(uuid.uuid4())
    barrier, per_worker, unexpected = threading.Barrier(WORKERS + 1), [], []

    def worker():
        c = psycopg2.connect(dsn); cur = c.cursor()
        lat, sold = [], 0
        barrier.wait()
        for _ in range(ATTEMPTS):
            t0 = time.perf_counter()
            try:
                sold += attempt(mode, cur, item, actor)
                c.commit()
            except psycopg2.errors.RaiseException as e:
                c.rollback()
                if "Insufficient stock" not in str(e):
                    unexpected.append(str(e))
            except Exception as e:
                c.rollback(); unexpected.append(repr(e))
            lat.append((time.perf_counter() - t0) * 1000)
        c.close()
        per_worker.append((lat, sold))

    threads = [threading.Thread(target=worker) for _ in range(WORKERS)]
    for t in threads: t.start()
    barrier.wait()
    t0 = time.perf_counter()
    for t in threads: t.join()
    wall = time.perf_counter() - t0

    c = psycopg2.connect(dsn); cur = c.cursor()
    cur.execute("SELECT quantity_available, quantity_sold FROM inventory WHERE id = %s", (item,))
    remaining, sold = cur.fetchone()
    cur.execute("SELECT count(*) FROM audit_logs"); audits = cur.fetchone()[0]
    c.close()

    lat = sorted(x for l, _ in per_worker for x in l)
    total = WORKERS * ATTEMPTS
    return {"mode": mode, "attempts": total, "reported_sales": sum(s for _, s in per_worker),
            "recorded_sold": sold, "remaining": remaining, "oversold": max(0, sold - STOCK),
            "audit_rows": audits, "unexpected_errors": unexpected, "wall_s": round(wall, 4),
            "ops_per_s": round(total / wall), "p50_ms": round(statistics.median(lat), 3),
            "p99_ms": round(lat[int(total * 0.99) - 1], 3), "max_ms": round(lat[-1], 3)}


def sh(*cmd):
    try: return subprocess.run(cmd, capture_output=True, text=True).stdout.strip()
    except OSError: return ""


def environment(dsn):
    c = psycopg2.connect(dsn); cur = c.cursor(); pg = {}
    for k in ("server_version", "shared_buffers", "synchronous_commit", "fsync", "max_connections",
              "default_transaction_isolation"):
        cur.execute("SHOW " + k); pg[k] = cur.fetchone()[0]
    c.close()
    mac = platform.system() == "Darwin"
    return {"cpu": sh("sysctl", "-n", "machdep.cpu.brand_string") if mac else platform.processor(),
            "logical_cores": os.cpu_count(),
            "ram_gib": round(os.sysconf("SC_PAGE_SIZE") * os.sysconf("SC_PHYS_PAGES") / 2**30, 1),
            "os": f"{platform.system()} {platform.release()} {platform.machine()}",
            "python": platform.python_version(), "psycopg2": psycopg2.__version__, "postgres": pg,
            "client": "same machine as the server, TCP loopback"}


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--dsn", required=True)
    ap.add_argument("--runs", type=int, default=20)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    run("atomic", a.dsn)  # warm-up, discarded
    runs = [dict(run=i + 1, **run(m, a.dsn)) for i in range(a.runs) for m in ("naive", "atomic")]
    summary = {}
    for m in ("naive", "atomic"):
        r = [x for x in runs if x["mode"] == m]
        summary[m] = {"runs": len(r)}
        for k in ("ops_per_s", "p50_ms", "p99_ms", "oversold"):
            v = [x[k] for x in r]
            summary[m][k] = {"median": statistics.median(v), "min": min(v), "max": max(v)}
        summary[m]["unexpected_errors"] = sum(len(x["unexpected_errors"]) for x in r)
    out = {"generated_utc": datetime.now(timezone.utc).isoformat(timespec="seconds"),
           "workload": {"stock": STOCK, "workers": WORKERS, "attempts_per_worker": ATTEMPTS},
           "environment": environment(a.dsn), "summary": summary, "runs": runs}
    json.dump(out, open(a.out, "w"), indent=2)
    print(json.dumps({"environment": out["environment"], "summary": summary}, indent=1))
