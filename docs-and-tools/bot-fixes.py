"""Corrections of informationToBot against the Arabic screens (list and reasons: METADATA-REVIEW.md).
  python -I -X utf8 docs-and-tools/bot-fixes.py            dry run: every text must be found exactly once in its item
  python -I -X utf8 docs-and-tools/bot-fixes.py --apply    write metadata/ (only after the user approved the list)"""
import json, pathlib, sys
sys.stdout.reconfigure(encoding='utf-8')
M = pathlib.Path(__file__).resolve().parent.parent / 'metadata'
AFTER = 'שני ניסיונות; אחרי ניסיון שגוי ראשון מוצג רמז, ואחרי הניסיון השני'
START = 'שני ניסיונות; רמז זמין מההתחלה (כפתור "אפשר רמז?"), ואחרי הניסיון השני'
NONE = 'שני ניסיונות, ללא רמז; אחרי הניסיון השני'
FIX = [
    ('01-001', 'קלף "נפח" (תמונת אבן)', 'קלף "נפח" (תמונת שני כלי מדידה עם מים ואבן בכל אחד)'),
    ('01-004', AFTER, NONE), ('01-005', AFTER, NONE),
    ('01-008', 'חול נשפך מכוס מדידה לכוס מדידה נוספת', 'חול נשפך מכוס מדידה לצנצנת זכוכית'),
    ('02-005', 'בחירה אחת מ-2 (מסומנת "א.").', 'בחירה אחת מ-2.'),
    ('03-001', AFTER, START), ('03-002', AFTER, START), ('03-003', AFTER, START), ('03-004', AFTER, START),
    ('06-001', 'לוחץ על שורת בדיקה ולוחץ "צדקתי?"', 'בוחר אחד מארבעת הכפתורים "בדיקה 1-4" שליד הטבלה ולוחץ "צדקתי?"'),
    ('06-001', 'אבקת קקאו נשפכת מכף אל ערימה', 'אבקת קקאו נשפכת מצנצנת זכוכית לכוס מדידה'),
    ('06-001', 'חוקרים במעבדה מתבוננים במיכלי בדיקה', 'מכונה במפעל ממלאת צנצנות באבקת קקאו'),
    ('07-001', 'אחרי ניסיון שגוי ראשון מוצג רמז, ואחרי', 'אחרי ניסיון שגוי ראשון מוצג רמז (בסעיף ג הרמז זמין מההתחלה), ואחרי'),
]
bad = 0
for f in sorted(M.glob('*-0?.json')):
    raw = f.read_bytes().decode('utf-8')
    for key, old, new in FIX:
        if not f.stem.endswith('-' + key[:2]):
            continue
        it = next(i for i in json.loads(raw)['subContent'] if i['id'].rstrip('/').endswith('-' + key))
        old_bot = it['informationToBot']
        if old_bot.count(old) != 1:
            print('NOT FOUND ONCE', key, old_bot.count(old), old); bad += 1; continue
        a, b = (json.dumps(x, ensure_ascii=False) for x in (old_bot, old_bot.replace(old, new)))
        if raw.count(a) != 1:
            print('NOT UNIQUE IN FILE', key); bad += 1; continue
        raw = raw.replace(a, b); print('ok', key, '|', old, '=>', new)
    if '--apply' in sys.argv and not bad:
        f.write_bytes(raw.encode('utf-8'))
sys.exit(1 if bad else 0)
