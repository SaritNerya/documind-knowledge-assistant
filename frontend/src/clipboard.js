/**
 * מעתיק טקסט ללוח. מחזיר Promise שמצליח או נכשל.
 *
 * content - מחרוזת (טקסט פשוט), או { text, html } כדי להעתיק גם עם עיצוב:
 *           עורך שמבין HTML (Word, Google Docs, מייל) לוקח את ה-html, וכל השאר את ה-text.
 *
 * navigator.clipboard עובד רק בדף מאובטח (https, או localhost בפיתוח).
 * בדף http רגיל הוא לא קיים, ואז משתמשים בדרך הישנה: execCommand("copy").
 */
export async function copyText(content) {
  const { text, html } = typeof content === "string" ? { text: content } : content;

  if (navigator.clipboard && window.isSecureContext) {
    if (!html) return navigator.clipboard.writeText(text);
    if (typeof ClipboardItem !== "undefined") {
      return navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([text], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
    }
  }

  legacyCopy(text, html);
}

/**
 * העתקה בדרך הישנה. execCommand("copy") מפעיל אירוע copy, ובו קובעים בעצמנו מה נכנס ללוח,
 * כך שגם כאן אפשר להעתיק HTML. ה-textarea הזמני נדרש כי בלי בחירה בדף חלק מהדפדפנים לא מעתיקים.
 */
function legacyCopy(text, html) {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.position = "fixed"; // לא גורם לגלילה של הדף
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();

  function handleCopy(e) {
    e.clipboardData.setData("text/plain", text);
    if (html) e.clipboardData.setData("text/html", html);
    e.preventDefault();
  }
  document.addEventListener("copy", handleCopy);
  try {
    if (!document.execCommand("copy")) throw new Error("copy failed");
  } finally {
    document.removeEventListener("copy", handleCopy);
    textarea.remove();
  }
}
