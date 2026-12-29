import Markdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";
import { normalizeMathDelimiters } from "../markdown";

// בלי rehype-raw: HTML שהמודל כותב מוצג כטקסט ולא מרונדר. react-markdown גם מנקה כתובות
// מסוכנות (javascript: וכד'), ו-KaTeX רץ בלי trust, כך ש-\href ו-\url לא יוצרים קישורים.
const remarkPlugins = [remarkGfm, remarkMath, remarkBreaks];
const rehypePlugins = [[rehypeKatex, { throwOnError: false, strict: "ignore" }]];

const components = {
  // קישור בתשובה נפתח בלשונית חדשה, כדי לא לעזוב את השיחה
  a: ({ href, children }) => (
    <a href={href} target="_blank" rel="noreferrer">
      {children}
    </a>
  ),
  // טבלה רחבה נגללת בתוך הכרטיס במקום לשבור את הפריסה
  table: ({ children }) => (
    <div className="md-table">
      <table>{children}</table>
    </div>
  ),
};

/** טקסט Markdown עם נוסחאות (KaTeX). מחזיר רק את האלמנטים, בלי עטיפה, כדי שהקורא יקבע את המיכל */
export default function MarkdownText({ text }) {
  return (
    <Markdown remarkPlugins={remarkPlugins} rehypePlugins={rehypePlugins} components={components}>
      {normalizeMathDelimiters(text)}
    </Markdown>
  );
}
