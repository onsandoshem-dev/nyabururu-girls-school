const loginPanel = document.getElementById("login-panel");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("login-message");
let csrfToken = "";
async function api(url, options = {}) {
  const headers = { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.method && options.method !== "GET" ? { "X-CSRF-Token": csrfToken } : {}), ...options.headers };
  const response = await fetch(url, { credentials: "same-origin", ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Request failed.");
  return data;
}
async function refreshCsrf() {
  const data = await api("/api/auth/csrf");
  csrfToken = data.csrfToken;
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
}
function showLogin() { loginPanel.hidden = false; dashboard.hidden = true; }
async function showDashboard(user) {
  loginPanel.hidden = true; dashboard.hidden = false;
  document.getElementById("welcome").textContent = user.name + " · " + user.role.replaceAll("_", " ");
  const summary = await api("/api/portal/summary");
  const cards = [["Active learners", summary.counts.learners],["Staff accounts", summary.counts.staff],["Classes", summary.counts.classes]];
  document.getElementById("stats").innerHTML = cards.map(([label,value]) => '<article style="background:#f5f3ec;padding:20px;border-radius:9px"><div style="font-size:28px;color:#123d31;font-weight:700">' + escapeHtml(value) + '</div><div class="muted">' + escapeHtml(label) + '</div></article>').join("");
  const items = summary.announcements || [];
  document.getElementById("announcements").innerHTML = items.length ? items.map(item => '<article style="padding:15px 0;border-bottom:1px solid #e8e7df"><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.body) + '</p></article>').join("") : "No published announcements.";
}
document.getElementById("login-form").addEventListener("submit", async event => {
  event.preventDefault(); message.textContent = "Signing in…";
  const form = new FormData(event.currentTarget);
  try { await api("/api/auth/login", { method:"POST", body:JSON.stringify({ schoolCode:form.get("schoolCode"), email:form.get("email"), password:form.get("password") }) }); await refreshCsrf(); const me = await api("/api/auth/me"); await showDashboard(me.user); }
  catch (error) { message.textContent = error.message; }
});
document.getElementById("logout").addEventListener("click", async () => {
  try { await api("/api/auth/logout", { method:"POST", body:"{}" }); await refreshCsrf(); showLogin(); }
  catch (error) { message.textContent = error.message; }
});
(async () => {
  try { await refreshCsrf(); const me = await api("/api/auth/me"); await showDashboard(me.user); }
  catch { showLogin(); }
})();
