import { useEffect, useRef, useState } from "react";
import { copyText } from "../clipboard";

const FEEDBACK_MS = 2000; // כמה זמן מוצג "הועתק" לפני שהכפתור חוזר למצבו הרגיל

function CopyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  );
}

// סימן ה-Markdown המקובל: M וחץ למטה בתוך מסגרת
function MarkdownIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M6 15V9l2.5 3L11 9v6" />
      <path d="M16 9v6m-2.5-2.5L16 15l2.5-2.5" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M5 12.5 10 17 19 7" />
    </svg>
  );
}

/**
 * כפתור אייקון קטן שמעתיק טקסט ללוח, ומראה וי לשתי שניות אחרי הצלחה.
 * text  - הטקסט להעתקה: מחרוזת, { text, html } להעתקה עם עיצוב,
 *         או פונקציה שמחזירה אחד מהם (מחושבת רק בלחיצה, למשל מתוך ה-DOM המרונדר).
 * label - התיאור לקורא מסך ולטולטיפ (למשל "העתקת התשובה").
 * icon  - "copy" (ברירת מחדל) או "markdown".
 */
export default function CopyButton({ text, label = "העתקה", icon = "copy" }) {
  const [status, setStatus] = useState("idle"); // "idle" | "copied" | "failed"
  const timer = useRef(null);

  // ניקוי הטיימר אם הרכיב נעלם לפני שעברו שתי השניות
  useEffect(() => () => clearTimeout(timer.current), []);

  async function handleClick() {
    try {
      await copyText(typeof text === "function" ? text() : text);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setStatus("idle"), FEEDBACK_MS);
  }

  const message = { copied: "הועתק", failed: "ההעתקה נכשלה" }[status];

  return (
    <button
      type="button"
      className={`icon-button copy-button is-${status}`}
      onClick={handleClick}
      aria-label={label}
      title={message ?? label}
    >
      {status === "copied" ? <CheckIcon /> : icon === "markdown" ? <MarkdownIcon /> : <CopyIcon />}
      {/* הודעה לקורא מסך, ומופיעה גם לעין ליד האייקון */}
      <span className="copy-status" aria-live="polite">{message}</span>
    </button>
  );
}
