#!/usr/bin/env python3
"""Convert every component-NN directory of a unit into the QA-tool shape (one merged page per component).

usage: convert_unit.py <unit_dir> --out <out_dir>
  <unit_dir>  a unit checkout containing component-NN/sXX/{index.html,css,js,assets}   (read-only: never modified)
  <out_dir>   created/overwritten: <out_dir>/component-NN/ + <out_dir>/_reports/component-NN.json
The unit shell (root index.html, shell/) is NOT part of the output.  Exit code 1 if any component fails."""
import argparse, subprocess, sys, json
from pathlib import Path

ap = argparse.ArgumentParser()
ap.add_argument('unit_dir', type=Path)
ap.add_argument('--out', type=Path, required=True)
a = ap.parse_args()
tool = Path(__file__).resolve().parent / 'merge_component_v2.py'
comps = sorted(p for p in a.unit_dir.iterdir() if p.is_dir() and p.name.startswith('component-'))
if not comps:
    sys.exit('no component-NN directories in %s' % a.unit_dir)
failed = 0
for c in comps:
    r = subprocess.run([sys.executable, str(tool), str(c), '--out', str(a.out)], capture_output=True, text=True)
    last = [l for l in r.stdout.splitlines() if l.startswith(c.name + ':')]
    print(last[-1] if last else '%s: FAILED\n%s%s' % (c.name, r.stdout[-400:], r.stderr[-400:]))
    failed += r.returncode != 0
tot_w = sum(len(json.loads(p.read_text()).get('warnings', [])) for p in (a.out / '_reports').glob('component-*.json'))
print('%d component(s) converted, %d failed, %d warning(s) (see %s/_reports/)' % (len(comps) - failed, failed, tot_w, a.out))
sys.exit(1 if failed else 0)
