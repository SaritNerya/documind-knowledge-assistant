"""פענוח JSON שהמודל מחזיר, בלי לאבד LaTeX.

המודל כותב לפעמים LaTeX בתוך מחרוזת JSON עם לוכסן אחד במקום שניים: "\\frac" במקום "\\\\frac".
ב-JSON חלק מהצירופים האלה הם escape חוקי, ולכן json.loads לא נכשל אלא משחית בשקט:
"\\f" הופך ל-form feed ("\\frac" -> "rac"), "\\t" לטאב ("\\text" -> "ext"), "\\b" ל-backspace,
"\\n" לשורה חדשה ("\\nabla" -> "abla"). צירופים אחרים ("\\sqrt", "\\(", "\\{") אינם חוקיים
ב-JSON, ובגללם json.loads נכשל.

repair_backslashes מכפילה לוכסן שהוא כנראה פקודת LaTeX, לפני json.loads:
- escape שאינו חוקי ב-JSON (\\s, \\(, \\{, \\, ...): תמיד LaTeX.
- \\b ו-\\f ואחריהם אות: LaTeX (backspace ו-form feed לא מופיעים בתשובה אמיתית).
- \\u בלי 4 ספרות הקסה: LaTeX (\\underline, \\uparrow).
- \\n, \\t, \\r: שורה חדשה, טאב ו-CR נפוצים בתשובות, ולכן הם LaTeX רק כשהמילה שאחריהם
  היא בדיוק פקודה מוכרת ("\\nabla", "\\text"). "\\nThe" נשאר שורה חדשה ואחריה The.
לוכסן כפול שכבר תקין ("\\\\frac") לא נוגעים בו.
"""
import json
import re

# פקודות LaTeX שמתחילות ב-n, t או r. המילה כולה צריכה להתאים (בלי אותיות נוספות אחריה).
_LATEX_NTR = frozenset({
    # n
    "nabla", "ne", "neq", "neg", "ni", "not", "notin", "nu", "newline", "nolimits",
    "nleq", "ngeq", "nmid", "nsubseteq", "nexists",
    # t
    "text", "textbf", "textit", "textrm", "texttt", "textsf", "times", "theta", "tau",
    "tan", "tanh", "tilde", "to", "top", "triangle", "tfrac", "therefore", "tag", "tt",
    # r
    "rho", "right", "rightarrow", "rangle", "rbrace", "rbrack", "rceil", "rfloor",
    "rm", "rvert", "rVert", "restriction",
})

# כל לוכסן יחד עם מה שבא אחריו, משמאל לימין. "\\\\" נתפס כזוג ולכן לא מפריע לתו שאחריו.
_ESCAPE = re.compile(
    r"\\(?:(?P<unicode>u[0-9a-fA-F]{4})|(?P<word>[A-Za-z]+)|(?P<other>.))",
    re.DOTALL,
)
_VALID_SINGLE = set('"\\/bfnrt')


def _fix(match: re.Match) -> str:
    if match.group("unicode"):
        return match.group(0)
    word = match.group("word")
    if word:
        first = word[0]
        if first in "nrt":
            return "\\" + match.group(0) if word in _LATEX_NTR else match.group(0)
        # \b, \f, \u (בלי הקסה) ואחריהם אותיות, וכל escape לא חוקי שמתחיל באות
        return "\\" + match.group(0)
    char = match.group("other")
    if char in _VALID_SINGLE:
        return match.group(0)
    return "\\" + match.group(0)  # \( \[ \{ \, \; \% ועוד: לא חוקי ב-JSON, ולכן LaTeX


def repair_backslashes(raw: str) -> str:
    """מכפילה לוכסנים של LaTeX בטקסט JSON גולמי, כדי ש-json.loads ישמור אותם."""
    return _ESCAPE.sub(_fix, raw)


def loads_model_json(raw: str):
    """json.loads אחרי תיקון לוכסנים. זורקת json.JSONDecodeError כמו json.loads."""
    return json.loads(repair_backslashes(raw))
