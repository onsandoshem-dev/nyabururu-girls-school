-- Provide a downloadable, subject-specific starter revision guide for each learning area and grade.
INSERT INTO learning_resources(school_id,title,description,subject,grade,strand,resource_type,resource_url,published)
SELECT s.id,
       g.grade || ' ' || v.subject || ' Revision Notes - Starter Guide',
       'Original school-prepared starter revision guide covering ' || v.focus || ' Confirm grade-specific scope with the official KICD curriculum design and your subject teacher.',
       v.subject,
       g.grade,
       'Subject revision focus and self-check',
       'ebook',
       'https://nyabururu-girls-school.onrender.com/downloads/' || lower(replace(g.grade,' ','-')) || '/' || v.slug || '.pdf',
       TRUE
FROM schools s
CROSS JOIN (VALUES ('Grade 10'),('Grade 11'),('Grade 12')) AS g(grade)
CROSS JOIN (VALUES
('English','Reading comprehension; grammar and language use; functional and creative writing; oral communication; literary response.','english'),
('Kiswahili','Ufahamu na ufupisho; sarufi; insha za aina mbalimbali; mazungumzo; uchambuzi wa fasihi.','kiswahili'),
('Kenya Sign Language','Everyday and academic vocabulary; sentence structure; classifiers; facial and body markers; spatial grammar; interpretation.','kenya-sign-language'),
('Information Communication Technology','Digital systems and devices; data and information; computer networks and communication; digital productivity and collaboration; cybersecurity, privacy and digital citizenship.','information-communication-technology'),
('Core Mathematics','Algebra and functions; geometry and trigonometry; number and measurement; statistics and probability; mathematical modelling.','core-mathematics'),
('Essential Mathematics','Numeracy; ratios and percentages; money and financial literacy; measurement; interpreting data; practical problem-solving.','essential-mathematics'),
('Community Service Learning','Identifying community needs; project planning; teamwork; ethical participation; implementation; evidence collection and reflection.','community-service-learning'),
('Physical Education','Physical fitness; movement skills; games and tactics; training principles; health and wellbeing; safety and inclusion.','physical-education'),
('Literature in English','Literary genres; plot and structure; characterisation; themes; imagery and style; context and critical response.','literature-in-english'),
('Fasihi ya Kiswahili','Tanzu za fasihi; dhamira; wahusika; muundo na mtindo; matumizi ya lugha; muktadha na uhakiki.','fasihi-ya-kiswahili'),
('Indigenous Languages','Oral traditions; sound systems; vocabulary; grammar; reading and writing; cultural knowledge and language preservation.','indigenous-languages'),
('Sign Language','Sign vocabulary; sentence structure; non-manual markers; spatial grammar; discourse; interpretation and communication ethics.','sign-language'),
('Arabic','Arabic script and reading; vocabulary; grammar; listening; speaking; guided writing and cultural context.','arabic'),
('French','Vocabulary and expressions; grammar; listening comprehension; spoken interaction; reading; guided writing and culture.','french'),
('German','Vocabulary and expressions; sentence structure; listening; spoken interaction; reading comprehension; guided writing and culture.','german'),
('Mandarin Chinese','Pronunciation and tones; characters; vocabulary; sentence patterns; listening and speaking; reading and cultural context.','mandarin-chinese'),
('History and Citizenship','Historical sources; chronology; continuity and change; governance; citizenship; human rights and civic responsibility.','history-and-citizenship'),
('Geography','Map and fieldwork skills; physical systems; population and settlement; economic activities; environment; geographical data.','geography'),
('Christian Religious Education','Biblical texts and interpretation; Christian beliefs; moral decision-making; worship and community; justice and stewardship.','christian-religious-education'),
('Islamic Religious Education','Qur''an and Hadith; articles of faith; worship; Islamic ethics; family and society; responsible citizenship.','islamic-religious-education'),
('Hindu Religious Education','Hindu texts and teachings; dharma and karma; worship and festivals; values; family and society; ethical living.','hindu-religious-education'),
('Business Studies','Entrepreneurship; business environment; markets and customers; financial literacy; records; management and ethics.','business-studies'),
('Music and Dance','Elements of music; rhythm and notation; listening and appreciation; composition; performance; movement and cultural context.','music-and-dance'),
('Theatre and Film','Script and story; acting; directing; stagecraft; camera and sound; editing; production teamwork and media ethics.','theatre-and-film'),
('Fine Arts','Elements and principles of art; drawing; colour; 2D and 3D media; design processes; visual analysis and critique.','fine-arts'),
('Sports and Recreation','Rules and officiating; fitness and conditioning; skills and tactics; teamwork; leadership; safety and inclusive recreation.','sports-and-recreation'),
('Biology','Cell structure and function; biodiversity; organismal systems; inheritance; ecology; practical investigation and data handling.','biology'),
('Chemistry','Atomic structure; periodic patterns; chemical bonding; reactions and equations; quantitative chemistry; acids and bases; laboratory practice.','chemistry'),
('Physics','Mechanics; thermal physics; waves and optics; electricity; magnetism; measurement; experimental design and data analysis.','physics'),
('General Science','Scientific inquiry; matter and materials; energy; living systems; Earth and environment; evidence and data interpretation.','general-science'),
('Agriculture','Soil and water; crop production; livestock; farm tools and safety; agribusiness; sustainable and climate-smart practices.','agriculture'),
('Computer Studies','Computational thinking; algorithms; programming; data representation; hardware and software; networks; cybersecurity and digital ethics.','computer-studies'),
('Home Science','Nutrition; food preparation and hygiene; textiles and clothing; family wellbeing; consumer education; health and safety.','home-science'),
('Aviation','Principles of flight; aircraft systems; aviation weather; navigation basics; communication; operational safety and human factors.','aviation'),
('Building Construction','Construction materials; technical drawings; measurement; site preparation; foundations; structural elements; finishes and site safety.','building-construction'),
('Electricity','Electrical quantities; circuit laws; components; wiring principles; protection; testing; renewable electricity and safety.','electricity'),
('Metalwork','Materials and properties; measuring and marking out; hand tools; joining; forming; machining; finishing and workshop safety.','metalwork'),
('Power Mechanics','Engine principles; power transmission; lubrication; cooling; maintenance; fault diagnosis; workshop safety and environmental care.','power-mechanics'),
('Woodwork','Timber and manufactured boards; tools; measurement; joints; design; assembly; finishing and workshop safety.','woodwork'),
('Media Technology','Media literacy; photography; audio and video; scripting; production planning; editing; publishing; copyright and digital safety.','media-technology'),
('Marine and Fisheries Technology','Aquatic ecosystems; fish biology; fisheries resources; gear and vessels; handling and processing; conservation and water safety.','marine-and-fisheries-technology')
) AS v(subject,focus,slug)
WHERE upper(s.code)='NYABURURU'
ON CONFLICT (school_id,title,grade) DO NOTHING;
INSERT INTO schema_migrations(version) VALUES ('010_seed_subject_revision_guides') ON CONFLICT DO NOTHING;
