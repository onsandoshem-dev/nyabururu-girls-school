const loginPanel = document.getElementById("login-panel");
const dashboard = document.getElementById("dashboard");
const resetPanel=document.getElementById("reset-panel");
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
window.schoolApi=api;
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[c]);
}
function showLogin() { loginPanel.hidden = false; dashboard.hidden = true; if(resetPanel)resetPanel.hidden=true; }
async function showDashboard(user) {
  loginPanel.hidden = true; dashboard.hidden = false; window.dispatchEvent(new CustomEvent("portal-ready",{detail:user}));
  document.getElementById("welcome").textContent = user.name + " · " + user.role.replaceAll("_", " ");
  if (user.role==="learner") {
    document.getElementById("stats").innerHTML = '<article style="background:#f5f3ec;padding:20px;border-radius:9px"><h2>Learning workspace</h2><p>Open your assigned study materials, quizzes and examinations.</p><a class="btn dark" href="/study">Open Study &amp; Examinations</a></article>';
    document.getElementById("announcements").textContent = "Your assigned work and examination schedule are available in Study & Practice.";
    return;
  }
  if(user.role==="parent"){
    document.getElementById("stats").innerHTML='<p class="muted">Loading linked learner reports…</p>';
    document.getElementById("announcements").textContent="Academic reports for your linked children.";
    try{
      const report=await api("/api/parent/academic-report");
      const children=report.children||[];
      document.getElementById("stats").innerHTML=children.length?children.map(child=>{
        const learner=child.learner,examRows=(child.exams||[]).map(x=>'<p><strong>'+escapeHtml(x.title)+'</strong> · '+escapeHtml(x.subject)+' · '+escapeHtml(x.status)+' · '+(x.total_score===null||x.total_score===undefined?'Awaiting marking':escapeHtml(x.total_score)+' / '+escapeHtml(x.max_score))+'</p>').join("");
        const assessmentRows=(child.assessments||[]).map(x=>'<p>'+escapeHtml(x.title)+' · '+escapeHtml(x.subject)+' · '+escapeHtml(x.score)+' / '+escapeHtml(x.max_score)+'</p>').join("");
        const quizRows=(child.quizzes||[]).map(x=>'<p>'+escapeHtml(x.title)+' · '+escapeHtml(x.subject)+' · '+escapeHtml(x.score)+' / '+escapeHtml(x.max_score)+'</p>').join("");
        const assignmentRows=(child.assignments||[]).map(x=>'<p>'+escapeHtml(x.title)+' · '+escapeHtml(x.subject)+' · '+(x.score===null?'Awaiting marking':escapeHtml(x.score)+' / '+escapeHtml(x.max_score))+'</p>').join("");
        return '<article style="background:#f5f3ec;padding:20px;border-radius:9px;margin-bottom:14px"><h2>'+escapeHtml(learner.full_name)+'</h2><p>'+escapeHtml(learner.admission_number)+' · '+escapeHtml(learner.class_name||"Class not assigned")+'</p><h3>Formal examinations</h3>'+(examRows||'<p>No examination attempts recorded.</p>')+'<h3>School assessments</h3>'+(assessmentRows||'<p>No assessment results recorded.</p>')+'<h3>Practice quizzes</h3>'+(quizRows||'<p>No quiz attempts recorded.</p>')+'<h3>Assignments</h3>'+(assignmentRows||'<p>No assignment submissions recorded.</p>')+'</article>';
      }).join(""):'<p class="muted">No approved learner links are connected to this parent account yet. Contact the school office.</p>';
    }catch(error){document.getElementById("stats").textContent=error.message;}
    return;
  }
  const summary = await api("/api/portal/summary");
  const cards = [["Active learners", summary.counts.learners],["Staff accounts", summary.counts.staff],["Classes", summary.counts.classes]];
  document.getElementById("stats").innerHTML = cards.map(([label,value]) => '<article style="background:#f5f3ec;padding:20px;border-radius:9px"><div style="font-size:28px;color:#123d31;font-weight:700">' + escapeHtml(value) + '</div><div class="muted">' + escapeHtml(label) + '</div></article>').join("");
  const items = summary.announcements || [];
  document.getElementById("announcements").innerHTML = items.length ? items.map(item => '<article style="padding:15px 0;border-bottom:1px solid #e8e7df"><h3>' + escapeHtml(item.title) + '</h3><p>' + escapeHtml(item.body) + '</p></article>').join("") : "No published announcements.";
  const register = document.getElementById("register-module");
  if (register && ["school_admin","registrar"].includes(user.role)) { register.hidden = false; await loadLearners(); }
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

async function loadLearners() {
  const target = document.getElementById("learner-list");
  try {
    const data = await api("/api/portal/learners");
    target.innerHTML = data.learners.length ? '<table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:10px">Admission no.</th><th style="text-align:left;padding:10px">Class</th><th style="text-align:left;padding:10px">Status</th></tr></thead><tbody>' + data.learners.map(item => '<tr><td style="padding:10px;border-top:1px solid #e8e7df">' + escapeHtml(item.admission_number) + '</td><td style="padding:10px;border-top:1px solid #e8e7df">' + escapeHtml(item.class_name || "Not assigned") + '</td><td style="padding:10px;border-top:1px solid #e8e7df">' + escapeHtml(item.status) + '</td></tr>').join("") + '</tbody></table>' : '<p class="muted">No learners have been registered yet.</p>';
  } catch (error) { target.textContent = error.message; }
}
const learnerForm = document.getElementById("learner-form");
if (learnerForm) learnerForm.addEventListener("submit", async event => {
  event.preventDefault();
  const target = document.getElementById("learner-message");
  const form = new FormData(learnerForm);
  target.textContent = "Saving learner…";
  try {
    await api("/api/portal/learners", { method:"POST", body:JSON.stringify({ admissionNumber:form.get("admissionNumber"), fullName:form.get("fullName"), gender:form.get("gender"), admissionDate:form.get("admissionDate")||null, dateOfBirth:form.get("dateOfBirth")||null, guardianName:form.get("guardianName"), guardianPhone:form.get("guardianPhone") }) });
    learnerForm.reset(); target.textContent = "Learner registered successfully."; await loadLearners();
  } catch (error) { target.textContent = error.message; }
});

document.getElementById("forgot-toggle")?.addEventListener("click",()=>{const f=document.getElementById("forgot-form");f.hidden=!f.hidden;});
document.getElementById("forgot-form")?.addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.currentTarget));const msg=document.getElementById("forgot-message");msg.textContent="Requesting reset…";try{const r=await fetch("/api/auth/password-reset/request",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(d)});const v=await r.json();msg.textContent=v.message||"If the account exists, instructions will be sent.";}catch{msg.textContent="Unable to submit request. Try again later."; }});
document.getElementById("reset-form")?.addEventListener("submit",async e=>{e.preventDefault();const token=new URLSearchParams(location.search).get("reset");const password=new FormData(e.currentTarget).get("password");const msg=document.getElementById("reset-message");msg.textContent="Updating…";try{const r=await fetch("/api/auth/password-reset/confirm",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({token,password})});const v=await r.json();if(!r.ok)throw new Error(v.error||"Reset failed.");msg.textContent=v.message;history.replaceState(null,"","/portal");resetPanel.hidden=true;loginPanel.hidden=false;}catch(err){msg.textContent=err.message;}});
const resetToken=new URLSearchParams(location.search).get("reset");if(resetToken){loginPanel.hidden=true;dashboard.hidden=true;resetPanel.hidden=false;}

async function sendRegistrationCode(formId,purpose,buttonId,messageId){
 const form=document.getElementById(formId),button=document.getElementById(buttonId),target=document.getElementById(messageId);
 button?.addEventListener("click",async()=>{
  const data=Object.fromEntries(new FormData(form));
  target.textContent="Sending email code…";button.disabled=true;
  try{
   const result=await api("/api/registration/send-otp",{method:"POST",body:JSON.stringify({purpose,schoolCode:data.schoolCode,admissionNumber:data.admissionNumber,dateOfBirth:data.dateOfBirth,phone:data.phone||data.guardianPhone,email:data.email})});
   form.dataset.challengeId=result.challengeId;target.textContent=result.message;
  }catch(error){form.dataset.challengeId="";target.textContent=error.message;}
  finally{button.disabled=false;}
 });
}
sendRegistrationCode("student-activation-form","student_activation","student-send-otp","student-activation-message");
sendRegistrationCode("parent-registration-form","parent_registration","parent-send-otp","parent-registration-message");
async function submitPublicRegistration(formId,endpoint,messageId,successFallback){
 const form=document.getElementById(formId);if(!form)return;
 form.addEventListener("submit",async event=>{
  event.preventDefault();const target=document.getElementById(messageId);target.textContent="Verifying code…";
  const body=Object.fromEntries(new FormData(form)),challengeId=form.dataset.challengeId;
  if(!challengeId){target.textContent="First request an email verification code.";return;}
  try{
   await api("/api/registration/verify-otp",{method:"POST",body:JSON.stringify({challengeId,otp:body.otp})});
   target.textContent="Email verified. Completing registration…";
   body.challengeId=challengeId;
   const result=await api(endpoint,{method:"POST",body:JSON.stringify(body)});
   target.textContent=result.message||successFallback;form.reset();form.dataset.challengeId="";
  }catch(error){target.textContent=error.message;}
 });
}
submitPublicRegistration("student-activation-form","/api/registration/student","student-activation-message","Student account activated. You can now sign in.");
submitPublicRegistration("parent-registration-form","/api/registration/parent-request","parent-registration-message","Your request has been submitted for school approval.");
