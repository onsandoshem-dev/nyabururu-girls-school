const fs=require("node:fs");
const path=require("node:path");
const {Pool}=require("pg");
if(!process.env.DATABASE_URL) throw new Error("DATABASE_URL is required.");
const pool=new Pool({connectionString:process.env.DATABASE_URL,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:1});
async function main(){
 const dir=path.join(__dirname,"../migrations");
 const files=fs.readdirSync(dir).filter(f=>/^\d+_.*\.sql$/.test(f)).sort();
 for(const file of files){
  const version=file.startsWith("001_")?"001_initial_school_platform":file.startsWith("002_")?"002_operational_modules":file.startsWith("003_")?"003_admissions_enrichment":file.replace(/\\.sql$/,"");
  const client=await pool.connect();
  try{
   await client.query("BEGIN");
   await client.query("SELECT pg_advisory_xact_lock(hashtext('nyabururu_schema_migrations'))");
   const exists=await client.query("SELECT to_regclass('public.schema_migrations') AS table_name");
   if(exists.rows[0].table_name){
    const applied=await client.query("SELECT 1 FROM schema_migrations WHERE version=$1",[version]);
    if(applied.rowCount){await client.query("COMMIT");console.log("Already applied:",version);continue;}
   }
   await client.query(fs.readFileSync(path.join(dir,file),"utf8"));
   await client.query("INSERT INTO schema_migrations(version) VALUES($1) ON CONFLICT DO NOTHING",[version]);
   await client.query("COMMIT");
   console.log("Applied:",version);
  }catch(error){await client.query("ROLLBACK");throw error;}
  finally{client.release();}
 }
}
main().catch(error=>{console.error("Migration failed:",error.message);process.exitCode=1;}).finally(()=>pool.end());
