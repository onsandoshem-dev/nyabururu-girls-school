-- Teacher-owned notes with a real review gate; drafts and pending notes are never visible to learners.
CREATE TABLE IF NOT EXISTS teacher_learning_notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  subject TEXT NOT NULL CHECK (char_length(subject) BETWEEN 2 AND 100),
  grade TEXT NOT NULL CHECK (grade IN ('Grade 10','Grade 11','Grade 12')),
  strand TEXT NOT NULL DEFAULT '' CHECK (char_length(strand) <= 180),
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 180),
  body_markdown TEXT NOT NULL CHECK (char_length(body_markdown) BETWEEN 100 AND 30000),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','pending_review','approved','changes_requested')),
  created_by UUID NOT NULL,
  reviewed_by UUID,
  review_comment TEXT,
  submitted_at TIMESTAMPTZ,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  FOREIGN KEY (created_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  FOREIGN KEY (reviewed_by,school_id) REFERENCES users(id,school_id) ON DELETE RESTRICT,
  UNIQUE (id,school_id)
);
CREATE INDEX IF NOT EXISTS teacher_learning_notes_public_idx
  ON teacher_learning_notes(school_id,status,grade,subject,updated_at DESC);
CREATE INDEX IF NOT EXISTS teacher_learning_notes_author_idx
  ON teacher_learning_notes(school_id,created_by,status,updated_at DESC);

-- Reusable, grade-specific science practice banks. Every item is objective and automatically marked.
INSERT INTO learning_quizzes(school_id,title,description,subject,grade,questions,published)
SELECT s.id,v.title,v.description,v.subject,v.grade,v.questions::jsonb,TRUE
FROM schools s CROSS JOIN (VALUES
('Grade 11 Biology: Cell processes and transport','Grade 11 formative practice: apply cell biology concepts.','Biology','Grade 11','[
{"prompt":"A cell placed in a concentrated salt solution loses water. Which process explains this?","options":["Diffusion","Osmosis","Active transport","Transpiration"],"correctIndex":1,"explanation":"Water moves across a selectively permeable membrane from higher water potential to lower water potential by osmosis."},
{"prompt":"Which organelle modifies and packages proteins for secretion?","options":["Golgi apparatus","Ribosome","Chloroplast","Vacuole"],"correctIndex":0,"explanation":"The Golgi apparatus modifies, sorts and packages proteins into vesicles."},
{"prompt":"A substance moves against its concentration gradient using ATP. This is:","options":["Diffusion","Osmosis","Active transport","Facilitated diffusion"],"correctIndex":2,"explanation":"Active transport uses energy to move substances against a concentration gradient."},
{"prompt":"Which statement best describes an enzyme?","options":["A biological catalyst","A stored carbohydrate","A cell membrane","A genetic code"],"correctIndex":0,"explanation":"Enzymes are biological catalysts that lower activation energy without being consumed."},
{"prompt":"Why does increasing temperature beyond an enzyme''s optimum reduce its activity?","options":["The substrate disappears","The active site changes shape","The enzyme becomes a carbohydrate","The pH becomes neutral"],"correctIndex":1,"explanation":"High temperatures can denature an enzyme, changing the active site so the substrate binds less effectively."},
{"prompt":"Which structure controls what enters and leaves a cell?","options":["Cell wall","Cell membrane","Nucleolus","Chromosome"],"correctIndex":1,"explanation":"The selectively permeable cell membrane regulates movement of substances."},
{"prompt":"A red blood cell placed in distilled water is likely to:","options":["Shrink","Remain unchanged","Swell and possibly burst","Become a plant cell"],"correctIndex":2,"explanation":"Water enters the cell by osmosis because the surrounding solution has a higher water potential."},
{"prompt":"Which observation is evidence of diffusion?","options":["A dye spreads through still water","A seed germinates","A muscle contracts","A leaf loses water vapour"],"correctIndex":0,"explanation":"Dye particles move from a region of high concentration to low concentration until more evenly distributed."}
]'),
('Grade 11 Chemistry: Bonding and quantitative chemistry','Grade 11 practice: bonding, formulae and reacting quantities.','Chemistry','Grade 11','[
{"prompt":"Which bond forms when a pair of electrons is shared between atoms?","options":["Ionic","Covalent","Metallic","Hydrogen"],"correctIndex":1,"explanation":"A covalent bond is a shared pair of electrons between atoms."},
{"prompt":"What is the relative formula mass of CaCO3? (Ca=40, C=12, O=16)","options":["68","84","100","116"],"correctIndex":2,"explanation":"Mr = 40 + 12 + (3 x 16) = 100."},
{"prompt":"How many moles are present in 18 g of water? (Mr=18)","options":["0.5 mol","1 mol","2 mol","18 mol"],"correctIndex":1,"explanation":"Moles = mass / molar mass = 18/18 = 1 mol."},
{"prompt":"Which particle is transferred during ionic bond formation?","options":["Proton","Neutron","Electron","Whole atom"],"correctIndex":2,"explanation":"Ionic bonding involves electron transfer, forming oppositely charged ions."},
{"prompt":"A solution has pH 2. It is best described as:","options":["Strongly acidic","Neutral","Weakly alkaline","Strongly alkaline"],"correctIndex":0,"explanation":"A pH well below 7 indicates an acidic solution."},
{"prompt":"What is the coefficient of oxygen when 2H2 + O2 -> 2H2O is balanced?","options":["1","2","3","4"],"correctIndex":0,"explanation":"One O2 molecule supplies the two oxygen atoms in two water molecules."},
{"prompt":"Which apparatus is most suitable for measuring a fixed accurate volume in a titration?","options":["Beaker","Conical flask","Volumetric pipette","Evaporating dish"],"correctIndex":2,"explanation":"A volumetric pipette is designed to deliver a precise fixed volume."},
{"prompt":"If 0.5 mol of a gas occupies 12 dm3 under stated conditions, what volume does 1 mol occupy at the same conditions?","options":["6 dm3","12 dm3","18 dm3","24 dm3"],"correctIndex":3,"explanation":"At the same conditions volume is proportional to amount: 12/0.5 = 24 dm3 mol-1."}
]'),
('Grade 11 Physics: Forces, energy and electricity','Grade 11 practice: mechanics, energy and simple circuits.','Physics','Grade 11','[
{"prompt":"A 4 kg object accelerates at 3 m/s2. What resultant force acts on it?","options":["1.3 N","7 N","12 N","24 N"],"correctIndex":2,"explanation":"Newton''s second law: F = ma = 4 x 3 = 12 N."},
{"prompt":"Which quantity is the rate of doing work?","options":["Power","Momentum","Pressure","Impulse"],"correctIndex":0,"explanation":"Power is work done or energy transferred per unit time."},
{"prompt":"A 2 kg object is raised 5 m. Taking g=10 N/kg, its gain in gravitational potential energy is:","options":["10 J","25 J","50 J","100 J"],"correctIndex":3,"explanation":"GPE = mgh = 2 x 10 x 5 = 100 J."},
{"prompt":"Two resistors of 2 ohm and 3 ohm are connected in series. Their total resistance is:","options":["1.2 ohm","2.5 ohm","5 ohm","6 ohm"],"correctIndex":2,"explanation":"Series resistances add: 2 + 3 = 5 ohm."},
{"prompt":"Which instrument is connected in parallel to measure potential difference?","options":["Ammeter","Voltmeter","Fuse","Switch"],"correctIndex":1,"explanation":"A voltmeter is connected in parallel across the component."},
{"prompt":"A 60 W lamp operates for 10 s. Energy transferred is:","options":["6 J","50 J","60 J","600 J"],"correctIndex":3,"explanation":"Energy = power x time = 60 x 10 = 600 J."},
{"prompt":"Momentum is the product of:","options":["Mass and velocity","Force and area","Mass and acceleration","Power and time"],"correctIndex":0,"explanation":"Linear momentum p = mv."},
{"prompt":"Which change increases the pressure exerted by a fixed force?","options":["Increase contact area","Decrease contact area","Decrease force","Remove gravity"],"correctIndex":1,"explanation":"Pressure = force/area; reducing area increases pressure for the same force."}
]'),
('Grade 12 Biology: Genetics and ecology','Grade 12 practice: inheritance, variation and ecosystems.','Biology','Grade 12','[
{"prompt":"A segment of DNA that carries information for a characteristic is a:","options":["Gene","Ribosome","Vacuole","Tissue"],"correctIndex":0,"explanation":"A gene is a DNA sequence that contributes to a functional product and inherited characteristic."},
{"prompt":"If T is dominant to t, which genotype is heterozygous?","options":["TT","tt","Tt","T"],"correctIndex":2,"explanation":"A heterozygote has two different alleles, Tt."},
{"prompt":"Which process produces gametes with half the chromosome number?","options":["Mitosis","Meiosis","Binary fission","Budding"],"correctIndex":1,"explanation":"Meiosis reduces chromosome number and contributes to genetic variation."},
{"prompt":"In a food chain, green plants are usually:","options":["Primary consumers","Decomposers","Producers","Top predators"],"correctIndex":2,"explanation":"Green plants capture light energy and manufacture organic food by photosynthesis."},
{"prompt":"Which factor is density-dependent in a population?","options":["Drought","Flood","Competition for food","Volcanic eruption"],"correctIndex":2,"explanation":"Competition intensifies as population density rises, so it is density-dependent."},
{"prompt":"The observable expression of an organism''s genotype is its:","options":["Phenotype","Allele","Chromosome","Gamete"],"correctIndex":0,"explanation":"Phenotype refers to observable characteristics produced by genotype and environment."},
{"prompt":"Which interaction benefits both species?","options":["Parasitism","Mutualism","Predation","Competition"],"correctIndex":1,"explanation":"Mutualism is an interaction in which both participating species benefit."},
{"prompt":"A mutation is best described as:","options":["A change in genetic material","A type of ecosystem","A food web","A temporary behaviour"],"correctIndex":0,"explanation":"A mutation is a change in DNA sequence or chromosome structure/number."}
]'),
('Grade 12 Chemistry: Equilibrium and electrochemistry','Grade 12 practice: equilibrium, redox and electrochemical cells.','Chemistry','Grade 12','[
{"prompt":"At dynamic equilibrium in a closed system:","options":["Both reactions stop","Forward and reverse rates are equal","Reactants are absent","Products must be equal to reactants"],"correctIndex":1,"explanation":"At dynamic equilibrium forward and reverse reactions continue at equal rates."},
{"prompt":"Oxidation is defined in terms of electrons as:","options":["Gain of electrons","Loss of electrons","Sharing neutrons","Gain of protons"],"correctIndex":1,"explanation":"Oxidation is loss of electrons; reduction is gain of electrons."},
{"prompt":"A catalyst affects the time taken to reach equilibrium by:","options":["Changing the equilibrium constant","Increasing both reaction rates","Changing product yield at equilibrium","Stopping the reverse reaction"],"correctIndex":1,"explanation":"A catalyst speeds up forward and reverse reactions equally; it does not change equilibrium position."},
{"prompt":"Which electrode is the site of oxidation in an electrochemical cell?","options":["Cathode","Anode","Salt bridge","Electrolyte only"],"correctIndex":1,"explanation":"Oxidation occurs at the anode."},
{"prompt":"Increasing pressure favours the side with fewer gas molecules when:","options":["The reaction has gases on both sides","Only solids are present","No gas is involved","The catalyst is removed"],"correctIndex":0,"explanation":"Le Chatelier''s principle predicts increased pressure favours the side with fewer gaseous particles."},
{"prompt":"Which species is reduced in Cu2+ + Zn -> Cu + Zn2+?","options":["Zn","Cu2+","Zn2+","Cu"],"correctIndex":1,"explanation":"Cu2+ gains electrons to form Cu, so it is reduced."},
{"prompt":"What is the purpose of a salt bridge in a galvanic cell?","options":["Supply electrons through the wire","Maintain electrical neutrality by ion movement","Increase electrode mass","Stop the redox reaction"],"correctIndex":1,"explanation":"The salt bridge allows ions to migrate and maintain charge balance in the half-cells."},
{"prompt":"For an exothermic forward reaction, increasing temperature shifts equilibrium:","options":["Towards products","Towards reactants","Nowhere in all cases","Only if a catalyst is added"],"correctIndex":1,"explanation":"Heat behaves like a product in an exothermic forward reaction, so adding heat favours the reverse direction."}
]'),
('Grade 12 Physics: Fields, induction and waves','Grade 12 practice: electric and magnetic fields, induction and waves.','Physics','Grade 12','[
{"prompt":"The electric field strength at a point is defined as:","options":["Force per unit positive test charge","Energy per unit mass","Charge per unit time","Work per unit distance"],"correctIndex":0,"explanation":"Electric field strength E = F/Q for a small positive test charge."},
{"prompt":"The SI unit of magnetic flux is:","options":["Tesla","Weber","Henry","Farad"],"correctIndex":1,"explanation":"Magnetic flux is measured in webers (Wb)."},
{"prompt":"Electromagnetic induction occurs when:","options":["Magnetic flux linkage changes","A resistor is heated","A static charge is stored","A wire is insulated"],"correctIndex":0,"explanation":"A changing magnetic flux linkage induces an electromotive force."},
{"prompt":"A wave has frequency 50 Hz and wavelength 2 m. Its speed is:","options":["25 m/s","50 m/s","100 m/s","200 m/s"],"correctIndex":2,"explanation":"Wave speed v = f lambda = 50 x 2 = 100 m/s."},
{"prompt":"Which change increases the induced emf in a coil, all else equal?","options":["Reduce the rate of flux change","Increase the rate of flux change","Use no turns","Keep flux constant"],"correctIndex":1,"explanation":"Faraday''s law links induced emf to the rate of change of flux linkage."},
{"prompt":"In a series AC circuit, the current is:","options":["Different through each component","The same through each component","Always zero","Independent of frequency"],"correctIndex":1,"explanation":"The same current flows through all components in a series circuit."},
{"prompt":"Which type of wave requires a material medium?","options":["Radio wave","Light wave","Sound wave","X-ray"],"correctIndex":2,"explanation":"Sound is mechanical and needs a medium; electromagnetic waves can travel through a vacuum."},
{"prompt":"The direction of induced current opposes the change producing it. This is:","options":["Ohm''s law","Lenz''s law","Hooke''s law","Snell''s law"],"correctIndex":1,"explanation":"Lenz''s law gives the direction of induced current so its magnetic effect opposes the flux change."}
]')
) AS v(title,description,subject,grade,questions)
WHERE upper(s.code)='NYABURURU'
ON CONFLICT (school_id,title,grade) DO NOTHING;

INSERT INTO schema_migrations(version) VALUES ('011_teacher_reviewed_notes_and_grade11_12_practice') ON CONFLICT DO NOTHING;
