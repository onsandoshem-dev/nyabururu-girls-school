const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Pool}=require("pg");
const bcrypt=require("bcryptjs");
const {spawn}=require("node:child_process");
const net=require("node:net");
const path=require("node:path");
const crypto=require("node:crypto");
const databaseUrl=process.env.TEST_DATABASE_URL;
test("teacher submission, school-admin approval and public publication flow", {skip:!databaseUrl}, async()=>{
 const pool=new Pool({connectionString:databaseUrl,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:3});
 let child,schoolId;
 const code="NYABURURU";
 const emailTeacher="teacher-hub-test@example.invalid",emailAdmin="admin-hub-test@example.invalid",password="Temporary-Test-Password-123!";
 const serverPort=await new Promise((resolve,reject)=>{const s=net.createServer();s.listen(0,"127.0.0.1",()=>{const p=s.address().port;s.close(()=>resolve(p));});s.on("error",reject);});
 const base="http://127.0.0.1:"+serverPort;
 try{
  const old=await pool.query("SELECT id FROM schools WHERE code=$1",[code]);for(const row of old.rows){await pool.query("DELETE FROM learning_resources WHERE school_id=$1",[row.id]);await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[row.id]);await pool.query("DELETE FROM schools WHERE id=$1",[row.id]);}
  const school=await pool.query("INSERT INTO schools(name,code) VALUES('Hub API Test School',$1) RETURNING id",[code]);schoolId=school.rows[0].id;
  const hash=await bcrypt.hash(password,4);
  const admin=await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Hub Test Admin',$2,$3,'school_admin') RETURNING id",[schoolId,emailAdmin,hash]);
  await pool.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Hub Test Teacher',$2,$3,'teacher')",[schoolId,emailTeacher,hash]);
  child=spawn(process.execPath,[path.join(__dirname,"../server.js")],{env:{...process.env,DATABASE_URL:databaseUrl,PGSSLMODE:"disable",SESSION_SECRET:"test-session-secret-"+crypto.randomBytes(32).toString("hex"),PORT:String(serverPort),NODE_ENV:"test"},stdio:"ignore"});
  let ready=false;
  for(let i=0;i<40;i++){try{const r=await fetch(base+"/api/health");if(r.ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,150));}
  assert.equal(ready,true,"test server should start");
  const hubPage=await fetch(base+"/learning");assert.equal(hubPage.status,200,"learning hub page should be served");
  const guidePage=await fetch(base+"/resources/grade-10-physics-moments.html");assert.equal(guidePage.status,200,"Grade 10 guide should be served");

  async function login(email){
   const csrfResponse=await fetch(base+"/api/auth/csrf");const csrfData=await csrfResponse.json();
   const csrfCookie=(csrfResponse.headers.get("set-cookie")||"").match(/nyabururu_csrf=([^;]+)/)?.[1];
   const loginResponse=await fetch(base+"/api/auth/login",{method:"POST",headers:{"content-type":"application/json","cookie":"nyabururu_csrf="+csrfCookie,"x-csrf-token":csrfData.csrfToken},body:JSON.stringify({schoolCode:code,email,password})});
   assert.equal(loginResponse.status,200,"test user should log in");
   const cookies=loginResponse.headers.get("set-cookie")||"";
   const session=cookies.match(/nyabururu_session=([^;]+)/)?.[1],csrf=cookies.match(/nyabururu_csrf=([^;]+)/)?.[1];
   assert.ok(session&&csrf,"login should set signed session and CSRF cookies");
   return {cookie:"nyabururu_session="+session+"; nyabururu_csrf="+csrf,csrf};
  }
  const teacher=await login(emailTeacher),adminSession=await login(emailAdmin);
  const submit=await fetch(base+"/api/learning/resources",{method:"POST",headers:{"content-type":"application/json","cookie":teacher.cookie,"x-csrf-token":teacher.csrf},body:JSON.stringify({title:"API test Physics notes",description:"Test-only resource",subject:"Physics",grade:"Grade 10",resourceType:"notes",strand:"Test strand",resourceUrl:"https://example.invalid/physics.pdf"})});
  assert.equal(submit.status,201,"teacher should submit a resource");
  const resource=(await submit.json()).resource;
  assert.equal(resource.published,false,"teacher submissions must await approval");
  const teacherList=await fetch(base+"/api/learning/resources/manage",{headers:{cookie:teacher.cookie}});
  assert.equal(teacherList.status,200);assert.equal((await teacherList.json()).resources.length,1);
  const publicBefore=await fetch(base+"/api/learning/resources").then(r=>r.json());
  assert.equal(publicBefore.resources.some(x=>x.id===resource.id),false,"unapproved resource must stay private");
  const forbidden=await fetch(base+"/api/learning/resources/"+resource.id+"/approve",{method:"POST",headers:{cookie:teacher.cookie,"x-csrf-token":teacher.csrf}});
  assert.equal(forbidden.status,403,"teacher cannot approve resources");
  const adminList=await fetch(base+"/api/learning/resources/manage",{headers:{cookie:adminSession.cookie}});
  assert.equal(adminList.status,200);assert.equal((await adminList.json()).resources.length,1,"school admin should see school submissions");
  const approve=await fetch(base+"/api/learning/resources/"+resource.id+"/approve",{method:"POST",headers:{cookie:adminSession.cookie,"x-csrf-token":adminSession.csrf}});
  assert.equal(approve.status,200,"school admin should approve resource");
  const publicAfter=await fetch(base+"/api/learning/resources").then(r=>r.json());
  assert.equal(publicAfter.resources.some(x=>x.id===resource.id),true,"approved resource should be public");
 }finally{
  if(child){child.kill("SIGTERM");await new Promise(resolve=>{child.once("exit",resolve);setTimeout(resolve,1500).unref();});}
  if(schoolId){await pool.query("DELETE FROM learning_resources WHERE school_id=$1",[schoolId]).catch(()=>{});await pool.query("DELETE FROM audit_logs WHERE school_id=$1",[schoolId]).catch(()=>{});await pool.query("DELETE FROM schools WHERE id=$1",[schoolId]).catch(()=>{});}
  await pool.end();
 }
});
