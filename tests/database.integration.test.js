const {test}=require("node:test");
const assert=require("node:assert/strict");
const {Pool}=require("pg");
const url=process.env.TEST_DATABASE_URL;
test("school data relationships are isolated by school", {skip:!url}, async t=>{
 const pool=new Pool({connectionString:url,ssl:process.env.PGSSLMODE==="disable"?false:{rejectUnauthorized:false},max:2});
 const a=await pool.connect(),b=await pool.connect();
 let schoolA,schoolB,userA,classA,learnerA;
 try{
  await a.query("BEGIN");
  const sa=await a.query("INSERT INTO schools(name,code) VALUES('Test School A','TSTA') RETURNING id");schoolA=sa.rows[0].id;
  const sb=await a.query("INSERT INTO schools(name,code) VALUES('Test School B','TSTB') RETURNING id");schoolB=sb.rows[0].id;
  const ua=await a.query("INSERT INTO users(school_id,full_name,email,password_hash,role) VALUES($1,'Admin A','a@test.invalid','hash','school_admin') RETURNING id",[schoolA]);userA=ua.rows[0].id;
  const ca=await a.query("INSERT INTO classes(school_id,name,academic_year) VALUES($1,'Grade 10',2026) RETURNING id",[schoolA]);classA=ca.rows[0].id;
  const la=await a.query("INSERT INTO learners(school_id,admission_number,class_id) VALUES($1,'TST-001',$2) RETURNING id",[schoolA,classA]);learnerA=la.rows[0].id;
  await a.query("SAVEPOINT cross_school_1");
  await assert.rejects(()=>a.query("INSERT INTO attendance(school_id,learner_id,attendance_date,status,recorded_by) VALUES($1,$2,'2026-01-01','present',$3)",[schoolB,learnerA,userA]));
  await a.query("ROLLBACK TO SAVEPOINT cross_school_1");
  await a.query("SAVEPOINT cross_school_2");
  await assert.rejects(()=>a.query("INSERT INTO learners(school_id,admission_number,class_id) VALUES($1,'TST-002',$2)",[schoolB,classA]));
  await a.query("ROLLBACK TO SAVEPOINT cross_school_2");
  await a.query("SAVEPOINT cross_school_3");
  await assert.rejects(()=>a.query("INSERT INTO parent_links(school_id,parent_user_id,learner_id) VALUES($1,$2,$3)",[schoolB,userA,learnerA]));
  await a.query("ROLLBACK TO SAVEPOINT cross_school_3");
  await a.query("SAVEPOINT learning_resource_school_scope");
  await a.query("INSERT INTO learning_resources(school_id,title,subject,grade,resource_type,resource_url,created_by) VALUES($1,'Physics notes','Physics','Grade 10','notes','https://example.test/physics.pdf',$2)",[schoolA,userA]);
  await assert.rejects(()=>a.query("INSERT INTO learning_resources(school_id,title,subject,grade,resource_type,resource_url,created_by) VALUES($1,'Cross-school notes','Physics','Grade 10','notes','https://example.test/other.pdf',$2)",[schoolB,userA]));
  await a.query("ROLLBACK TO SAVEPOINT learning_resource_school_scope");
  await a.query("SAVEPOINT learning_resource_validation");
  const seeded=await a.query("INSERT INTO learning_resources(school_id,title,subject,grade,resource_type,resource_url,published) VALUES($1,'Official curriculum design','Physics','Grade 10','guide','https://kicd.ac.ke/cbc-materials/curriculum-designs/senior-school-designs/',TRUE) RETURNING published,created_by",[schoolA]);
  assert.equal(seeded.rows[0].published,true);
  assert.equal(seeded.rows[0].created_by,null);
  await assert.rejects(()=>a.query("INSERT INTO learning_resources(school_id,title,subject,grade,resource_type,resource_url) VALUES($1,'Invalid grade','Physics','Grade 9','guide','https://example.test/grade9')",[schoolA]));
  await a.query("ROLLBACK TO SAVEPOINT learning_resource_validation");

  const count=await a.query("SELECT count(*)::int n FROM learners WHERE school_id=$1",[schoolA]);
  assert.equal(count.rows[0].n,1);
  await a.query("ROLLBACK");
 }catch(error){await a.query("ROLLBACK").catch(()=>{});throw error;}
 finally{a.release();b.release();await pool.end();}
});
