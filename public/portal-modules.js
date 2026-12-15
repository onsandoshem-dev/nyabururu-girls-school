document.addEventListener("portal-ready", async event => {
 const user=event.detail;
 const api=window.schoolApi;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const main=document.getElementById("dashboard");
 let area=document.getElementById("feature-workspace");
 if(!area){area=document.createElement("section");area.id="feature-workspace";main.appendChild(area);}
 const call=async(url,method="GET",body)=>api(url,{method,...(body?{body:JSON.stringify(body)}:{})});
 const section=(id,title,content)=>'<section id="'+id+'" style="margin:30px 0;padding:18px;background:#fff;border:1px solid #e8e7df;border-radius:10px"><h2>'+title+'</h2>'+content+'</section>';
 if(user.role==="learner"||user.role==="parent"){
   const d=await call("/api/portal/home");
   const profiles=user.role==="parent"?(d.children||[]).map(x=>"<p>"+esc(x.admission_number)+" · "+esc(x.class_name||"Class pending")+"</p>").join("")||"No learner profiles linked yet.":d.profile?"Admission: "+esc(d.profile.admission_number)+" · "+esc(d.profile.class_name||"Class pending"):"Your learner account is awaiting profile linking.";
   const reports=await call("/api/academics/report-cards");
   area.innerHTML=section("personal-home",user.role==="parent"?"Parent dashboard":"Learner dashboard",profiles)+'<section style="margin:28px 0;padding:20px;background:#fff;border:1px solid #e8e7df;border-radius:10px"><h2>Approved academic report forms</h2><p class="muted">Only school-approved reports are available here.</p><div id="downloadable-reports"></div></section>';
   const target=document.getElementById("downloadable-reports"),items=reports.reports||[];
   target.innerHTML=items.length?items.map(r=>'<article style="padding:14px 0;border-bottom:1px solid #e8e7df"><strong>'+esc(r.full_name||"Learner")+'</strong> · '+esc(r.term)+' '+esc(r.academic_year)+' · '+esc(r.grade)+' <a class="btn dark" style="display:inline-block;margin:8px" href="/reports?report='+encodeURIComponent(r.id)+'" target="_blank" rel="noopener">View / Download PDF</a></article>').join(""):'<p>No approved report forms have been released yet.</p>';
   return;
 }
 let markup="";
 if(["school_admin","registrar"].includes(user.role)){
  markup+=section("staff-area","Staff directory",'<form id="staff-create"><input name="fullName" placeholder="Full name" required><input name="email" type="email" placeholder="Email" required><input name="staffNumber" placeholder="Staff number" required><input name="department" placeholder="Department"><select name="role"><option>teacher</option><option>registrar</option><option>finance</option></select><input name="password" type="password" minlength="12" placeholder="Temporary password (12+)" required><button>Add staff</button></form><p id="staff-status"></p><div id="staff-items"></div>');
  markup+=section("learner-area","Learner register",'<div id="learner-items"></div>');
  markup+=section("parent-requests","Parent registration approvals",'<p>Review parent requests before granting access.</p><div id="parent-request-items">Loading…</div>');
 }
 if(["school_admin","finance"].includes(user.role)){
  markup+=section("fee-area","Fee management",'<form id="invoice-create"><input name="learnerId" placeholder="Learner ID" required><input name="invoiceNumber" placeholder="Invoice number" required><input name="amountKes" type="number" min="1" step=".01" placeholder="Amount KES" required><button>Create invoice</button></form><form id="payment-create"><input name="invoiceId" placeholder="Invoice ID" required><input name="amountKes" type="number" min=".01" step=".01" placeholder="Payment KES" required><input name="reference" placeholder="Receipt reference"><button>Record payment</button></form><p id="fee-status"></p><div id="fee-items"></div>');
 }
 if(["school_admin","registrar","teacher"].includes(user.role)){
  markup+=section("exam-area","Examinations and results",'<form id="assessment-create"><input name="title" placeholder="Assessment title" required><select name="classId" id="class-options" required></select><select name="subjectId" id="subject-options" required></select><input name="maxScore" type="number" min="1" placeholder="Maximum score" required><button>Create assessment</button></form><form id="result-create"><input name="assessmentId" placeholder="Assessment ID" required><input name="learnerId" placeholder="Learner ID" required><input name="score" type="number" min="0" step=".5" placeholder="Score" required><button>Save result</button></form><p id="exam-status"></p><div id="exam-items"></div>');
 }
 if(["school_admin","registrar","finance","teacher"].includes(user.role)){
  markup+=section("reports-area","Reports",'<button id="report-refresh" type="button">Refresh reports</button><div id="report-items"></div>');
 }
 area.innerHTML=markup;
 const form=(id,url,makeBody,after,statusId)=>{const el=document.getElementById(id);if(!el)return;el.addEventListener("submit",async e=>{e.preventDefault();const target=document.getElementById(statusId);target.textContent="Saving…";try{const d=Object.fromEntries(new FormData(el));await call(url,"POST",makeBody?makeBody(d):d);el.reset();target.textContent="Saved successfully.";if(after)await after();}catch(err){target.textContent=err.message;}});};
 const loadStaff=async()=>{const d=await call("/api/portal/staff");document.getElementById("staff-items").innerHTML=d.staff.map(x=>"<p>"+esc(x.full_name)+" · "+esc(x.staff_number||"") +" · "+esc(x.role)+"</p>").join("")||"No staff accounts.";};
 const loadLearners=async()=>{const d=await call("/api/portal/learners");document.getElementById("learner-items").innerHTML=d.learners.map(x=>"<p>"+esc(x.admission_number)+" · "+esc(x.class_name||"Not assigned")+" · "+esc(x.status)+" · ID "+esc(x.id)+"</p>").join("")||"No learners registered.";};
 const loadFees=async()=>{const d=await call("/api/portal/fees");document.getElementById("fee-items").innerHTML=d.invoices.map(x=>"<p>"+esc(x.invoice_number)+" · "+esc(x.admission_number)+" · KES "+(Number(x.amount_cents)/100).toFixed(2)+" · Paid KES "+(Number(x.paid_cents)/100).toFixed(2)+" · "+esc(x.status)+" · ID "+esc(x.id)+"</p>").join("")||"No invoices.";};
 const loadExams=async()=>{const d=await call("/api/portal/assessments");document.getElementById("exam-items").innerHTML=d.assessments.map(x=>"<p>"+esc(x.title)+" · "+esc(x.class_name)+" · "+esc(x.subject_name)+" · Max "+esc(x.max_score)+" · ID "+esc(x.id)+"</p>").join("")||"No assessments.";};
 const loadReports=async()=>{const d=await call("/api/portal/reports/overview");document.getElementById("report-items").innerHTML="<p>Learners: "+d.learners.map(x=>esc(x.status)+": "+x.count).join(" · ")+"</p><p>Invoiced: KES "+(Number(d.fees.invoiced)/100).toFixed(2)+" · Collected: KES "+(Number(d.fees.collected)/100).toFixed(2)+"</p><p>Attendance: "+d.attendance.map(x=>esc(x.status)+": "+x.count).join(" · ")+"</p>";};
 if(document.getElementById("staff-create")){form("staff-create","/api/portal/staff",null,loadStaff,"staff-status");await loadStaff();await loadLearners();}
 if(document.getElementById("invoice-create")){form("invoice-create","/api/portal/fees/invoices",null,loadFees,"fee-status");form("payment-create","/api/portal/fees/payments",null,loadFees,"fee-status");await loadFees();}
 if(document.getElementById("assessment-create")){
  const [c,s]=await Promise.all([call("/api/portal/classes"),call("/api/portal/subjects")]);
  document.getElementById("class-options").innerHTML='<option value="">Choose class</option>'+c.classes.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' '+esc(x.academic_year)+'</option>').join("");
  document.getElementById("subject-options").innerHTML='<option value="">Choose subject</option>'+s.subjects.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join("");
  form("assessment-create","/api/portal/assessments",null,loadExams,"exam-status");
  const rf=document.getElementById("result-create");rf.addEventListener("submit",async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(rf));try{await call("/api/portal/assessments/"+encodeURIComponent(d.assessmentId)+"/results","POST",{learnerId:d.learnerId,score:d.score});document.getElementById("exam-status").textContent="Result saved.";rf.reset();}catch(err){document.getElementById("exam-status").textContent=err.message;}});
  await loadExams();
 }
 document.getElementById("report-refresh")?.addEventListener("click",loadReports);
 if(document.getElementById("report-items"))await loadReports();
 if(["school_admin","registrar"].includes(user.role)){
  const target=document.getElementById("parent-request-items");
  const loadRequests=async()=>{
   try{
    const data=await call("/api/portal/registration-requests");
    target.replaceChildren();
    for(const r of (data.requests||[])){
     const row=document.createElement("article");
     const details=document.createElement("p");
     details.textContent=[r.full_name,r.email,r.phone,r.relationship+" of "+r.learner_name,r.admission_number].join(" · ");
     row.appendChild(details);
     for(const decision of ["approve","reject"]){
      const button=document.createElement("button");button.type="button";button.textContent=decision==="approve"?"Approve":"Reject";
      button.addEventListener("click",async()=>{
       button.disabled=true;
       try{const result=await call("/api/portal/registration-requests/"+encodeURIComponent(r.id)+"/decision","POST",{decision});await loadRequests();window.alert(result.message);}
       catch(error){button.disabled=false;window.alert(error.message);}
      });
      row.appendChild(button);
     }
     target.appendChild(row);
    }
    if(!(data.requests||[]).length)target.textContent="No pending parent requests.";
   }catch(error){target.textContent=error.message;}
  };
  if(target)await loadRequests();
 }

});
