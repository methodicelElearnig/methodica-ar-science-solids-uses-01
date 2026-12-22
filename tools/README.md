# כלי ההמרה למבנה מערכת ה-QA — `merge_component_v2.py`

הכלי ממיר רכיב (`component-NN/`) שבנוי מעלי-שקף נפרדים (`sXX/{index.html, css/, js/, assets/}`) לעמוד אחד לרכיב:
`<section data-screen="sXX" id="sXX">` לכל שקף, `window.goTo(idOrIndex)`, `window.__qaReviewMode`, והעברת
`catalog-next` / `catalog-prev` בקצוות הרכיב. הכלי אינו תלוי ביחידה מסוימת, ואינו מכיר מספרי שקפים או שמות רכיבים.

## מבנה סביבת העבודה (הפרדה בין מקור, כלי ופלט)
```
source/            צילום קפוא של main (commit ב-source.commit). מקור האמת, לא נערך.
shachar-original/  צילום קפוא של הבראנץ' של שחף (להשוואה בלבד)
tool/              הכלי, סקריפטי הבדיקה והתיעוד (הקובץ הזה)
out/               הפלט המומר: component-NN/ + _reports/component-NN.json
nav/               עמוד ניווט חיצוני (לא חלק מהפלט)
compare/           צילומי מסך, דוחות JSON וממשק ההשוואה
reports/           דוחות (פיילוט, דוח סופי)
```
הכלי לא כותב לתיקיית המקור ולא מוסיף shell, דיווח או xAPI לפלט.

## הפעלה על יחידה חדשה

דרישות: Python 3.9+. לבדיקות: Node 18+, `npm i` בתיקיית העבודה (`package.json`: playwright-core, pixelmatch, pngjs) ו-Google Chrome.

1. מצלמים את היחידה לתיקייה קפואה (לא עובדים על ה-checkout החי):
   ```bash
   mkdir source-<unit> && git -C <unit-repo> archive <commit> | tar -x -C source-<unit>
   ```
2. ממירים את כל הרכיבים, או רכיב אחד:
   ```bash
   python3 tool/convert_unit.py source-<unit> --out out-<unit>
   python3 tool/merge_component_v2.py source-<unit>/component-04 --out out-<unit>
   ```
   הפלט: `out-<unit>/component-NN/{index.html, css/style.css, js/main.js, js/motion.js, js/a11y.js, assets/}` ו-`_reports/`.
3. קוראים את `_reports/component-NN.json` (שדה `warnings`). משמעות האזהרות השכיחות בטבלה למטה.
4. מעלים שרתים לצפייה (מקור / מומר): `./serve-all.sh` (יש להתאים את הנתיבים בסקריפט ליחידה), ופותחים `/__nav/`.
5. מריצים את סוללת הבדיקות (למטה). רק כשהכול ירוק, או שהפערים מוסברים, מעבירים את `out-<unit>/` הלאה.
6. המרה חוזרת על אותו מקור מפיקה פלט זהה ברמת הבייט (אין חותמות זמן): `diff -r` בין שתי הרצות ריק.

### מה הכלי מניח על התבנית
- תיקיות הרכיבים נקראות `component-NN` ותיקיות העלים `s<מספר>` (תבנית השמות של משפחת 720). זו ההנחה היחידה על שמות; הכלי לא מכיר מספרי שקפים או רכיבים ספציפיים.
- כל עלה הוא `index.html` עם `<section class="screen" data-screen id>` אחד בתוך `#app`, וקישורים רגילים ל-`css/*.css` ו-`js/*.js`.
- מוסכמות משפחת 720, בשימוש רק בשכבת ה-QA: `.btn-continue` ו-`.scq-back` (פתיחת נעילות ב-review mode), `[id$="-popup"]`, `.m-popup` (מנוע התנועה).
  עלה שחורג מהן עובר המרה, אבל review mode לא יפתח בו כפתורים לא סטנדרטיים.
- קוד עלה שניגש ל-`window.parent` או ל-`postMessage` לא משתנה.

## מה הכלי עושה, ובמה הוא נמנע בכוונה
| תחום | התנהגות |
|---|---|
| נכסים | נתיב ושם זהים עם בתים זהים → משותף. אותו שם עם בתים שונים → `assets/<dir>/<leaf>/<name>` וכל ההפניות מתעדכנות (HTML, CSS, JS). המיפוי ב-`_reports`. |
| CSS | כל כלל מקבל `:where(#sNN, [data-leaf="sNN"])` (ספציפיות 0, ה-cascade הפנימי נשמר). כללי `html/body/:root/#app/*` נשארים גלובליים **רק אם כל העלים נושאים אותו כלל זהה**. אחרת הם מוגבלים לעלים שיש להם אותו (`html/body[data-active-leaf]`, `#app[data-active]`, `:where(html[data-active-leaf=…] *)`). כללים שמעוגנים ב-id של שקף אחר (שאריות תבנית) מסוננים. |
| JS | כל עלה רץ בתוך פונקציה משלו, באתחול עצל בכניסה ראשונה. `document` מוגבל לעלה (שאילתות, מאזיני מקלדת/עכבר פעילים רק לעלה הפעיל, `body.appendChild` לשכבה של העלה). מזהים שמתנגשים מקבלים תחילית `<leaf>-`, ו-`el.id` ממשיך להחזיר את השם המקורי. |
| משתני `window` | במקור כל עלה רץ ב-window משלו. גלובלים שה-JS של עלה כותב אליהם (`window.X =`) מוחלפים בכניסה וביציאה מהעלה (למשל `window.lomdaState`). פונקציות בשם ייחודי (`s6GetResult`) נשארות נגישות. |
| מנוע תנועה | **הכלי לא משדרג ולא בוחר מנוע.** קבצי `motion.js` זהים → מועתקים כמות שהם. שונים → כל וריאנט נשמר ללא שינוי בתוך IIFE, וכל עלה רץ עם הוריאנט שלו. `a11y.js` שונה בין עלים = שגיאה. |
| חזרה אחורה | אין איפוס ואין שימור מיוחד: ה-shell המקורי מחזיק כל שקף חי ורק מציג אותו שוב, ולכן גם בפלט עלה חוזר בדיוק במצב שעזבנו (תשובות, ניסיונות, משוב, רמזים, השלמה). |
| QA | `window.__qaReviewMode` פותח נעילות רק כשהוא מוגדר. בלעדיו ההתנהגות זהה למקור. |
| דיווח / xAPI | הכלי לא מוסיף ולא משנה אף שורת דיווח. שורות ה-JS שנוגעות ב-`lomdaState`, `xapi`, `sessionStorage`, `postMessage`, `*GetResult/*GetState`, `catalog*` נשארות זהות תו-בתו (`tool/reportdiff.py`). |

### אזהרות נפוצות ב-`_reports`
| אזהרה | משמעות / פעולה |
|---|---|
| `:root block differs … gated`, `rule(s) exist in only some leaves` | לעלים יש כללי `html/body/#app/*` שונים. הכלי הגביל אותם לעלה. אין פעולה. |
| `motion.js has N variants` | לעלים שונים יש גרסאות מנוע שונות. כל עלה ממשיך עם שלו. מומלץ לאחד במקור, אך לא חובה. |
| `referenced asset files missing in output` | CSS או HTML מפנים לקובץ שחסר גם במקור. לא נוצר מההמרה. |
| `duplicate ids remain in output` | id כפול שקיים כבר בעלה המקורי. |
| `dynamic asset path building` | נתיב נכס שנבנה בזמן ריצה בעלה שהנכסים שלו הוחלפו. לבדוק ידנית. |

## בדיקות (`tool/`)
| סקריפט | מה בודק |
|---|---|
| `compare.mjs <רכיבים>` | מצב פתיחה של כל שקף, מקור מול מומר (פיקסלים, שגיאות Console, 404). |
| `fulltest.mjs <רכיבים> [שקף]` | תסריט משתמש גנרי זהה בשני הצדדים: לחיצה על כל פקד, סריקת כל התשובות עם בדיקה, גרירה, לחיצת המשך, ומסע חזרה אחורה. אחרי כל צעד נבדקים מצב ה-DOM, `window.lomdaState` וכל `*GetResult/*GetState`, כל כתיבה ל-storage / fetch / xhr / beacon / postMessage, ופיקסלים. |
| `reportdiff.py` | שורות הקוד שנוגעות בשכבת הדיווח, מקור מול מומר. |
| `unitnav.mjs` | כל הרכיבים, מעבר בין רכיבים, `catalog-next/prev`, מצב רגיל מול מצב QA, ונעילות. |
| `navtest.mjs` | ניווט בתוך הרכיב, מקשי חיצים, זליגה בין שקפים. |
| `interact.mjs`, `styldiff.mjs` | תרחישים ממוקדים, והשוואת סגנון מחושב לשקף ספציפי (כלי אבחון). |

כלי הבדיקה מניחים שרתים: מקור על 8753, מומר על 8752 (`./serve-all.sh`).

## מגבלות ידועות
ראו `reports/FINAL-REPORT.md`.
