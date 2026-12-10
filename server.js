const express=require("express");
const helmet=require("helmet");
const rateLimit=require("express-rate-limit");
const cookieParser=require("cookie-parser");
const crypto=require("node:crypto");
const path=require("node:path");
const {Pool}=require("pg");
const bcrypt=require("bcryptjs");
const app=express(), production=process.env.NODE_ENV==="production", root=path.join(__dirname,"public");
const pool=process.env.DATABASE_URL?new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:5,connectionTimeoutMillis:5000}):null;
const secret=process.env.SESSION_SECRET, SESSION_MS=8*60*60*1000, COOKIE="nyabururu_session", CSRF="nyabururu_csrf";
const digest=v=>crypto.createHash("sha256").update(v).digest("hex");
const sign=v=>crypto.createHmac("sha256",secret||"missing-secret").update(v).digest("base64url");
const equal=(a,b)=>{if(!a||!b)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y);};
const cookieOpts={httpOnly:true,secure:production,sameSite:"strict",path:"/"};
const csrfOpts={httpOnly:false,secure:production,sameSite:"strict",path:"/"};
app.disable("x-powered-by");app.set("trust proxy",1);
app.use(helmet({contentSecurityPolicy:{directives:{defaultSrc:["'self'"],scriptSrc:["'self'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'","data:","https://images.unsplash.com"],connectSrc:["'self'"],objectSrc:["'none'"],frameAncestors:["'none'"],upgradeInsecureRequests:production?[]:null}}}));
app.use(express.json({limit:"32kb"}));app.use(cookieParser());
app.use(express.static(root,{index:"index.html",dotfiles:"deny",etag:true,maxAge:production?"1h":0}));
const csrfCheck=(req,res,next)=>{if(!equal(req.cookies[CSRF],req.get("x-csrf-token")))return res.status(403).json({error:"Security token missing or invalid. Refresh and try again."});next();};
const limiter=rateLimit({windowMs:15*60*1000,limit:8,standardHeaders:"draft-7",legacyHeaders:false,message:{error:"Too many sign-in attempts. Try again later."}});
function dbReady(req,res,next){if(!pool||!secret||secret.length<32)return res.status(503).json({error:"Portal authentication is not configured. A database and session secret are required."});pool.query("SELECT 1").then(()=>next()).catch(()=>res.status(503).json({error:"School database is temporarily unavailable."}));}
function userRequired(req,res,next){
 const raw=req.cookies[COOKIE]||"",parts=raw.split("."),token=parts[0],signature=parts[1];
 if(!token||!signature||!equal(signature,sign(token)))return res.status(401).json({error:"Please sign in."});
 pool.query("SELECT s.id AS session_id,u.id,u.school_id,u.full_name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.active=TRUE",[digest(token)])
 .then(q=>{if(!q.rowCount)return res.status(401).json({error:"Session expired. Please sign in again."});req.user=q.rows[0];req.sessionId=q.rows[0].session_id;next();})
 .catch(()=>res.status(500).json({error:"Unable to validate session."}));
}
const roles=(...allowed)=>(req,res,next)=>allowed.includes(req.user.role)?next():res.status(403).json({error:"You do not have permission to access this resource."});
async function audit(user,action,type){await pool.query("INSERT INTO audit_logs(school_id,actor_user_id,action,entity_type) VALUES($1,$2,$3,$4)",[user.school_id,user.id,action,type]);}

app.get("/api/health",(req,res)=>res.json({status:"ok",service:"Nyabururu Girls School Portal",databaseConfigured:!!pool,authenticationConfigured:!!(pool&&secret&&secret.length>=32)}));
app.get("/api/ready",async(req,res)=>{if(!pool||!secret||secret.length<32)return res.status(503).json({status:"not_ready",reason:"Database or session secret not configured"});try{await pool.query("SELECT 1 FROM schema_migrations LIMIT 1");res.json({status:"ready"});}catch{res.status(503).json({status:"not_ready",reason:"Database migration not applied"});}});
app.get("/api/auth/csrf",(req,res)=>{const token=crypto.randomBytes(32).toString("base64url");res.cookie(CSRF,token,{...csrfOpts,maxAge:30*60*1000});res.set("Cache-Control","no-store").json({csrfToken:token});});
app.post("/api/auth/login",limiter,csrfCheck,dbReady,async(req,res)=>{
 const schoolCode=String(req.body.schoolCode||"").trim().toUpperCase(),email=String(req.body.email||"").trim().toLowerCase(),password=String(req.body.password||"");
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!password||password.length>256)return res.status(400).json({error:"Enter a valid email and password."});
 try{
  const q=await pool.query("SELECT u.id,u.school_id,u.full_name,u.email,u.password_hash,u.role FROM users u JOIN schools sc ON sc.id=u.school_id WHERE upper(sc.code)=$1 AND lower(u.email)=$2 AND u.active=TRUE LIMIT 2",[schoolCode,email]);
  const user=q.rowCount===1?q.rows[0]:null;
  const valid=user?await bcrypt.compare(password,user.password_hash):false;
  if(!valid)return res.status(401).json({error:"Email or password is incorrect."});
  const token=crypto.randomBytes(32).toString("base64url"),csrf=crypto.randomBytes(32).toString("base64url");
  await pool.query("INSERT INTO sessions(user_id,token_hash,csrf_hash,expires_at) VALUES($1,$2,$3,$4)",[user.id,digest(token),digest(csrf),new Date(Date.now()+SESSION_MS)]);
  await audit(user,"auth.login","session");
  res.cookie(COOKIE,token+"."+sign(token),{...cookieOpts,maxAge:SESSION_MS});
  res.cookie(CSRF,csrf,{...csrfOpts,maxAge:SESSION_MS});
  res.set("Cache-Control","no-store").json({user:{name:user.full_name,email:user.email,role:user.role}});
 }catch(e){console.error("Login error:",e.message);res.status(500).json({error:"Sign-in could not be completed."});}
});
app.get("/api/auth/me",dbReady,userRequired,(req,res)=>res.set("Cache-Control","no-store").json({user:{name:req.user.full_name,email:req.user.email,role:req.user.role}}));
app.post("/api/auth/logout",dbReady,csrfCheck,userRequired,async(req,res)=>{try{await pool.query("DELETE FROM sessions WHERE id=$1",[req.sessionId]);res.clearCookie(COOKIE,cookieOpts);res.clearCookie(CSRF,csrfOpts);res.json({ok:true});}catch{res.status(500).json({error:"Could not sign out."});}});
app.get("/api/portal/summary",dbReady,userRequired,roles("school_admin","registrar","finance","teacher"),async(req,res)=>{
 try{
  const sid=req.user.school_id;
  const [learners,staff,classes,announcements]=await Promise.all([
   pool.query("SELECT count(*)::int total FROM learners WHERE school_id=$1 AND status='active'",[sid]),
   pool.query("SELECT count(*)::int total FROM users WHERE school_id=$1 AND role IN ('teacher','registrar','finance') AND active=TRUE",[sid]),
   pool.query("SELECT count(*)::int total FROM classes WHERE school_id=$1",[sid]),
   pool.query("SELECT id,title,body,published_at FROM announcements WHERE school_id=$1 AND published_at IS NOT NULL ORDER BY published_at DESC LIMIT 5",[sid])
  ]);
  res.set("Cache-Control","no-store").json({counts:{learners:learners.rows[0].total,staff:staff.rows[0].total,classes:classes.rows[0].total},announcements:announcements.rows});
 }catch{res.status(500).json({error:"Could not load school summary."});}
});
app.get("/portal",(req,res)=>res.sendFile(path.join(root,"portal.html")));
app.get("/portal.html",(req,res)=>res.sendFile(path.join(root,"portal.html")));
app.get("/api/*",(req,res)=>res.status(404).json({error:"API route not found."}));
app.use((err,req,res,next)=>{console.error("Request error:",err.message);res.status(500).json({error:"An unexpected server error occurred."});});
const server=app.listen(Number(process.env.PORT||3000),"0.0.0.0",()=>console.log("Nyabururu Girls website listening"));
async function shutdown(){server.close(async()=>{if(pool)await pool.end();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();}
process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown);
