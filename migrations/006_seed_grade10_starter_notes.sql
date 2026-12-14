-- Original school-prepared Grade 10 starter notes aligned to the corresponding KICD curriculum designs.
INSERT INTO learning_resources(school_id,title,description,subject,grade,strand,resource_type,resource_url,published)
SELECT s.id, v.title, v.description, v.subject, v.grade, v.strand, 'notes', v.resource_url, TRUE
FROM schools s
CROSS JOIN (VALUES
('Grade 10 Physics: Moments, Equilibrium and Stability','Original school-prepared revision notes with a worked moment calculation, practical investigation and competency-based questions. Use alongside the teacher scheme of work.','Physics','Grade 10','Mechanics and Thermal Physics — Moments and equilibrium','https://nyabururu-girls-school.onrender.com/resources/grade-10-physics-moments.html'),
('Grade 10 Chemistry: Periodic Table, Ions and Equations','Original school-prepared notes on groups and periods, ion formation, ionic formulae and balancing equations, with worked examples and inquiry questions.','Chemistry','Grade 10','Inorganic Chemistry — Periodic table','https://nyabururu-girls-school.onrender.com/resources/grade-10-chemistry-periodic-table.html'),
('Grade 10 General Science: The Cell and Microscope Skills','Original school-prepared notes on cell structures, plant and animal cells, microscope safety and scientific drawing.','General Science','Grade 10','Living Things and Environment — The cell','https://nyabururu-girls-school.onrender.com/resources/grade-10-general-science-cell.html')
) AS v(title,description,subject,grade,strand,resource_url)
WHERE upper(s.code)='NYABURURU'
ON CONFLICT (school_id,title,grade) DO NOTHING;
INSERT INTO schema_migrations(version) VALUES ('006_seed_grade10_starter_notes') ON CONFLICT DO NOTHING;
