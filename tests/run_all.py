#!/usr/bin/env python3
"""Run every test in tests/. Exit code 1 if any fails. Usage: python3 tests/run_all.py [pattern]"""
import subprocess, sys, re, time
from pathlib import Path
here = Path(__file__).parent
pat = sys.argv[1] if len(sys.argv) > 1 else ''
bad = []
for f in sorted(here.glob('t[0-9][0-9]_*.py')):
    if pat and pat not in f.name: continue
    t = time.time()
    r = subprocess.run([sys.executable, str(f)], capture_output=True, text=True, timeout=900)
    o = r.stdout + r.stderr
    # a test fails on a non-zero exit, a FAIL line, a page error, or a non-empty "errors" list
    fails = [l for l in o.splitlines() if re.search(r'\bFAIL\b|PAGEERR|Traceback|errors?:? \[[^\]]', l)]
    ok = r.returncode == 0 and not fails
    print(('PASS ' if ok else 'FAIL ') + f.name + f'  ({time.time()-t:.0f}s)')
    if not ok:
        bad.append(f.name); print('\n'.join('   ' + l for l in (fails or o.splitlines()[-6:])[:8]))
print(f'\n{len(bad)} failed' if bad else '\nall passed')
sys.exit(1 if bad else 0)
