# BenderBase

דשבורד לניהול חלקי הרובוט של קבוצת **RoboBenders**.

**האתר:** https://yeahcodere.github.io/BenderBase/

## מה יש בו
- הוספת חלק עם שם, תיאור, תמונות וקבצי תלת-ממד (אפשר לגרור קבצים לכל מקום בדף)
- סטטוס ייצור: יוצר / לא יוצר / אחר (עם פירוט)
- סטטוס הדפסה: הודפס / לא הודפס / אחר (עם פירוט)
- תצוגה תלת-ממדית ל-STL, 3MF, OBJ, GLB; קבצים אחרים (כמו STEP) אפשר להעלות ולהוריד
- חיפוש, סינון וסיכום

## איפה הקבצים נשמרים
הכול נשמר בריפו הזה, תיקייה לכל חלק:

```
data/parts/<id>/part.json
data/parts/<id>/images/
data/parts/<id>/models/
```

הריפו **ציבורי** — כל אחד באינטרנט יכול לראות ולהוריד את הקבצים. אל תעלו דברים פרטיים.
מחיקה באתר מסירה את הקובץ מהגרסה הנוכחית, אבל הוא נשאר בהיסטוריה של git.

## איך מתחברים (כדי להעלות ולערוך)
צפייה לא דורשת התחברות. כדי לשמור, לוחצים "התחברות" ומדביקים טוקן של GitHub:

- **בעל הריפו:** [Fine-grained token](https://github.com/settings/personal-access-tokens/new) רק לריפו BenderBase, עם `Contents: Read and write`.
- **חבר צוות:** קודם מוסיפים אותו ב-Settings → Collaborators, ואז הוא יוצר [Classic token](https://github.com/settings/tokens/new?scopes=public_repo&description=BenderBase) עם `public_repo`.

## פיתוח מקומי
```
npm install
npm run dev
```

לפני `git push` כדאי להריץ `git pull` — העלאות מהאתר יוצרות commits בריפו.

כל push ל-`main` שמשנה קוד מפרסם את האתר אוטומטית.
