-- Seed starter auto-marked science practice quizzes. Teachers can create more by grade and subject.
INSERT INTO learning_quizzes(school_id,title,description,subject,grade,questions,published)
SELECT s.id,v.title,v.description,v.subject,'Grade 10',v.questions::jsonb,TRUE
FROM schools s CROSS JOIN (VALUES
('Biology practice: Cells and microscopy','Three formative questions on cell structure and microscope use.','Biology','[
 {"prompt":"Which organelle is the main site of aerobic respiration?","options":["Ribosome","Mitochondrion","Nucleus","Vacuole"],"correctIndex":1,"explanation":"Mitochondria are the main site of aerobic respiration in eukaryotic cells."},
 {"prompt":"Which structure is present in plant cells but not animal cells?","options":["Cell membrane","Cytoplasm","Cellulose cell wall","Nucleus"],"correctIndex":2,"explanation":"Plant cells have a cellulose cell wall; animal cells do not."},
 {"prompt":"Which microscope adjustment should be used for fine focusing at high power?","options":["Coarse adjustment","Fine adjustment","Stage clip","Mirror only"],"correctIndex":1,"explanation":"Use the fine adjustment for precise focusing, especially at high power."}
]'),
('Chemistry practice: Ions and equations','Three formative questions on ion formation and balancing equations.','Chemistry','[
 {"prompt":"A magnesium atom forms Mg2+ by:","options":["Gaining two electrons","Losing two electrons","Gaining two protons","Losing two neutrons"],"correctIndex":1,"explanation":"Mg loses two outer electrons to form Mg2+."},
 {"prompt":"What is the correct formula for calcium chloride?","options":["CaCl","CaCl2","Ca2Cl","Ca2Cl2"],"correctIndex":1,"explanation":"Ca2+ is balanced by two Cl- ions, giving CaCl2."},
 {"prompt":"Which coefficients balance H2 + O2 -> H2O?","options":["1,1,1","2,1,2","1,2,1","2,2,1"],"correctIndex":1,"explanation":"2H2 + O2 -> 2H2O has four hydrogen atoms and two oxygen atoms on each side."}
]'),
('Physics practice: Moments and equilibrium','Three formative questions on moments and rotational equilibrium.','Physics','[
 {"prompt":"The moment of a force is calculated using:","options":["Force x perpendicular distance","Mass x speed","Force / area","Mass x height"],"correctIndex":0,"explanation":"Moment = force multiplied by perpendicular distance from the pivot."},
 {"prompt":"A 20 N force acts perpendicularly 0.25 m from a pivot. What is the moment?","options":["0.8 N m","5 N m","20.25 N m","80 N m"],"correctIndex":1,"explanation":"20 x 0.25 = 5 N m."},
 {"prompt":"For rotational equilibrium, the total clockwise moment is:","options":["Always zero","Greater than anticlockwise moment","Equal to anticlockwise moment","Unrelated to anticlockwise moment"],"correctIndex":2,"explanation":"The principle of moments states that clockwise and anticlockwise moments balance."}
]')
) AS v(title,description,subject,questions)
WHERE upper(s.code)='NYABURURU'
ON CONFLICT (school_id,title,grade) DO NOTHING;
INSERT INTO schema_migrations(version) VALUES ('009_seed_starter_auto_mark_quizzes') ON CONFLICT DO NOTHING;
