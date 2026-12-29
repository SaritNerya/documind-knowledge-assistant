/**
 * הפיכת Markdown מרונדר (ה-DOM שבמסך) לטקסט להעתקה: "כמו שהוא מוצג", בלי ** ו-$.
 *
 * מחזיר שני פורמטים, כמו שהדפדפן עושה כשמסמנים ומעתיקים:
 * text - טקסט נקי, לעורך טקסט, וואטסאפ וכד'. רשימות מקבלות • או מספר, טבלה מופרדת בטאבים.
 * html - עם העיצוב (מודגש, רשימות, טבלאות), ל-Word, Google Docs ומייל.
 *
 * נוסחה של KaTeX מכילה גם MathML נסתר וגם HTML לתצוגה, כך שהעתקה רגילה מכפילה אותה.
 * במקומה שמים את מקור ה-TeX שלה (בלי הדולרים), שהוא הייצוג הטקסטואלי היחיד שלא מאבד מידע.
 */

const BLOCK_TAGS = new Set([
  "P", "DIV", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "H5", "H6", "TABLE", "PRE", "UL", "OL", "HR",
]);

/** מקור ה-TeX של נוסחה מרונדרת, מתוך ה-annotation ש-KaTeX שומר ב-MathML */
function texOf(katexEl) {
  const annotation = katexEl.querySelector('annotation[encoding="application/x-tex"]');
  return (annotation?.textContent ?? katexEl.textContent).trim();
}

/** ממיר צומת DOM לרשימת "בלוקים" של טקסט. indent - רמת הקינון ברשימות */
function toText(node, indent = 0) {
  if (node.nodeType === Node.TEXT_NODE) {
    // react-markdown משאיר "\n" בין אלמנטים; בתוך שורה רווחים ושורות חדשות הם רווח אחד
    return node.textContent.replace(/\s+/g, " ");
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const el = node;
  if (el.classList.contains("katex-display")) return `\n\n${texOf(el)}\n\n`;
  if (el.classList.contains("katex")) return texOf(el);

  switch (el.tagName) {
    case "BR":
      return "\n";
    case "HR":
      return "\n\n―――\n\n";
    case "PRE":
      return `\n\n${el.textContent.replace(/\n$/, "")}\n\n`;
    case "INPUT":
      // רשימת משימות של GFM
      return el.type === "checkbox" ? (el.checked ? "☑ " : "☐ ") : "";
    case "UL":
    case "OL":
      return `\n\n${listToText(el, indent)}\n\n`;
    case "TABLE":
      return `\n\n${tableToText(el)}\n\n`;
  }

  const inner = childrenToText(el, indent);
  return BLOCK_TAGS.has(el.tagName) ? `\n\n${inner}\n\n` : inner;
}

function childrenToText(el, indent) {
  return [...el.childNodes].map((child) => toText(child, indent)).join("");
}

function listToText(list, indent) {
  const pad = "  ".repeat(indent); // NBSP, כדי שניקוי הרווחים בקצות השורות לא ימחק את ההזחה
  const start = Number(list.getAttribute("start") ?? 1);
  return [...list.children]
    .filter((li) => li.tagName === "LI")
    .map((li, i) => {
      const marker = list.tagName === "OL" ? `${start + i}.` : "•";
      // פסקאות בתוך פריט (רשימה "רופפת") ורשימה מקוננת: כל אחת בשורה משלה, בלי שורות ריקות
      const body = collapse(childrenToText(li, indent + 1)).replace(/\n+/g, "\n");
      return `${pad}${marker} ${body}`;
    })
    .join("\n");
}

function tableToText(table) {
  return [...table.querySelectorAll("tr")]
    .map((row) => [...row.children].map((cell) => collapse(childrenToText(cell, 0))).join("\t"))
    .join("\n");
}

/** מנקה רווחים בקצות השורות, ומשאיר לכל היותר שורה ריקה אחת בין בלוקים */
function collapse(text) {
  return text
    .split("\n")
    .map((line) => line.replace(/^ +| +$/g, "")) // רק רווח רגיל: ההזחה של רשימה מקוננת היא NBSP ונשמרת
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\n+|\n+$/g, "");
}

/** HTML מעוצב: עותק של התוכן, כשכל נוסחה מוחלפת במקור ה-TeX שלה */
function toHtml(clone, dir) {
  clone.querySelectorAll(".katex-display, .katex").forEach((el) => {
    if (!clone.contains(el)) return; // katex שבתוך katex-display שכבר הוחלף
    const tag = el.classList.contains("katex-display") ? "p" : "span";
    const replacement = document.createElement(tag);
    replacement.textContent = texOf(el);
    el.replaceWith(replacement);
  });
  return `<div dir="${dir}">${clone.innerHTML}</div>`;
}

/**
 * הטקסט של אלמנט כמו שהוא מוצג, בשני פורמטים: { text, html }.
 * exclude - סלקטור של מה שמוצג אבל לא שייך להעתקה (למשל מספרי הערות שוליים).
 * עובדים על עותק, כך שה-DOM שבמסך לא משתנה.
 */
export function renderedContent(root, { exclude } = {}) {
  const clone = root.cloneNode(true);
  if (exclude) clone.querySelectorAll(exclude).forEach((el) => el.remove());
  const text = collapse(childrenToText(clone, 0)); // לפני toHtml, שמשנה את העותק
  return { text, html: toHtml(clone, getComputedStyle(root).direction) };
}
