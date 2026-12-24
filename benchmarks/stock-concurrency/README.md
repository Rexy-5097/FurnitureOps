# Stock procedure concurrency benchmark

Does [`decrement_stock_atomic`](../../supabase/atomic_stock_rpc.sql) prevent overselling under contention, and how fast is it?

50 clients start together and make 20 purchase attempts each (1,000 total) against one item with 500 units. The baseline reads the stock and then writes back the value minus one, with no lock.

## Results

20 runs per mode, median with the lowest and highest run in brackets. Raw per-run data: [`results/apple-m4.json`](results/apple-m4.json).

| | Read-then-write baseline | `decrement_stock_atomic` |
|---|---|---|
| Units oversold | 500 in every run | **0 in every run** |
| Audit rows written | 0 (it has no audit step) | 500, one per sale |
| Attempts per second | 6,824 (6,548 to 7,226) | 8,402 (7,808 to 8,896) |
| Median latency | 4.4 ms (4.1 to 4.7) | 2.3 ms (2.1 to 2.7) |
| p99 latency | 31.5 ms (26.8 to 40.7) | 33.6 ms (30.2 to 40.1) |

## Environment

Apple M4 (10 cores), 16 GB RAM, macOS (Darwin 27.2.0), PostgreSQL 14.22 with default settings (`fsync` and `synchronous_commit` on), Python 3.14.4, psycopg2 2.9.13. Client and server ran on the same machine.

## What this does not show

- **It is not the live app.** The deployed purchase queue (`src/lib/inventory-queue.ts`) uses a compare-and-swap update and does not call this procedure.
- **The speeds are not a like-for-like comparison.** Once the 500 units are gone, the procedure rejects the other 500 attempts without writing, while the baseline writes on all 1,000. Read the throughput as attempts per second, not sales per second.
- **There is no network latency**, and Row Level Security and the `auth.users` foreign key are left out (see [`setup.sql`](setup.sql)).
- On macOS, `fsync` does not force data through the drive's own cache, so commits can be faster than on a Linux server.

## Run it

Use an empty throwaway database: the script truncates `inventory` and `audit_logs`.

```bash
pip install psycopg2-binary
createdb stockbench
psql -d stockbench -f benchmarks/stock-concurrency/setup.sql
psql -d stockbench -f supabase/atomic_stock_rpc.sql
python benchmarks/stock-concurrency/bench.py --dsn "dbname=stockbench" --runs 20 --out results.json
```
