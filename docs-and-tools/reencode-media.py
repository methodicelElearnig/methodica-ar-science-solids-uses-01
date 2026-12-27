#!/usr/bin/env python3
"""Re-encode the unit's images and clips from the ORIGINALS in the converter output, keeping every
file's real type and name (PNG stays PNG, JPEG stays JPEG, MP4 stays MP4 — BOOT-AND-RESUME-HARDENING
§2.4-2.5), downsized to FACTOR x the box each one is drawn in.

Image half ported from methodica-science-materials-climate-01/docs-and-tools/reencode-media.py
(2026-12-03). What is different here: the component folders are written by the platform pass, so this
script (a) always starts from the converter output, never from an already re-encoded file, and
(b) records every result in platform-pass/media-map.json {output path: {src_sha1, out_sha1}}. The pass
keeps a re-encoded file only while the converter still delivers the same original; when an original
changes the pass says CHANGED MEDIA and this script is run again.

The files keep their NAMES: this unit was never deployed, so every media URL is new. After the first
deployment a changed image or clip needs a new name (guide §15.2 rule 6).

Never shipped. Run from the unit root, then run the pass:

    python -I docs-and-tools/reencode-media.py --in <dir holding component-NN> --dry-run
    python -I docs-and-tools/reencode-media.py --in <dir holding component-NN> --apply
    python -I docs-and-tools/platform-pass/apply.py --in <dir holding component-NN>

Rules:
  * images: only files >= 100 KB; SVG never touched
  * target size = factor x the largest box in media-display-boxes.json (cover rule: the larger of the
    two ratios), never upscaled; a shrink below 10 % is skipped. factor is 2, or the file's own
    "factor" in the boxes file (objects the learner moves or enlarges on the lab screens: 4)
  * PNG: LANCZOS resize -> libimagequant 256-colour palette (dithered, alpha kept, quality floor 70 —
    an image that cannot reach it stays 24-bit) -> oxipng -o4 --strip safe
  * JPEG: LANCZOS resize -> Pillow quality 82, progressive, optimize, EXIF dropped
  * MP4: libx264 high, preset slow, crf 23, maxrate 500k, bufsize 1000k, yuv420p, +faststart, even
    dimensions; audio dropped unless the boxes file says "audio": true (then AAC 96k)
  * an output that is not smaller than its input is discarded ("kept"), and so is a JPEG that was
    only re-encoded (not resized) for less than 10 %
"""
import hashlib, json, shutil, subprocess, sys, tempfile
from pathlib import Path

from PIL import Image, ImageOps
import imagequant

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
sys.path.insert(0, str(HERE / 'platform-pass'))
import apply as platform_pass                      # noqa: E402  (the pass decides where each file lands)

BOXES = json.loads((HERE / 'media-display-boxes.json').read_text('utf-8'))['boxes']
MAP_OUT = HERE / 'platform-pass' / 'media-map.json'
ROWS_OUT = HERE / 'reencode-rows.md'
UNIT = platform_pass.UNIT

PNG_MIN_Q, PNG_MAX_Q, JPG_Q = 70, 95, 82
MIN_SHRINK = 0.90
MIN_BYTES = 100 * 1024
VIDEO_ARGS = ['-c:v', 'libx264', '-profile:v', 'high', '-preset', 'slow', '-crf', '23',
              '-maxrate', '500k', '-bufsize', '1000k', '-pix_fmt', 'yuv420p', '-movflags', '+faststart']


def sha1(b):
    return hashlib.sha1(b).hexdigest()


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f'{cmd[0]} failed: {r.stderr[-800:]}')
    return r.stdout


def target_scale(key, nat_w, nat_h):
    b = BOXES.get(key)
    if not b:
        return 1.0, None
    s = max(b['w'] / nat_w, b['h'] / nat_h)        # cover: the larger ratio
    return min(1.0, b.get('factor', 2) * s), b


def encode_image(src, key, tmp):
    im = Image.open(src); im.load()
    fmt, nat = im.format, im.size
    ext = Path(key).suffix.lower()
    if (fmt == 'PNG' and ext != '.png') or (fmt == 'JPEG' and ext not in ('.jpg', '.jpeg')) or fmt not in ('PNG', 'JPEG'):
        return None, nat, nat, None, f'skipped: format {fmt} under extension {ext}'
    scale, box = target_scale(key, *nat)
    params, resized, work = [], False, im
    new = nat
    if scale < MIN_SHRINK:
        new = (max(1, round(nat[0] * scale)), max(1, round(nat[1] * scale)))
        work = ImageOps.exif_transpose(im).resize(new, Image.LANCZOS)
        resized = True
        params.append(f"LANCZOS to {box.get('factor', 2)} x box {box['w']}x{box['h']}")
    out = tmp / ('o' + ext)
    if fmt == 'PNG':
        rgba = work.convert('RGBA')
        try:
            q = imagequant.quantize_pil_image(rgba, dithering_level=1.0, max_colors=256,
                                              min_quality=PNG_MIN_Q, max_quality=PNG_MAX_Q)
            q.save(out, 'PNG', optimize=True)
            params.append(f'libimagequant 256 colours q{PNG_MIN_Q}-{PNG_MAX_Q}')
        except RuntimeError:
            (rgba if im.mode in ('RGBA', 'LA', 'P') else work.convert('RGB')).save(out, 'PNG', optimize=True)
            params.append(f'palette refused below q{PNG_MIN_Q}: kept 24-bit')
        run(['oxipng', '-o', '4', '--strip', 'safe', '-q', str(out)])
        params.append('oxipng -o4')
    else:
        work.convert('RGB').save(out, 'JPEG', quality=JPG_Q, optimize=True, progressive=True)
        params.append(f'JPEG q{JPG_Q} progressive')
    b = out.read_bytes()
    before = src.stat().st_size
    if len(b) >= before or (fmt == 'JPEG' and not resized and len(b) > MIN_SHRINK * before):
        return None, nat, nat, box, 'kept (no gain)'
    return b, nat, new, box, '; '.join(params)


def encode_video(src, key, tmp):
    j = json.loads(run(['ffprobe', '-v', 'error', '-select_streams', 'v:0', '-show_entries',
                        'stream=width,height', '-of', 'json', str(src)]))
    nat = (j['streams'][0]['width'], j['streams'][0]['height'])
    scale, box = target_scale(key, *nat)
    new = nat
    vf = []
    if scale < MIN_SHRINK:
        new = (max(2, round(nat[0] * scale / 2) * 2), max(2, round(nat[1] * scale / 2) * 2))
        vf = ['-vf', f'scale={new[0]}:{new[1]}:flags=lanczos']
    audio = ['-c:a', 'aac', '-b:a', '96k'] if (box or {}).get('audio') else ['-an']
    out = tmp / 'o.mp4'
    run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), *vf, *VIDEO_ARGS, *audio,
         '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:v', '+bitexact', '-flags:a', '+bitexact', str(out)])
    b = out.read_bytes()
    if len(b) >= src.stat().st_size:
        return None, nat, nat, box, 'kept (no gain)'
    return b, nat, new, box, f"x264 crf23 maxrate 500k, {'AAC 96k' if '-c:a' in audio else 'no audio'}"


def main(src_root, apply):
    plan = platform_pass.plan_assets(src_root)
    todo = {}                                      # output key -> source file
    for part, files in plan.items():
        for rel, (action, _, _) in files.items():
            if action == 'copy':
                todo[f'{UNIT}-{part}/assets/{rel}'] = src_root / f'component-{part}' / 'assets' / rel
            elif action == 'hoist':
                todo.setdefault(f'unit-assets/{rel}', src_root / f'component-{part}' / 'assets' / rel)
    rows, media_map, before_total, after_total = [], {}, 0, 0
    for key in sorted(todo):
        src = todo[key]
        ext = src.suffix.lower()
        if ext not in ('.png', '.jpg', '.jpeg', '.mp4'):
            continue
        before = src.stat().st_size
        short = key.replace(UNIT + '-', '')
        if ext != '.mp4' and before < MIN_BYTES:
            continue
        tmp = Path(tempfile.mkdtemp())
        try:
            b, nat, new, box, how = (encode_video if ext == '.mp4' else encode_image)(src, short, tmp)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)
        after = len(b) if b else before
        before_total += before; after_total += after
        if b:
            media_map[key] = {'src_sha1': sha1(src.read_bytes()), 'out_sha1': sha1(b)}
            if apply:
                (ROOT / key).parent.mkdir(parents=True, exist_ok=True)
                (ROOT / key).write_bytes(b)
        boxtxt = f"{box['w']}x{box['h']}" if box else 'none: native kept'
        rows.append(f'| `{short}` | {before:,} | {after:,} | {nat[0]}x{nat[1]} | {new[0]}x{new[1]} | {boxtxt} | {how} |')
        print(f'{short:52} {before:>10,} -> {after:>10,}  {nat[0]}x{nat[1]} -> {new[0]}x{new[1]}  {how}')
    if apply:
        MAP_OUT.write_text(json.dumps(media_map, indent=1, sort_keys=True) + '\n', 'utf-8', newline='\n')
        ROWS_OUT.write_text('| file | bytes before | bytes after | px before | px after | drawn box | how |\n|---|---|---|---|---|---|---|\n'
                            + '\n'.join(rows) + '\n', 'utf-8', newline='\n')
    print(f'\n{len(rows)} files, {before_total:,} -> {after_total:,} bytes ({before_total - after_total:,} saved)'
          + ('' if apply else ' (dry run: nothing written)'))


if __name__ == '__main__':
    args = sys.argv[1:]
    if '--in' not in args or ('--apply' not in args and '--dry-run' not in args):
        sys.exit(__doc__)
    main(Path(args[args.index('--in') + 1]).resolve(), '--apply' in args)
