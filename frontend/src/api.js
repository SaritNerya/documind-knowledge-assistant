import { NETWORK_ERROR, friendlyError } from "./errors";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

// "זכור אותי": localStorage נשאר גם אחרי סגירת הדפדפן. אחרת sessionStorage, שנמחק בסגירה.
const TOKEN_KEY = "token";
export const getToken = () => localStorage.getItem(TOKEN_KEY) ?? sessionStorage.getItem(TOKEN_KEY);
export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(TOKEN_KEY);
}
function setToken(token, remember) {
  clearToken();
  (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token);
}

async function request(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${API_URL}${path}`, { ...options, headers });
  } catch {
    // fetch נכשל לפני שהגיעה תשובה: אין רשת, השרת לא זמין, או שהדפדפן חסם (CORS)
    throw apiError(0, NETWORK_ERROR);
  }

  if (res.status === 401 && token) {
    clearToken();
    window.location.href = "/login"; // ה-token פג, חוזרים למסך ההתחברות
  }
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw apiError(res.status, friendlyError(res.status, body.detail));
  }
  return res.status === 204 ? null : res.json();
}

/** שגיאה עם הודעה ברורה, ו-status כדי שרכיבים יוכלו להבחין למשל ב-404 (0 = אין חיבור) */
function apiError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function jsonBody(method, body) {
  return { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
}

export function register(email, password, inviteCode) {
  return request("/auth/register", jsonBody("POST", { email, password, invite_code: inviteCode }));
}

export async function login(email, password, remember = false) {
  // ה-endpoint של login מצפה לנתוני טופס, לא JSON
  const data = await request("/auth/login", {
    method: "POST",
    body: new URLSearchParams({ username: email, password, remember: String(remember) }),
  });
  setToken(data.access_token, remember);
}

// ===== החשבון של המשתמשת המחוברת =====
export const getCurrentUser = () => request("/auth/me");
export const updateProfile = (displayName) =>
  request("/auth/me", jsonBody("PATCH", { display_name: displayName }));
export const getUsage = () => request("/auth/me/usage");
export const changePassword = (currentPassword, newPassword) =>
  request("/auth/me/password", jsonBody("POST", {
    current_password: currentPassword,
    new_password: newPassword,
  }));
export const deleteAccount = (confirmEmail) =>
  request("/auth/me", jsonBody("DELETE", { confirm_email: confirmEmail }));

export const listDocuments = (conversationId) =>
  request(`/conversations/${conversationId}/documents`);

export function uploadDocument(conversationId, file) {
  const form = new FormData();
  form.append("file", file);
  return request(`/conversations/${conversationId}/documents`, { method: "POST", body: form });
}

export const deleteDocument = (id) => request(`/documents/${id}`, { method: "DELETE" });

export const listConversations = () => request("/conversations");
export const createConversation = () => request("/conversations", { method: "POST" });
export const renameConversation = (id, title) =>
  request(`/conversations/${id}`, jsonBody("PATCH", { title }));
// onlyIfEmpty: השרת מוחק רק אם אין בשיחה הודעות ומסמכים
export const deleteConversation = (id, { onlyIfEmpty = false } = {}) =>
  request(`/conversations/${id}${onlyIfEmpty ? "?if_empty=true" : ""}`, { method: "DELETE" });
export const getConversationMessages = (id) => request(`/conversations/${id}/messages`);
// documentIds: המסמכים שישתתפו בחיפוש. null = כל המסמכים בשיחה (השדה לא נשלח)
export const askInConversation = (id, question, documentIds = null) =>
  request(`/conversations/${id}/ask`, jsonBody("POST", {
    question,
    ...(documentIds && { document_ids: documentIds }),
  }));

