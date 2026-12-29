"""פענוח תשובת המודל: LaTeX עם לוכסן יחיד בתוך JSON לא אמור להיהרס."""
import json
from types import SimpleNamespace

import pytest

from app.services import llm
from app.services.model_json import loads_model_json, repair_backslashes

# פלט אמיתי בצורתו: המודל כתב LaTeX עם לוכסן אחד, ושורות חדשות כ-\n תקין של JSON.
# r-string: הלוכסנים כאן הם בדיוק התווים שהמודל שלח.
RAW_HEBREW_LATEX = (
    r'{"found": true, "needs_web": false, "used": [1, 2], "answer": '
    r'"**הגדרה**: הגבול של פונקציה בשני משתנים מוגדר בעמוד 3.\n\n'
    r'לפי המסמך, $\lim_{(x,y)\to(0,0)} \frac{x^2+y^2}{x^2+y^2} = 1$, '
    r'ולכן \text{lim} קיים.\n'
    r'- תנאי: \(a \neq b\) וגם $\theta \times \sqrt{2} \ne 0$\n'
    r'- נוסחה בשורה נפרדת:\n$$\int_0^1 \beta\,dx \Rightarrow \nabla f$$"}'
)

EXPECTED_ANSWER = (
    "**הגדרה**: הגבול של פונקציה בשני משתנים מוגדר בעמוד 3.\n\n"
    "לפי המסמך, $\\lim_{(x,y)\\to(0,0)} \\frac{x^2+y^2}{x^2+y^2} = 1$, "
    "ולכן \\text{lim} קיים.\n"
    "- תנאי: \\(a \\neq b\\) וגם $\\theta \\times \\sqrt{2} \\ne 0$\n"
    "- נוסחה בשורה נפרדת:\n$$\\int_0^1 \\beta\\,dx \\Rightarrow \\nabla f$$"
)


def test_plain_json_loads_corrupts_the_sample():
    """מתעד את הבאג: json.loads רגיל לא נכשל, אלא מוחק בשקט את \\f ו-\\t."""
    raw = r'{"answer": "**הגדרה**: \frac{x^2+y^2}{x^2+y^2} ו-\text{lim}"}'
    assert json.loads(raw)["answer"] == "**הגדרה**: \x0crac{x^2+y^2}{x^2+y^2} ו-\text{lim}"
    assert loads_model_json(raw)["answer"] == "**הגדרה**: \\frac{x^2+y^2}{x^2+y^2} ו-\\text{lim}"


def test_hebrew_latex_sample_keeps_every_backslash():
    data = loads_model_json(RAW_HEBREW_LATEX)
    assert data["answer"] == EXPECTED_ANSWER
    assert data["found"] is True and data["used"] == [1, 2]
    for control in "\f\t\b\r":
        assert control not in data["answer"]


@pytest.mark.parametrize("value", [
    EXPECTED_ANSWER,
    "שורה ראשונה\nשורה שנייה\tעם טאב, \"מירכאות\" ולוכסן \\ בודד",
    "already escaped: \\frac{1}{2} \\text{x} \\nabla \\\\ newline",
    {"answer": "\\nabla\n\\neq", "used": [1]},
])
@pytest.mark.parametrize("ensure_ascii", [True, False])
def test_valid_json_is_unchanged(value, ensure_ascii):
    """JSON שנכתב נכון (לוכסנים כפולים, \\uXXXX) יוצא בדיוק כמו ב-json.loads."""
    raw = json.dumps(value, ensure_ascii=ensure_ascii)
    assert loads_model_json(raw) == json.loads(raw) == value


@pytest.mark.parametrize("raw, expected", [
    (r'"one\nThe next line"', "one\nThe next line"),      # \n לפני מילה רגילה: שורה חדשה
    (r'"Name:\tValue"', "Name:\tValue"),                   # \t לפני מילה רגילה: טאב
    (r'"a\r\nb"', "a\r\nb"),
    (r'"\u05e9\u05dc\u05d5\u05dd"', "שלום"),               # \uXXXX תקין
    (r'"\underline{x} \uparrow"', "\\underline{x} \\uparrow"),
    (r'"\nu = 3, \tau, \rho"', "\\nu = 3, \\tau, \\rho"),
    (r'"\{x\} \; \% \[ y \]"', "\\{x\\} \\; \\% \\[ y \\]"),
    (r'"\bar{x} \binom{n}{k} \forall"', "\\bar{x} \\binom{n}{k} \\forall"),
])
def test_ambiguous_escapes(raw, expected):
    assert loads_model_json(raw) == expected


def test_repair_is_idempotent_on_its_output():
    once = repair_backslashes(RAW_HEBREW_LATEX)
    assert repair_backslashes(once) == once


def _fake_client(content: str):
    completion = SimpleNamespace(choices=[SimpleNamespace(message=SimpleNamespace(content=content))])
    create = lambda **_: completion  # noqa: E731
    return SimpleNamespace(chat=SimpleNamespace(completions=SimpleNamespace(create=create)))


def test_generate_answer_returns_intact_latex(monkeypatch):
    monkeypatch.setattr(llm, "client", _fake_client(RAW_HEBREW_LATEX))
    chunks = [{"filename": "calc.pdf", "page": 3, "content": "..."}] * 2
    result = llm.generate_answer("מה ההגדרה?", chunks, [], [])
    assert result == {"found": True, "needs_web": False, "used": [1, 2], "answer": EXPECTED_ANSWER}


def test_generate_answer_still_falls_back_on_broken_json(monkeypatch):
    monkeypatch.setattr(llm, "client", _fake_client('{"answer": "חסר סוגר'))
    result = llm.generate_answer("שאלה", [], [], [])
    assert result == {"found": False, "needs_web": False, "used": [], "answer": '{"answer": "חסר סוגר'}
