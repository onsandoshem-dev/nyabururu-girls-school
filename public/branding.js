document.addEventListener("portal-ready", async event => {
  const user = event.detail;
  if (!user || user.role !== "school_admin") return;
  const api = window.schoolApi;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const dashboard = document.getElementById("dashboard");
  if (!dashboard || document.getElementById("school-branding-module")) return;
  const section = document.createElement("section");
  section.id = "school-branding-module";
  section.style.cssText = "margin:32px 0;padding:22px;background:#fff;border:1px solid #e8e7df;border-radius:12px";
  section.innerHTML = `
    <p class="eyebrow green">OFFICIAL SCHOOL IDENTITY</p>
    <h2>School Branding &amp; Document Identity</h2>
    <p class="muted">Maintain one approved logo, school name and contact block for official school documents. Changes remain pending until approved.</p>
    <div id="branding-current" class="muted" aria-live="polite">Loading approved branding…</div>
    <form id="branding-form" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;margin-top:20px">
      <label>Official school name<input name="schoolName" required minlength="3" maxlength="180" style="display:block;width:100%;padding:11px"></label>
      <label>Postal address<input name="postalAddress" maxlength="240" style="display:block;width:100%;padding:11px"></label>
      <label>Physical location<input name="physicalLocation" maxlength="240" style="display:block;width:100%;padding:11px"></label>
      <label>Telephone number<input name="phone" maxlength="60" style="display:block;width:100%;padding:11px"></label>
      <label>Official email<input name="email" type="email" maxlength="254" style="display:block;width:100%;padding:11px"></label>
      <label>Website (HTTPS)<input name="website" type="url" maxlength="240" placeholder="https://…" style="display:block;width:100%;padding:11px"></label>
      <label>School motto (optional)<input name="motto" maxlength="180" style="display:block;width:100%;padding:11px"></label>
      <label>Primary colour<input name="primaryColor" type="color" value="#123d31" style="display:block;width:100%;height:44px"></label>
      <label>Secondary colour<input name="secondaryColor" type="color" value="#d4b36b" style="display:block;width:100%;height:44px"></label>
      <label style="grid-column:1/-1">School logo (PNG or JPEG, maximum 2 MB)<input id="branding-logo" name="logo" type="file" accept="image/png,image/jpeg" style="display:block;margin-top:8px"><small class="muted">SVG, executable files and other formats are not accepted. If no new logo is selected, the currently approved logo is retained.</small></label>
      <div id="branding-logo-preview" style="grid-column:1/-1"></div>
      <div style="grid-column:1/-1;display:flex;gap:10px;flex-wrap:wrap"><button class="btn dark" type="submit">Submit branding for approval</button><button class="btn" type="button" id="branding-refresh">Refresh status</button></div>
      <p id="branding-message" role="status" aria-live="polite" style="grid-column:1/-1"></p>
    </form>
    <div id="branding-pending" style="margin-top:18px"></div>
    <div id="branding-preview" style="margin-top:22px"></div>`;
  dashboard.appendChild(section);
  const form = section.querySelector("#branding-form");
  const message = section.querySelector("#branding-message");
  const current = section.querySelector("#branding-current");
  const pending = section.querySelector("#branding-pending");
  const preview = section.querySelector("#branding-preview");
  let state = null;
  let selectedLogo = null;
  section.querySelector("#branding-logo").addEventListener("change", async e => {
    selectedLogo = null;
    const file = e.target.files && e.target.files[0];
    const target = section.querySelector("#branding-logo-preview");
    target.innerHTML = "";
    if (!file) return;
    if (!["image/png","image/jpeg"].includes(file.type) || file.size > 2*1024*1024) {
      e.target.value = ""; message.textContent = "Choose a PNG or JPEG image no larger than 2 MB."; return;
    }
    const dataUrl = await new Promise((resolve,reject) => { const reader = new FileReader(); reader.onload=()=>resolve(reader.result); reader.onerror=()=>reject(new Error("Could not read the logo file.")); reader.readAsDataURL(file); });
    selectedLogo = {mime:file.type,data:String(dataUrl).split(",")[1]};
    target.innerHTML = '<img alt="New school logo preview" style="max-width:150px;max-height:130px;object-fit:contain;border:1px solid #ddd;padding:8px" src="'+dataUrl+'">';
  });
  function fill(profile) {
    if (!profile) return;
    for (const key of ["schoolName","postalAddress","physicalLocation","phone","email","website","motto","primaryColor","secondaryColor"]) {
      if (form.elements[key]) form.elements[key].value = profile[key] || (key==="primaryColor"?"#123d31":key==="secondaryColor"?"#d4b36b":"");
    }
  }
  function renderPreview(profile,label) {
    if (!profile) return '<p class="muted">No approved branding profile yet.</p>';
    const logo = profile.logo ? '<img src="data:'+esc(profile.logo.mime)+';base64,'+esc(profile.logo.data)+'" alt="Approved school logo" style="max-width:90px;max-height:90px;object-fit:contain">' : "";
    return '<article style="border:1px solid #ddd;padding:18px;background:#fff"><p class="muted">'+esc(label)+'</p><header style="display:flex;align-items:center;gap:16px;border-bottom:4px solid '+esc(profile.primaryColor)+';padding-bottom:12px"><div>'+logo+'</div><div><h2 style="margin:0;color:'+esc(profile.primaryColor)+'">'+esc(profile.schoolName)+'</h2><div style="font-size:12px">'+[profile.postalAddress,profile.physicalLocation,profile.phone,profile.email,profile.website].filter(Boolean).map(esc).join(" · ")+'</div>'+(profile.motto?'<em>'+esc(profile.motto)+'</em>':"")+'</div></header><p style="margin:22px 0;color:#666">Document title / learner details / official content will appear here.</p><footer style="border-top:1px solid '+esc(profile.secondaryColor)+';padding-top:8px;font-size:11px">Official school document · '+esc(profile.schoolName)+'</footer></article>';
  }
  async function load() {
    current.textContent = "Loading branding status…";
    try {
      state = await api("/api/portal/branding");
      const approved = state.approved;
      current.innerHTML = '<p><strong>Approved profile:</strong> '+(approved?'<span style="color:#18794e">Active · version '+esc(state.version)+'</span>':'<span>Not configured yet</span>')+'</p>';
      if (approved) fill(approved);
      pending.innerHTML = state.pending ? '<div style="padding:14px;background:#fff8e8;border:1px solid #e8d7a9;border-radius:8px"><strong>Pending branding change</strong><p class="muted">A replacement is awaiting approval. The currently approved identity remains active.</p><button class="btn dark" id="branding-approve" type="button">Approve and publish pending branding</button></div>' : '<p class="muted">There are no pending branding changes.</p>';
      pending.querySelector("#branding-approve")?.addEventListener("click",async()=>{
        if(!confirm("Approve and publish this school branding profile?")) return;
        try { const result=await api("/api/portal/branding/approve",{method:"POST",body:"{}"}); message.textContent=result.message; await load(); }
        catch(error){message.textContent=error.message;}
      });
      preview.innerHTML = renderPreview(approved,"APPROVED DOCUMENT HEADER PREVIEW");
    } catch(error) { current.textContent=error.message; }
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault(); message.textContent="Submitting branding for approval…";
    const data=Object.fromEntries(new FormData(form));
    const body={schoolName:data.schoolName,postalAddress:data.postalAddress,physicalLocation:data.physicalLocation,phone:data.phone,email:data.email,website:data.website,motto:data.motto,primaryColor:data.primaryColor,secondaryColor:data.secondaryColor};
    if(selectedLogo){body.logoMime=selectedLogo.mime;body.logoData=selectedLogo.data;}
    try { const result=await api("/api/portal/branding",{method:"POST",body:JSON.stringify(body)}); message.textContent=result.message; form.querySelector("#branding-logo").value="";selectedLogo=null;await load(); }
    catch(error){message.textContent=error.message;}
  });
  section.querySelector("#branding-refresh").addEventListener("click",load);
  await load();
});
