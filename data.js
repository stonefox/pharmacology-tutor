/* ============================================================================
 * The Pharmacopoeia — content data
 * ----------------------------------------------------------------------------
 * A proof-of-concept study deck for the CICM / ICU primary-style pharmacology
 * exam. Each "potion" (drug) carries the axes an ICU trainee is drilled on:
 * class, uses, key adverse effects, oral bioavailability, and volume of
 * distribution (Vd). Questions and flashcards are generated from, and cross-
 * checked against, these entries.
 *
 * Content is written for study and is AI-assisted, not peer-reviewed line by
 * line. Verify against a current formulary (eMIMS / Australian Injectable
 * Drugs Handbook / product information) before any clinical use.
 * ==========================================================================*/
window.PHARM_DATA = {
  version: "20261205",

  /* Houses = pharmacological families, given a fantasy flavour for the theme. */
  houses: [
    { id: "sedatives",  name: "The Dreaming Order",     sub: "Sedatives & induction agents", glyph: "🌙", hue: 265 },
    { id: "pressors",   name: "House of the Pulse",      sub: "Vasopressors & inotropes",     glyph: "🜂", hue: 8   },
    { id: "analgesia",  name: "The Silent Veil",         sub: "Opioids & analgesia",          glyph: "🕊", hue: 200 },
    { id: "nmb",        name: "The Stillward",           sub: "Neuromuscular blockers",       glyph: "⛓", hue: 150 },
    { id: "antimicro",  name: "The Warding Circle",      sub: "Antimicrobials",               glyph: "🛡", hue: 95  },
    { id: "cardiac",    name: "The Rhythm Keepers",      sub: "Antiarrhythmics & cardiac",    glyph: "⚡", hue: 45  }
  ],

  /* The Codex of potions. */
  drugs: [
    {
      id: "propofol", house: "sedatives", name: "Propofol", epithet: "The Milk of Dreams",
      cls: "Alkylphenol (GABA-A positive allosteric modulator)",
      uses: "Induction and maintenance of anaesthesia; sedation of the ventilated ICU patient; status epilepticus.",
      adverse: "Dose-dependent hypotension and myocardial depression, apnoea, pain on injection, and the rare but lethal propofol infusion syndrome (PRIS) with prolonged high-dose use.",
      bioavail: "Not given orally (extensive first-pass metabolism) — IV only.",
      vd: "Very large, ~4 L/kg — highly lipophilic, extensive tissue distribution.",
      pearl: "Rapid redistribution (not metabolism) ends a single bolus, giving its fast offset. Context-sensitive half-time still rises with prolonged infusion."
    },
    {
      id: "midazolam", house: "sedatives", name: "Midazolam", epithet: "The Fogbringer",
      cls: "Imidazobenzodiazepine (GABA-A positive allosteric modulator)",
      uses: "Procedural sedation, co-induction, ICU sedation, seizure termination, anxiolysis.",
      adverse: "Respiratory depression (synergistic with opioids), hypotension, tolerance and accumulation in renal failure via the active metabolite, and delirium.",
      bioavail: "Oral ~40% (high first-pass); near-complete after IM. Water-soluble at low pH, lipophilic at physiological pH.",
      vd: "~1.0–1.5 L/kg.",
      pearl: "The ring-opening at physiological pH is why it is water-soluble in the ampoule yet crosses the blood–brain barrier fast. Reversed by flumazenil."
    },
    {
      id: "ketamine", house: "sedatives", name: "Ketamine", epithet: "The Dissociator",
      cls: "Phencyclidine derivative; NMDA-receptor antagonist",
      uses: "Induction (esp. haemodynamically unstable/asthmatic), analgesia, procedural sedation, bronchospasm, chronic pain.",
      adverse: "Emergence phenomena/hallucinations, hypertension and tachycardia, hypersalivation, raised intraocular pressure, and direct myocardial depression if catecholamine-depleted.",
      bioavail: "Oral ~20% (large first-pass to norketamine); ~93% IM.",
      vd: "~3 L/kg.",
      pearl: "Indirect sympathomimetic — supports BP in most, but the unmasked direct myocardial depression can drop BP in the catecholamine-depleted shock patient."
    },
    {
      id: "dexmedetomidine", house: "sedatives", name: "Dexmedetomidine", epithet: "The Gentle Tether",
      cls: "Selective alpha-2 adrenoceptor agonist",
      uses: "ICU sedation (rousable, 'cooperative' sedation), adjunct analgesia, attenuation of emergence agitation.",
      adverse: "Bradycardia and hypotension (occasionally transient hypertension with loading), dry mouth; minimal respiratory depression.",
      bioavail: "IV infusion (no respiratory depression is its signature); high first-pass orally.",
      vd: "~1.3–2.5 L/kg.",
      pearl: "Its selling point is sedation without significant respiratory drive depression — patients stay rousable and keep breathing."
    },
    {
      id: "thiopentone", house: "sedatives", name: "Thiopentone", epithet: "The Yellow Draught",
      cls: "Thiobarbiturate (GABA-A agonist)",
      uses: "Rapid-sequence induction, status epilepticus, control of raised ICP (barbiturate coma).",
      adverse: "Myocardial depression and hypotension, apnoea, laryngospasm, tissue necrosis if extravasated, severe intra-arterial injury, and precipitation of porphyria.",
      bioavail: "IV only (alkaline solution, pH ~10.5).",
      vd: "~2.3 L/kg.",
      pearl: "Highly alkaline — never mix in the same line as acidic drugs (e.g. rocuronium, suxamethonium) or it precipitates."
    },

    {
      id: "noradrenaline", house: "pressors", name: "Noradrenaline", epithet: "The First Standard",
      cls: "Endogenous catecholamine; potent alpha-1 agonist with modest beta-1 activity",
      uses: "First-line vasopressor in septic and most vasodilatory shock; maintains perfusion pressure.",
      adverse: "Reflex bradycardia, peripheral and organ ischaemia, arrhythmia, severe tissue necrosis on extravasation, hyperglycaemia.",
      bioavail: "IV infusion only (destroyed by gut/first-pass MAO & COMT).",
      vd: "Small — confined largely to plasma/extracellular fluid; very short half-life (~2 min).",
      pearl: "Alpha-driven vasoconstriction with enough beta-1 to preserve cardiac output — the default first pressor in septic shock."
    },
    {
      id: "adrenaline", house: "pressors", name: "Adrenaline", epithet: "The Last Resort",
      cls: "Endogenous catecholamine; alpha-1, beta-1 and beta-2 agonist (dose-dependent)",
      uses: "Cardiac arrest, anaphylaxis, severe bronchospasm, refractory shock, low-cardiac-output states.",
      adverse: "Tachyarrhythmia, myocardial ischaemia, hyperglycaemia, lactic acidosis, hypokalaemia.",
      bioavail: "IV/IM/neb/IO — not oral.",
      vd: "Small, extracellular; half-life ~2 min.",
      pearl: "Beta-2 dominates at low dose (vasodilation, bronchodilation); alpha-1 vasoconstriction emerges as the dose climbs."
    },
    {
      id: "metaraminol", house: "pressors", name: "Metaraminol", epithet: "The Stopgap Ward",
      cls: "Predominantly direct alpha-1 agonist with some indirect noradrenaline-releasing action",
      uses: "Short-term treatment of hypotension (e.g. post-spinal, bridging while central access is secured).",
      adverse: "Reflex bradycardia, hypertension, reduced cardiac output, tachyphylaxis with repeated dosing.",
      bioavail: "IV/IM (not a resistant to MAO, longer acting than catecholamines).",
      vd: "Moderate.",
      pearl: "Peripherally-safe bridging pressor — longer-acting than noradrenaline and usable through a peripheral line."
    },
    {
      id: "dobutamine", house: "pressors", name: "Dobutamine", epithet: "The Forge Hammer",
      cls: "Synthetic catecholamine; predominant beta-1 agonist (racemic, some beta-2/alpha-1)",
      uses: "Inotropic support in cardiogenic shock and low-output states; stress echocardiography.",
      adverse: "Tachycardia and arrhythmia, hypotension (beta-2 vasodilation), increased myocardial oxygen demand, tolerance.",
      bioavail: "IV infusion only; half-life ~2 min.",
      vd: "Small.",
      pearl: "An inodilator — raises contractility and heart rate while beta-2 can drop SVR, so it may lower BP despite higher output."
    },
    {
      id: "vasopressin", house: "pressors", name: "Vasopressin", epithet: "The Deep Current",
      cls: "Endogenous peptide hormone; V1 (vascular) and V2 (renal) receptor agonist",
      uses: "Adjunct/catecholamine-sparing vasopressor in septic shock; diabetes insipidus; variceal bleeding.",
      adverse: "Splanchnic, digital and coronary ischaemia, hyponatraemia, reduced cardiac output at high dose.",
      bioavail: "IV infusion (peptide — destroyed orally).",
      vd: "Small (~0.1–0.2 L/kg), extracellular.",
      pearl: "Works through V1 receptors — a non-catecholamine pathway that keeps working when adrenoceptors are downregulated by acidosis."
    },

    {
      id: "fentanyl", house: "analgesia", name: "Fentanyl", epithet: "The Silent Arrow",
      cls: "Synthetic phenylpiperidine; potent mu-opioid receptor agonist",
      uses: "Intra-operative and ICU analgesia, blunting intubation response, procedural analgesia.",
      adverse: "Respiratory depression, bradycardia, chest-wall rigidity with rapid bolus, miosis, constipation, tolerance.",
      bioavail: "Oral poor (high first-pass); transmucosal ~50%, transdermal patch high. IV in ICU.",
      vd: "Large, ~4 L/kg — highly lipophilic.",
      pearl: "Highly lipophilic with rapid onset and short single-dose action via redistribution; accumulates and lengthens context-sensitive half-time on infusion."
    },
    {
      id: "morphine", house: "analgesia", name: "Morphine", epithet: "The Old Poppy",
      cls: "Natural phenanthrene opioid; mu-opioid receptor agonist",
      uses: "Acute and chronic pain, dyspnoea in palliation, acute pulmonary oedema.",
      adverse: "Respiratory depression, histamine release (hypotension, pruritus), nausea, constipation, and accumulation of the active renally-cleared metabolite M6G in renal failure.",
      bioavail: "Oral ~25–30% (significant first-pass).",
      vd: "~3–4 L/kg.",
      pearl: "Relatively hydrophilic (slower CNS entry than fentanyl); its active metabolite morphine-6-glucuronide accumulates and is dangerous in renal impairment."
    },
    {
      id: "remifentanil", house: "analgesia", name: "Remifentanil", epithet: "The Fading Blade",
      cls: "Ultra-short-acting phenylpiperidine; mu-opioid receptor agonist with an ester linkage",
      uses: "Infusion analgesia where rapid titratable offset is wanted; shared airway/neuro cases.",
      adverse: "Profound respiratory depression, bradycardia, hypotension, muscle rigidity, and rapid onset of hyperalgesia/pain once stopped.",
      bioavail: "IV infusion only.",
      vd: "Small, ~0.3–0.4 L/kg.",
      pearl: "Cleared by non-specific plasma/tissue esterases, so its context-sensitive half-time stays flat (~3–4 min) no matter how long you run it — organ-independent."
    },
    {
      id: "paracetamol", house: "analgesia", name: "Paracetamol", epithet: "The Quiet Mercy",
      cls: "Para-aminophenol; central COX inhibition (mechanism incompletely defined)",
      uses: "Multimodal baseline analgesia and antipyresis; opioid-sparing.",
      adverse: "Hepatotoxicity in overdose (NAPQI, depleted glutathione); transient hypotension with IV infusion; generally very well tolerated at therapeutic dose.",
      bioavail: "Oral ~65–90%.",
      vd: "~0.9 L/kg (roughly total body water).",
      pearl: "Toxicity is from the NAPQI metabolite once glutathione is exhausted — N-acetylcysteine replenishes glutathione and is the antidote."
    },

    {
      id: "suxamethonium", house: "nmb", name: "Suxamethonium", epithet: "The Snap Chain",
      cls: "Depolarising neuromuscular blocker (two linked acetylcholine molecules)",
      uses: "Rapid-sequence induction where the fastest intubating conditions are needed.",
      adverse: "Hyperkalaemia (dangerous in burns, denervation, prolonged immobility), malignant hyperthermia trigger, bradycardia, raised IOP/ICP, prolonged block in pseudocholinesterase deficiency, myalgia.",
      bioavail: "IV/IM — hydrolysed by plasma cholinesterase.",
      vd: "Small (~0.2 L/kg), extracellular (quaternary, ionised).",
      pearl: "Fastest onset and offset of the blockers; its quaternary ammonium charge keeps it out of cells, so Vd is small and action is brief via plasma cholinesterase."
    },
    {
      id: "rocuronium", house: "nmb", name: "Rocuronium", epithet: "The Binding Oath",
      cls: "Aminosteroid non-depolarising (competitive) neuromuscular blocker",
      uses: "Intubation (high-dose for RSI as a sux alternative) and intra-operative relaxation.",
      adverse: "Prolonged paralysis, anaphylaxis, and awareness if paralysis outlasts sedation; minimal cardiovascular effect at normal dose.",
      bioavail: "IV only; mainly biliary/hepatic elimination.",
      vd: "Small (~0.2–0.3 L/kg), extracellular.",
      pearl: "Rapidly and completely reversed by sugammadex, which encapsulates the molecule — the pairing that lets high-dose rocuronium substitute for suxamethonium in RSI."
    },
    {
      id: "vecuronium", house: "nmb", name: "Vecuronium", epithet: "The Steady Lock",
      cls: "Aminosteroid non-depolarising neuromuscular blocker",
      uses: "Intra-operative and ICU neuromuscular blockade.",
      adverse: "Prolonged block (active metabolite accumulates in renal/hepatic failure), critical-illness myopathy with prolonged ICU use, awareness risk.",
      bioavail: "IV only.",
      vd: "Small (~0.2 L/kg), extracellular.",
      pearl: "Cardiovascularly stable (no significant histamine or vagal effect), but its 3-desacetyl active metabolite prolongs block in organ failure."
    },

    {
      id: "vancomycin", house: "antimicro", name: "Vancomycin", epithet: "The Grey Ward",
      cls: "Glycopeptide antibiotic; inhibits cell-wall peptidoglycan synthesis",
      uses: "Serious Gram-positive infection including MRSA; oral for C. difficile colitis.",
      adverse: "Nephrotoxicity (esp. with other nephrotoxins), ototoxicity, and 'vancomycin infusion reaction' (flushing) with rapid infusion; needs therapeutic drug monitoring.",
      bioavail: "IV for systemic infection — oral is NOT absorbed (that is exactly why oral vancomycin treats gut C. difficile).",
      vd: "~0.4–1 L/kg.",
      pearl: "The oral/IV split is a classic exam hook: oral stays in the gut (good for C. diff), so systemic infection must be treated IV."
    },
    {
      id: "gentamicin", house: "antimicro", name: "Gentamicin", epithet: "The Keen Edge",
      cls: "Aminoglycoside antibiotic; irreversible 30S ribosomal binding (bactericidal)",
      uses: "Serious aerobic Gram-negative infection, often synergistic with a beta-lactam.",
      adverse: "Nephrotoxicity (usually reversible) and ototoxicity/vestibulotoxicity (often irreversible); neuromuscular blockade at high dose.",
      bioavail: "IV/IM — NOT absorbed orally (polar, highly charged).",
      vd: "Small (~0.25 L/kg) — distributes into extracellular fluid; dose by lean/adjusted body weight.",
      pearl: "Concentration-dependent killing with a post-antibiotic effect underpins once-daily dosing; its small ECF Vd means fluid shifts change levels markedly."
    },
    {
      id: "meropenem", house: "antimicro", name: "Meropenem", epithet: "The Broad Aegis",
      cls: "Carbapenem beta-lactam; inhibits penicillin-binding proteins (cell-wall synthesis)",
      uses: "Severe/broad-spectrum sepsis, including many ESBL-producing and resistant Gram-negatives.",
      adverse: "Seizures (lower risk than imipenem), rash, C. difficile, and selection of resistant organisms; cross-reactivity with penicillin allergy is low.",
      bioavail: "IV only; renally cleared (dose-adjust in renal failure).",
      vd: "Small (~0.25 L/kg), extracellular.",
      pearl: "Time-dependent killing — efficacy tracks time the free concentration stays above MIC, the rationale for extended/continuous infusions in ICU."
    },

    {
      id: "amiodarone", house: "cardiac", name: "Amiodarone", epithet: "The Iodine Crown",
      cls: "Vaughan-Williams class III antiarrhythmic (also I, II and IV properties)",
      uses: "Broad- and narrow-complex tachyarrhythmias, AF, shockable cardiac arrest (VF/pVT).",
      adverse: "Hypotension/bradycardia with IV loading, thyroid dysfunction (iodine-rich), pulmonary fibrosis, hepatotoxicity, corneal deposits, skin discolouration.",
      bioavail: "Oral ~35–65% (erratic); IV for acute use.",
      vd: "Enormous, ~60–70 L/kg — deposits in fat and tissue, giving a half-life of weeks.",
      pearl: "The massive Vd and tissue loading explain its weeks-long half-life and the need for a loading regimen."
    },
    {
      id: "adenosine", house: "cardiac", name: "Adenosine", epithet: "The Heartbeat Pause",
      cls: "Endogenous purine nucleoside; A1-receptor agonist slowing AV-node conduction",
      uses: "Diagnosis and termination of regular narrow-complex SVT (AV-nodal re-entry).",
      adverse: "Transient sinus arrest/chest tightness/flushing/dyspnoea/sense of doom; bronchospasm; may trigger AF briefly.",
      bioavail: "Rapid IV push only (half-life < 10 s — give fast and flush).",
      vd: "Small — taken up by red cells and endothelium almost immediately.",
      pearl: "Ultra-short half-life (seconds) means it must be given as a rapid central-ish bolus with an immediate saline flush; effects are brief by design."
    },
    {
      id: "digoxin", house: "cardiac", name: "Digoxin", epithet: "The Foxglove Oath",
      cls: "Cardiac glycoside; inhibits the Na+/K+-ATPase (positive inotrope, vagotonic)",
      uses: "Rate control in atrial fibrillation (esp. with heart failure), some heart-failure symptom control.",
      adverse: "Narrow therapeutic index — nausea, confusion, xanthopsia (yellow vision), and arrhythmia; toxicity worsened by hypokalaemia; renally cleared.",
      bioavail: "Oral ~60–80% (tablet).",
      vd: "Large, ~5–7 L/kg — extensive binding to skeletal/cardiac muscle (hence not dialysable).",
      pearl: "Hypokalaemia potentiates toxicity because K+ and digoxin compete at the Na+/K+-ATPase; the large tissue Vd means dialysis will not remove it."
    }
  ]
};
