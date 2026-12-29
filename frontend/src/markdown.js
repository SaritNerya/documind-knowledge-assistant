/**
 * remark-math מכיר רק $...$ ו-$$...$$. המודל כותב לפעמים \(...\) ו-\[...\], וב-Markdown
 * "\[" הוא סתם "[" עם escape, כך שהנוסחה הייתה מוצגת כטקסט. ממירים אותם לדולרים לפני הרינדור.
 */
export function normalizeMathDelimiters(text) {
  return text
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, math) => `\n$$\n${math.trim()}\n$$\n`)
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, math) => `$${math.trim()}$`);
}
