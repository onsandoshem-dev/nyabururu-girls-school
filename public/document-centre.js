document.addEventListener("portal-ready", async event => {
 const user=event.detail,api=window.schoolApi;
 if(!user||!api||!["school_admin","teacher","registrar","finance","learner","parent"].includes(user.role))return;
 const dashboard=document.getElementById("dashboard");
 if(!dashboard||document.getElementById("document-centre"))return;
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const section=document.createElement("section");section.id="document-centre";section.style.cssText="margin:30px 0;padding:20px;background:#fff;border:1px solid #e8e7df;border-radius:12px";
 section.innerHTML='<p class="eyebrow green">OFFICIAL DOCUMENTS</p><h2>Branded document centre</h2><p class="muted">Open print-ready documents. Each document uses the currently approved school logo, name and contact block.</p><div id="document-report-list"></div><div id="document-exam-list"></div><div id="document-receipt-list"></div><div id="document-attendance-tools"></div><div id="document-certificate-tools"></div><p id="document-message" role="status" aria-live="polite"></p>';
 dashboard.appendChild(section);
 const reportList=section.querySelector("#document-report-list"),examList=section.querySelector("#document-exam-list"),receiptList=section.querySelector("#document-receipt-list"),attendance=section.querySelector("#document-attendance-tools"),certificates=section.querySelector("#document-certificate-tools"),message=section.querySelector("#document-message");
 const link=(url,label)=>'<a class="btn dark" style="display:inline-block;margin:6px" target="_blank" rel="noopener" href="'+esc(url)+'">'+esc(label)+'</a>';
 try{
  if(["learner","parent"].includes(user.role)){
   const data=await api("/api/portal/certificates");
   certificates.innerHTML='<h3>My school certificates</h3>'+((data.certificates||[]).map(x=>'<p>'+esc(x.full_name)+' · '+esc(x.certificate_title)+' · '+esc(x.issued_at)+' · '+link("/documents/certificate/"+encodeURIComponent(x.id),"View / print certificate")+'</p>').join("")||'<p class="muted">No certificates have been issued to your linked learner profile yet.</p>');
   reportList.innerHTML="";examList.innerHTML="";receiptList.innerHTML="";attendance.innerHTML="";
   return;
  }
  if(["school_admin","teacher"].includes(user.role)){
   const data=await api("/api/academics/report-cards");
   const reports=data.reports||[];
   reportList.innerHTML='<h3>Approved report cards</h3>'+(reports.filter(x=>x.status==="approved").map(x=>'<p>'+esc(x.full_name)+' · '+esc(x.term)+' '+esc(x.academic_year)+' · '+link("/documents/report-card/"+encodeURIComponent(x.id),"Print report card")+'</p>').join("")||'<p class="muted">No approved report cards are available.</p>');
   const exams=await api("/api/exams");
   examList.innerHTML='<h3>Examination papers</h3>'+((exams.exams||[]).map(x=>'<p>'+esc(x.title)+' · '+esc(x.class_name||x.grade||"")+' · '+link("/documents/exam-paper/"+encodeURIComponent(x.id),"Print examination paper")+'</p>').join("")||'<p class="muted">No examinations found.</p>');
  }else{reportList.innerHTML="";examList.innerHTML="";}
  if(["school_admin","finance","registrar"].includes(user.role)){
   const data=await api("/api/portal/fees/payments");
   receiptList.innerHTML='<h3>Fee receipts</h3>'+((data.payments||[]).map(x=>'<p>'+esc(x.full_name)+' · '+esc(x.invoice_number)+' · KSh '+(Number(x.amount_cents)/100).toLocaleString("en-KE",{minimumFractionDigits:2})+' · '+link("/documents/fee-receipt/"+encodeURIComponent(x.id),"Print receipt")+'</p>').join("")||'<p class="muted">No fee payments have been recorded.</p>');
  }else receiptList.innerHTML="";
  if(["school_admin","registrar","teacher"].includes(user.role)){
   const classes=await api("/api/portal/classes");
   attendance.innerHTML='<h3>Attendance register</h3><form id="attendance-print-form" style="display:flex;gap:10px;flex-wrap:wrap;align-items:end"><label>Class / stream<select name="classId" required><option value="">Select class</option>'+(classes.classes||[]).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+' · '+esc(x.academic_year)+'</option>').join("")+'</select></label><label>Attendance date<input type="date" name="date" required></label><button class="btn dark" type="submit">Open printable register</button></form>';
   attendance.querySelector("[name=date]").value=new Date().toISOString().slice(0,10);
   attendance.querySelector("form").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.currentTarget);window.open("/documents/attendance-register?classId="+encodeURIComponent(f.get("classId"))+"&date="+encodeURIComponent(f.get("date")),"_blank","noopener");});
  }
  if(user.role==="school_admin"){
   const data=await api("/api/portal/learners");
   certificates.innerHTML='<h3>Issue learner certificate</h3><form id="certificate-issue-form" style="display:grid;gap:10px;max-width:620px"><label>Learner<select name="learnerId" required><option value="">Select learner</option>'+(data.learners||[]).filter(x=>x.status==="active").map(x=>'<option value="'+esc(x.id)+'">'+esc(x.full_name)+' · '+esc(x.admission_number)+'</option>').join("")+'</select></label><label>Certificate title<input name="title" required minlength="3" maxlength="180" placeholder="Certificate of Achievement"></label><label>Achievement / award description<textarea name="awardText" required minlength="3" maxlength="1000" rows="3"></textarea></label><button class="btn dark" type="submit">Issue and prepare certificate</button></form>';
   certificates.querySelector("form").addEventListener("submit",async e=>{e.preventDefault();const form=e.currentTarget,body=Object.fromEntries(new FormData(form));message.textContent="Issuing certificate…";try{const result=await api("/api/portal/certificates",{method:"POST",body:JSON.stringify(body)});message.textContent="Certificate issued. Verification code: "+result.certificate.verification_code;const a=document.createElement("a");a.href=result.printUrl;a.target="_blank";a.rel="noopener";a.className="btn dark";a.textContent="Print certificate";certificates.appendChild(a);form.reset();}catch(error){message.textContent=error.message;}});
  }
 }catch(error){message.textContent="Document centre could not load: "+error.message;}
});
