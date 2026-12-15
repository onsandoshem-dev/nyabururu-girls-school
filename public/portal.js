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
function showLogin() { loginPanel.hidden = false; dashboard.hidden = true; const registration=document.getElementById("public-registration"); if(registration)registration.hidden=true; if(resetPanel)resetPanel.hidden=true; }
async function showDashboard(user) {
  loginPanel.hidden = true; dashboard.hidden = false; const registration=document.getElementById("public-registration"); if(registration)registration.hidden=true; window.dispatchEvent(new CustomEvent("portal-ready",{detail:user}));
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
  if (register && ["school_admin","registrar"].includes(user.role)) { register.hidden = false; await loadStreams(); await loadLearners(); }
}
document.getElementById("registration-toggle")?.addEventListener("click",()=>{const panel=document.getElementById("public-registration");if(panel)panel.hidden=!panel.hidden;});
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

let learnerClasses=[];
const gradeSelect=document.getElementById("learner-grade"),streamSelect=document.getElementById("learner-stream");
async function loadStreams(){
 const data=await api("/api/portal/classes");learnerClasses=data.classes||[];
 const target=document.getElementById("stream-list");
 if(target)target.innerHTML=learnerClasses.map(c=>escapeHtml(c.name)+" · "+escapeHtml(c.academic_year)).join("<br>")||"No streams added yet.";
 updateStreamOptions();
}
function updateStreamOptions(){
 if(!gradeSelect||!streamSelect)return;
 const grade=gradeSelect.value,rows=learnerClasses.filter(c=>String(c.name).startsWith(grade+" - "));
 streamSelect.innerHTML='<option value="">Select stream</option>'+rows.map(c=>'<option value="'+escapeHtml(c.id)+'">'+escapeHtml(c.name.slice((grade+" - ").length))+'</option>').join("");
 streamSelect.disabled=!grade||!rows.length;
 if(grade&&!rows.length)streamSelect.innerHTML='<option value="">No streams set up for this grade</option>';
}
gradeSelect?.addEventListener("change",updateStreamOptions);
async function loadLearners(){
 const target=document.getElementById("learner-list");
 try{
  const data=await api("/api/portal/learners");
  target.innerHTML=data.learners.length?'<table style="width:100%;border-collapse:collapse"><thead><tr><th style="text-align:left;padding:10px">Admission no.</th><th style="text-align:left;padding:10px">Learner</th><th style="text-align:left;padding:10px">Grade</th><th style="text-align:left;padding:10px">Stream</th><th style="text-align:left;padding:10px">Status</th></tr></thead><tbody>'+data.learners.map(item=>{const parts=String(item.class_name||"").match(/^(Grade 1[0-2]) - (.+)$/);return '<tr><td style="padding:10px;border-top:1px solid #e8e7df">'+escapeHtml(item.admission_number)+'</td><td style="padding:10px;border-top:1px solid #e8e7df">'+escapeHtml(item.full_name)+'</td><td style="padding:10px;border-top:1px solid #e8e7df">'+escapeHtml(parts?parts[1]:"Not assigned")+'</td><td style="padding:10px;border-top:1px solid #e8e7df">'+escapeHtml(parts?parts[2]:"—")+'</td><td style="padding:10px;border-top:1px solid #e8e7df">'+escapeHtml(item.status)+'</td></tr>';}).join("")+'</tbody></table>':'<p class="muted">No learners have been registered yet.</p>';
 }catch(error){target.textContent=error.message;}
}
document.getElementById("stream-form")?.addEventListener("submit",async e=>{
 e.preventDefault();const form=e.currentTarget,d=Object.fromEntries(new FormData(form)),msg=document.getElementById("stream-message");
 msg.textContent="Adding stream…";
 try{const name=d.grade+" - "+d.stream.trim();await api("/api/portal/classes",{method:"POST",body:JSON.stringify({name,academicYear:Number(d.academicYear)})});msg.textContent="Stream added under "+d.grade+".";form.elements.stream.value="";await loadStreams();}
 catch(error){msg.textContent=error.message;}
});
const learnerForm=document.getElementById("learner-form");
if(learnerForm)learnerForm.addEventListener("submit",async event=>{
 event.preventDefault();const target=document.getElementById("learner-message"),form=new FormData(learnerForm);
 target.textContent="Saving learner…";
 try{
  await api("/api/portal/learners",{method:"POST",body:JSON.stringify({admissionNumber:form.get("admissionNumber"),fullName:form.get("fullName"),gender:form.get("gender"),classId:form.get("classId"),admissionDate:form.get("admissionDate")||null,dateOfBirth:form.get("dateOfBirth")||null,guardianName:form.get("guardianName"),guardianPhone:form.get("guardianPhone")})});
  learnerForm.reset();updateStreamOptions();target.textContent="Learner registered successfully.";await loadLearners();
 }catch(error){target.textContent=error.message;}
});
function csvCell(v){const x=String(v??"");return '"'+x.replace(/"/g,'""')+'"';}
function downloadCsv(name,rows){const csv=rows.map(row=>row.map(csvCell).join(",")).join("\r\n");const url=URL.createObjectURL(new Blob(["\uFEFF"+csv],{type:"text/csv;charset=utf-8"}));const a=document.createElement("a");a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
document.getElementById("learner-template")?.addEventListener("click",e=>{e.preventDefault();downloadCsv("learner-import-template.csv",[["admissionNumber","fullName","gender","grade","stream","admissionDate","dateOfBirth","guardianName","guardianPhone"],["NGS001","Jane Doe","female","Grade 10","East","","","Guardian Name","07XXXXXXXX"]]);});
document.getElementById("learner-export")?.addEventListener("click",async()=>{
 const msg=document.getElementById("learner-import-message");msg.textContent="Preparing export…";
 try{const data=await api("/api/portal/learners");downloadCsv("nyabururu-learners.csv",[["admissionNumber","fullName","gender","grade","stream","status"],...(data.learners||[]).map(x=>{const p=String(x.class_name||"").match(/^(Grade 1[0-2]) - (.+)$/);return[x.admission_number,x.full_name,x.gender||"",p?p[1]:"",p?p[2]:"",x.status];})]);msg.textContent="Learner register exported.";}
 catch(error){msg.textContent=error.message;}
});
function parseCsv(text){
 const rows=[];let row=[],cell="",quoted=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){cell+='"';i++;}else if(c==='"')quoted=false;else cell+=c;}else if(c==='"')quoted=true;else if(c===","){row.push(cell);cell="";}else if(c==="\n"){row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}else cell+=c;}
 row.push(cell.replace(/\r$/,""));if(row.some(v=>v.trim()))rows.push(row);
 if(quoted)throw new Error("The CSV file contains an unclosed quotation mark.");
 return rows;
}
let pendingLearners=[];
document.getElementById("learner-import-file")?.addEventListener("change",async e=>{
 const preview=document.getElementById("learner-import-preview"),confirm=document.getElementById("learner-import-confirm"),msg=document.getElementById("learner-import-message");
 pendingLearners=[];confirm.hidden=true;msg.textContent="";
 const file=e.target.files?.[0];if(!file){preview.textContent="";return;}
 try{
  if(file.size>1024*1024)throw new Error("CSV file must be smaller than 1 MB.");
  const rows=parseCsv(await file.text());if(rows.length<2)throw new Error("The CSV file has no learner rows.");
  const headers=rows.shift().map(x=>x.trim()),required=["admissionNumber","fullName","gender","grade","stream"];
  for(const key of required)if(!headers.includes(key))throw new Error("Missing required CSV column: "+key);
  const classMap=new Map(learnerClasses.map(c=>[String(c.name).toLowerCase(),c.id])),errors=[];
  pendingLearners=rows.map((cells,i)=>{const d={};headers.forEach((k,n)=>d[k]=(cells[n]||"").trim());const classId=classMap.get((d.grade+" - "+d.stream).toLowerCase());if(!classId)errors.push("Row "+(i+2)+": stream not set up for "+d.grade+" — "+d.stream);if(!d.admissionNumber||!d.fullName||!["female","male","other","prefer_not_to_say"].includes(d.gender))errors.push("Row "+(i+2)+": check admission number, full name and gender.");return{...d,classId};});
  if(pendingLearners.length>300)throw new Error("Import up to 300 learners per CSV file.");
  preview.textContent=pendingLearners.length+" learner row(s) found. "+(errors.length?errors.slice(0,8).join(" · "):"All rows match configured grades and streams.");
  if(errors.length)pendingLearners=[];
  else confirm.hidden=false;
 }catch(error){preview.textContent=error.message;pendingLearners=[];}
});
document.getElementById("learner-import-confirm")?.addEventListener("click",async()=>{
 const msg=document.getElementById("learner-import-message"),button=document.getElementById("learner-import-confirm");
 if(!pendingLearners.length)return;button.disabled=true;msg.textContent="Importing learners…";
 try{const result=await api("/api/portal/learners/bulk",{method:"POST",body:JSON.stringify({learners:pendingLearners})});msg.textContent=result.message+(result.duplicates?.length?" Existing admission numbers: "+result.duplicates.join(", "):"");pendingLearners=[];button.hidden=true;document.getElementById("learner-import-file").value="";document.getElementById("learner-import-preview").textContent="";await loadLearners();}
 catch(error){msg.textContent=error.message;}finally{button.disabled=false;}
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
