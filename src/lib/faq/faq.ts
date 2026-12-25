/**
 * FAQ page content, condensed from the Academy articles. Each answer is plain text:
 * blank-line separated paragraphs, and lines starting with "- " render as a bullet list.
 * `slug` points at the Academy article the answer comes from.
 */
export interface FaqItem { q: string; a: string; slug?: string; /** English text of a translated item, so English terms still find it. */ english?: string }
export interface FaqCategory { id: string; title: string; items: FaqItem[] }

export const FAQ: FaqCategory[] = [
  {
    id: 'basics',
    title: 'Clear Aligner Basics',
    items: [
      { q: 'What are clear aligners?', slug: 'how-clear-aligners-work', a: `Clear aligners are custom-made, removable orthodontic appliances that gradually move teeth into their correct positions. They are made from medical-grade, BPA-free transparent plastic, so they are nearly invisible when worn.

Each aligner fits the teeth at one stage of treatment. Patients usually switch to a new set every one to two weeks, and a plan can range from a few sets for minor corrections to several dozen for complex cases.` },
      { q: 'How do clear aligners move teeth?', slug: 'how-clear-aligners-move-teeth', a: `The full correction is broken into staged micro-movements of roughly 0.25–0.33 mm per aligner. Each aligner applies a light, continuous force, and the alveolar bone remodels around the tooth:
- Compression side: osteoclasts resorb bone ahead of the moving root.
- Tension side: osteoblasts deposit new bone behind the root.

Because resorption and deposition keep pace with each small step, movement stays safe, predictable and stable.` },
      { q: 'Why are aligner movements kept so small at each step?', slug: 'how-clear-aligners-move-teeth', a: `Small, staged steps keep blood flow in the periodontal ligament steady and avoid complications such as hyalinization and periodontal trauma that heavy, sudden forces can cause. They also give the bone time to remodel before the next aligner.` },
      { q: 'What conditions can clear aligners treat?', slug: 'how-clear-aligners-work', a: `Clear aligners are most effective for mild to moderate orthodontic problems:
- Crowded or overlapping teeth
- Gapped or spaced teeth
- Mild overbites, underbites and crossbites
- General misalignment affecting appearance or bite function

Severely complex bite problems may still need fixed braces or a combined approach.` },
      { q: 'What is the difference between clear aligners and traditional braces?', slug: 'clear-aligners-vs-traditional-braces-which-is-more-effective', a: `Both move teeth with controlled forces over time. The differences are in daily life:
- Appearance: aligners are nearly invisible; braces have visible brackets and wires.
- Removability: aligners come out for eating and cleaning; braces stay fixed.
- Comfort: aligners have smooth edges; brackets and wires can irritate soft tissue.
- Hygiene: brushing and flossing are normal with aligners; braces need special tools.
- Diet: no food restrictions with aligners; hard and sticky foods must be avoided with braces.
- Visits: aligner check-ins are usually every 6–8 weeks; braces need regular wire adjustments.
- Suitability: aligners suit mild to moderate cases; braces can treat mild to complex cases, including severe bite problems.` },
      { q: 'What are the main advantages of clear aligners?', slug: 'how-clear-aligners-work', a: `- Aesthetic and discreet: nearly invisible during conversation, work and photos.
- Comfortable and safe: no brackets or wires, and light forces that lower the risk of root resorption and periodontal injury.
- Easy to clean: aligners come out for meals and brushing, which lowers the risk of caries and gingivitis.
- Fewer visits: patients change aligners at home on schedule.
- Digitally designed: every movement is planned in 3D before production.
- Predictable: the clinician sees the full sequence and final occlusion in advance.
- Better communication: the digital plan helps patients understand and accept treatment.` },
      { q: 'Why are clear aligners considered safer than heavy-force treatment?', slug: 'clear-aligner-advantages-comfortable-and-safe', a: `Aligners follow the light-force biomechanical principle: each aligner applies an evenly distributed, gentle force over a small movement. This lowers the risk of periodontal injury, root resorption, and bone dehiscence and fenestration. Without brackets or wires there is also nothing to cause mucosal irritation or ulcers.` },
      { q: 'How does digital treatment planning make results predictable?', slug: 'clear-aligner-advantages-digital-design-predictable-outcomes', a: `The model is built from a digital intraoral scan, and orthodontic biomechanics are used to calculate each tooth's center of resistance and movement path. Before treatment starts the clinician can see the full stage-by-stage sequence, each tooth's incremental displacement, root control and angulation, and the final occlusion. Movement parameters are preset to balance the moments on the teeth, which prevents uncontrolled movement and relapse.` },
      { q: 'How long does clear aligner treatment take?', slug: 'clear-aligner-before-and-after', a: `On average 12 to 18 months. Minor corrections can take as little as 3 to 6 months, and complex cases may take longer than 18 months. Many patients notice changes within the first 2 to 3 months.` },
      { q: 'Are clear aligners painful?', slug: 'how-clear-aligners-work', a: `Most patients feel mild pressure or tightness for the first 24–48 hours after switching to a new aligner. This is normal and shows the aligner is working. Starting a new aligner at bedtime and over-the-counter pain relief (as directed) can help.` },
      { q: 'Will clear aligners change how I speak?', slug: 'how-clear-aligners-work', a: `A slight lisp is common in the first few days. It usually resolves within a week as the tongue adapts. Reading aloud and practising conversation speeds this up.` },
      { q: 'Is there an age limit for clear aligners?', slug: 'how-clear-aligners-work', a: `There is no upper age limit, as long as the teeth and supporting bone are healthy. Teen aligner systems are also available once the adult teeth have fully erupted, some with compliance indicators that fade with wear.` },
      { q: 'Can clear aligners fix an overbite or underbite?', slug: 'how-clear-aligners-work', a: `Often, yes. Mild to moderate overbites and underbites can be treated with aligners, sometimes with elastics. Severe bite discrepancies may need traditional orthodontics or surgical input.` },
      { q: 'What can clear aligners not do?', slug: 'clear-aligner-before-and-after', a: `Orthodontic treatment changes tooth position, not cosmetics. Aligners will not change the natural size, shape or shade of the teeth. A straighter smile is easier to clean, though, which often looks brighter over time.` },
      { q: 'How much do clear aligners cost?', slug: 'how-clear-aligners-work', a: `Cost depends on case complexity, location and whether refinements are included. Indicative ranges in Singapore:
- Minor corrections: SGD 2,500 – 4,500
- Moderate treatment: SGD 4,500 – 7,000
- Complex treatment: SGD 7,000 – 9,500+

An accurate quote needs an in-person assessment. Insurance, instalment plans and comparing quotes can make treatment more affordable.` },
      { q: 'How do I choose the right clear aligner treatment?', slug: 'how-clear-aligners-work', a: `- Follow your dentist's clinical recommendation.
- Ask whether refinements, retainers and follow-ups are included in the price.
- Be realistic about compliance: a shorter, simpler plan may suit you better.
- Look at real before-and-after cases similar to yours.
- Ask for a 3D digital preview of the predicted result.` },
    ],
  },
  {
    id: 'wear-care',
    title: 'Wear, Care and Daily Life',
    items: [
      { q: 'How many hours a day should aligners be worn?', slug: 'clear-aligner-before-and-after', a: `20 to 22 hours a day. Remove them only to eat, to drink anything other than water, and for oral hygiene. Wearing them less slows treatment, and teeth can shift back so the next aligner no longer fits.` },
      { q: 'How do I clean my clear aligners?', slug: 'the-essential-guide-to-clear-aligner-maintenance', a: `- Rinse them under lukewarm or cool water every time you take them out.
- Brush gently with a soft toothbrush and clear, unscented soap or an aligner cleaner.
- Do not use toothpaste: its abrasives scratch the plastic and make it cloudy.
- Soak them once a day in an orthodontic cleaning solution for 15–20 minutes.` },
      { q: 'Why should I not use hot water on my aligners?', slug: 'the-essential-guide-to-clear-aligner-maintenance', a: `Heat warps the plastic, which ruins the fit and means a replacement. Never wash aligners in hot or boiling water, and take them out before hot drinks.` },
      { q: 'What can I drink while wearing aligners?', slug: 'the-essential-guide-to-clear-aligner-maintenance', a: `Only plain water. Coffee, tea, red wine and coloured drinks stain the aligners, hot drinks warp them, and sugary or acidic drinks sit against the enamel under the tray and raise the risk of cavities.` },
      { q: 'Can I eat with my aligners in?', slug: 'how-clear-aligners-work', a: `No. Always take them out before meals or snacks, even soft food can damage them. There are no forbidden foods because the aligners are out while you eat. Brush and floss before putting them back in.` },
      { q: 'How should I take aligners out and store them?', slug: 'the-essential-guide-to-clear-aligner-maintenance', a: `Remove them starting from the back molars and work forwards, which avoids snapping or distorting the plastic. When they are not in your mouth, keep them in the protective case. Never wrap them in a napkin, which is the most common way they end up in the bin.` },
      { q: 'What should I do if I lose or break an aligner?', slug: 'the-essential-guide-to-clear-aligner-maintenance', a: `Contact your dentist straight away. Depending on where you are in the series, they may ask you to wear the previous aligner, move to the next one, or arrange a replacement. Do not skip ahead without professional advice.` },
      { q: 'What should I do if an aligner edge rubs my cheek or gum?', slug: 'how-clear-aligners-work', a: `Use dental wax for temporary relief and contact the clinic. The dentist can smooth the edge at your next appointment, or sooner if the tray does not seat.` },
      { q: 'How can I remember to wear my aligners enough?', slug: 'how-clear-aligners-work', a: `Build a routine: take aligners out only to eat and clean. Phone reminders and keeping the case visible help. Carry a travel kit with a toothbrush and floss so you can put them back in after eating out.` },
      { q: 'Why do I need a retainer after treatment?', slug: 'clear-aligner-before-and-after', a: `Bone and gum tissue need time to stabilise around the new tooth positions. A retainer, usually worn at night, holds the teeth in place and prevents relapse. Retainer wear is an ongoing commitment after any orthodontic treatment.` },
      { q: 'How often will I need to visit the clinic during aligner treatment?', slug: 'clear-aligner-advantages-convenient-fewer-visits', a: `Usually every 6–8 weeks. Visits are still needed for:
- Records and scanning at the start
- Attachment placement and the first aligner fit
- Check-ups to confirm tracking and hand over the next batches
- Refinement scans if teeth are not tracking as planned

The iTracker monitoring report can reduce visits further.` },
      { q: 'What are the steps of clear aligner treatment?', slug: 'how-clear-aligners-work', a: `- Consultation and assessment
- Digital scanning and 3D treatment planning
- Aligner fabrication after the plan is approved
- Fitting the first aligners and placing attachments
- Wearing aligners 20–22 hours a day
- Changing to a new set every one to two weeks
- Progress check-ups every 6–8 weeks
- Final scans and retainer fitting` },
    ],
  },
  {
    id: 'case-selection',
    title: 'Case Selection and Submission',
    items: [
      { q: 'Which malocclusions are suitable for clear aligners?', slug: 'which-patients-suit-clear-aligners', a: `Using Angle's classification:
- Class I: all mild and moderate dental and skeletal alignment problems. This is the most suitable indication.
- Class II: mild-to-moderate dental protrusion and mild skeletal Class II, suitable for compensatory correction.
- Class III: only mild dental crossbite and slight skeletal asymmetry. Severe skeletal Class III is contraindicated.` },
      { q: 'What is the core principle for selecting clear aligner cases?', slug: 'which-patients-suit-clear-aligners', a: `The ideal case has a dominant dental deformity with minimal skeletal discrepancy. Severe skeletal deformity exceeds what aligners can compensate mechanically and should be managed with other approaches, such as orthognathic or combined treatment.` },
      { q: 'What records are mandatory when submitting a case?', slug: 'submission-requirements', a: `Cases will not be processed without:
- Patient profile: name, age, gender and chief complaint.
- Intraoral scan: high-quality STL files of both arches with proper bite registration.
- Facial photos: frontal view, frontal smile and profile view.
- Prescription: clear treatment goals (midline, crowding, spacing) and IPR or attachment preferences.

Intraoral photos and radiographs (lateral cephalogram and OPG/panoramic X-ray) are recommended but optional for clear aligner cases. Radiographs are required for Occlusal Positioner cases.` },
      { q: 'When is a CBCT needed?', slug: 'submission-requirements', a: `CBCT is mandatory only for impacted teeth or complex skeletal cases. Upload it in DICOM (.dcm) format only. An IOPA is needed only if there is a specific localized indication.` },
      { q: 'What should the prescription form include?', slug: 'submission-requirements', a: `- Clear treatment goals, such as overjet and overbite goals, midline correction, crowding relief or space closure
- Missing teeth and implants
- Extraction plan, if any
- IPR plan and attachment preferences, if any
- Previous dental history: prior orthodontics, extractions, IPR, bridges, root canals, restorations, implants, veneers and any TMJ/TMD issues` },
      { q: 'How do I make sure an intraoral scan is good enough?', slug: 'submission-requirements', a: `- Capture the complete anatomy with no voids or distortion, including the retromolar pad and palatal vault.
- Make sure the upper and lower arches are in correct occlusion.
- Export as multi-file STL rather than a single merged mesh, so the software can adjust the bite.
- Take photos with retractors and mirrors to match the example standards.` },
      { q: 'What should I check before submitting a case?', slug: 'which-patients-suit-clear-aligners', a: `- Is the problem mainly dental rather than skeletal?
- For Class II, is the protrusion mild to moderate and suitable for camouflage?
- For Class III, is it limited to a mild dental crossbite or slight asymmetry?
- Do you have complete records (scan, photos, radiographs) to confirm the diagnosis?

If you are unsure, submit the case with clinical notes and the BrightArk clinical team will review it with you.` },
    ],
  },
  {
    id: 'portal',
    title: 'Order Portal and iDesign',
    items: [
      { q: 'What is the BrightArk Order Portal?', slug: 'getting-started-with-the-brightark-order-portal', a: `The Order Portal at order.thebrightark.com is where doctors and clinic staff submit clear aligner and dental lab orders, review treatment plans and keep clinic details up to date. It also includes the 3D Dental Anatomy viewer, the Academy and this FAQ.` },
      { q: 'How do I sign up and set up my profile?', slug: 'getting-started-with-the-brightark-order-portal', a: `Doctors sign up online and verify their account by email. Keep your clinic and delivery addresses in My Profile so they are ready for every order. Clinic staff can register and link to a doctor to manage that doctor's orders.` },
      { q: 'How do I install the Order Portal as an app?', slug: 'getting-started-with-the-brightark-order-portal', a: `On a laptop: open order.thebrightark.com in Chrome or Edge, click the Install button at the top right of the browser, and confirm. The portal then opens in its own window with a desktop shortcut.

On a phone: open the site in your browser, open the menu, tap Share, then Add to Home Screen.` },
      { q: 'How do I submit a case in iDesign?', slug: 'idesign-case-submission-approval', a: `Upload the STL files (mandatory) together with intraoral and front face photos. Photos taken with a smartphone are fine. Upload them at the same time as the other records, because designers rely on them. See the submission requirements for the full list.` },
      { q: 'How do I approve a treatment plan?', slug: 'idesign-case-submission-approval', a: `Open the plan in the iDesign portal. If you are happy with it, click the Approve button.` },
      { q: 'How do I give feedback on a plan?', slug: 'idesign-case-submission-approval', a: `Click the Message button and write to the designer. Designers reply the same day if the message arrives before 9 p.m., or the next morning if it arrives later.` },
      { q: 'How do I request a modification and edit a plan myself?', slug: 'idesign-case-submission-approval', a: `- Click Message and send "Provide editable link".
- The designer sends an editable link to a new plan.
- Open the link, make your edits, then send "Edit completed" in Message.
- The designer runs a Comprehensive Review of the new plan.
- Click Approve on the new plan.` },
      { q: 'What are the main steps in the iDesign plan editor?', slug: 'how-to-edit-a-treatment-plan', a: `The editor is organised as nodes:
- Model Preprocessing: remove attachments, repair and calibrate the model.
- Segmentation: segment teeth and adjust tooth numbers.
- Initial Position: adjust tooth axes and landmarks, analyse Bolton, crowding, symmetry and overjet/overbite.
- Treatment Plan: extractions, locked teeth, reserved space, IPR and target positions.
- Final Position: view, analyse and adjust the AI tooth arrangement and arch curve.
- Staging: view and edit the automatic staging.
- Attachments: check attachments and add pontics and domes.
- Export: download files, reports and videos, or share the plan.` },
      { q: 'How do I limit how far teeth move at each stage?', slug: 'how-to-edit-a-treatment-plan', a: `In the Staging node, use AI Preferences and set the Maximum Correction per Step. The regenerated staging will not exceed that limit. To make it the default for new cases, set the per-step maximum under Profile → Account Settings → Preferences. Technicians can also drag keyframes in Manual Staging Adjustments.` },
      { q: 'What does a red attachment mean in iDesign?', slug: 'how-to-edit-a-treatment-plan', a: `A red attachment flags a problem, such as the base detaching from the tooth surface or sitting too close to the gingival margin. Move it until the red highlight disappears.` },
      { q: 'What attachment types are available in iDesign?', slug: 'how-to-edit-a-treatment-plan', a: `- Solid attachments: vertical and horizontal rectangular, mesial and distal translation, stabilization, anterior root control, rotation and extrusion.
- Traction attachments: mesial and distal hooks, traction hook cut-outs and elastic buttons.
- Mandibular reinforcement: MA attachments, occlusal pads and guide plates.
- Negative attachments: power ridges and pressure points.` },
      { q: 'How do I share a treatment plan or export files?', slug: 'how-to-edit-a-treatment-plan', a: `From Export you can download 3D printing files, an operation report and a staging video for patients. You can also create a read-only link to present the plan, or an editable link so a doctor can make adjustments.` },
      { q: 'Why does the crown-root view not update after I change the model?', slug: 'how-to-edit-a-treatment-plan', a: `If you change the model in Model Preprocessing, Segmentation or Initial Position, click Reanalyze at the bottom of the Final Position page. The crown-root view does not update automatically.` },
      { q: 'What does the BrightArk clinical team optimize in each plan?', slug: 'clinical-optimization-in-brightark-treatment-plans', a: `- Anchorage preparation before major movements
- Symmetry of the final arch form, midline and left–right relationships
- 2-step anterior retraction to keep forces light and anchorage controlled
- Attachments and other features shaped to deliver the planned movements

If a plan does not match your goals, request a modification in the portal.` },
      { q: 'How can I use the digital plan to explain treatment to a patient?', slug: 'clear-aligner-advantages-doctor-patient-communication', a: `- Show the start and end positions side by side first.
- Play the staging animation so the patient sees how gradual the movement is.
- Point out attachments and explain why they are needed.
- Explain how wear time affects whether the result matches the plan.` },
    ],
  },
  {
    id: 'plan-review',
    title: 'Treatment Plan Review',
    items: [
      { q: 'How to review a clear aligner treatment plan before approval?', slug: 'plan-review-tooth-morphology', a: `Review it in a fixed order:
- Tooth morphology
- Initial relationship
- Final positions and occlusion
- Midline, cant and safe movement limits
- Staging
- Attachments
- Elastics
- Gingiva and periodontium` },
      { q: 'What should I check in tooth morphology?', slug: 'plan-review-tooth-morphology', a: `- Crown morphology and undercut fill: the digital crowns should match the scan and photos.
- Morphological variations, such as a central cusp or fused teeth.
- Previous attachments: were they captured in the scan, and will they be removed or reused?` },
      { q: 'How do I check the initial relationship?', slug: 'plan-review-initial-relationship', a: `Confirm that the sagittal, vertical and transverse relationships and the midline on the model match the clinical records. Occlusal contacts should be even, symmetrical and match your intraoral findings. Articulating paper marks recorded in intraoral photos make the comparison easy.` },
      { q: 'What should the final position achieve?', slug: 'plan-review-final-positions-occlusion', a: `- The prescribed AP relationship, vertical correction and transverse compatibility
- Good alignment, with the right and uniform overjet and overbite
- Leveled transverse curve and curve of Spee
- Suitable arch width and form
- Stable occlusal contacts and good cusp–fossa relationships of canines, premolars and molars` },
      { q: 'How do I check that tooth movements are within safe limits?', slug: 'plan-review-final-positions-safe-limits', a: `Open the tooth movement table and check each tooth for distalization/mesialization, expansion/proclination, IPR, extrusion and intrusion. Also check that the occlusal plane cant and final midline are right, that incisor proclination or retraction suits the facial profile, and that anterior extrusion or intrusion suits the smile line.` },
      { q: 'What should I look for when reviewing staging?', slug: 'plan-review-staging', a: `- A sensible anterior and posterior sequence
- No round tripping
- Anchorage control during en masse movement
- Space created for derotation
- No collisions or premature contacts at any stage
- IPR scheduled at an accessible stage, with the space used
- No significant worsening of the occlusion during treatment` },
      { q: 'What is round tripping?', slug: 'plan-review-staging', a: `Round tripping is when a tooth moves one way and then back again during staging. It adds stages and stress on the root without benefit, so it should be removed from the plan.` },
      { q: 'How do I review attachments on a plan?', slug: 'plan-review-attachments', a: `- The design suits the movement (extrusion, rotation, root control).
- Placement on the crown delivers force in the right direction.
- There are not so many that seating becomes difficult.
- Short or conical teeth and restorations can actually be bonded.
- No occlusal interference or premature contact.
- No missing or unindicated attachments.` },
      { q: 'How do I review elastics on a plan?', slug: 'plan-review-elastics', a: `Check the location, orientation and size of precision cuts or buttons, that cutouts do not irritate labial, buccal or lingual tissue, that the configuration, direction, force and stages match the objective, and that the patient can place the elastic without it interfering with the occlusion.` },
      { q: 'How do I protect the gingiva when reviewing a plan?', slug: 'plan-review-gingiva-periodontium', a: `Make sure attachments, cutout margins and aligner margins do not compress the gingiva, especially cutouts on the terminal teeth. For patients with periodontitis, reduce the aligner coverage.` },
    ],
  },
  {
    id: 'attachments',
    title: 'Attachment Bonding',
    items: [
      { q: 'What are attachments and why are they needed?', slug: 'plan-review-attachments', a: `Attachments are small tooth-coloured composite shapes bonded to specific teeth. They give the aligner something to push against, which makes movements such as extrusion, rotation and root control more predictable.` },
      { q: 'What do I need to bond attachments?', slug: 'attachment-bonding-kit-and-preparation', a: `The attachment template supplied with the case, polishing brush and paste, alcohol cotton balls, etchant, bonding agent, composite resin, a composite plugger, a spatula or explorer, a curing light and a fine finishing bur.` },
      { q: 'How to bond attachments step by step?', slug: 'attachment-bonding-kit-and-preparation', a: `- Polish, wipe with an alcohol cotton ball and dry.
- Etch for 20–30 s, wipe, and rinse with the 3-in-1 syringe for 20 s.
- Dry until the etched area is chalky white, then apply bonding agent evenly.
- Air-thin to a thin layer and light-cure for 10 s.
- Fill the template wells with composite resin.
- Seat the template, press the occlusal surface, and press the attachment margins with a plugger.
- Light-cure each attachment for 30–40 s.
- Pry the template off, remove flash, refine margins and polish.` },
      { q: 'Which etchant and adhesive should I use for attachments?', slug: 'attachment-bonding-tips-etching-and-adhesive', a: `Use a thick, low-flow etchant, a runny one spreads to adjacent teeth or gingiva after about 30 s. Use a fifth-generation etch-required adhesive such as Single Bond, not a self-etch adhesive.` },
      { q: 'Why is the attachment template hard to remove?', slug: 'attachment-bonding-tips-etching-and-adhesive', a: `Usually because the adhesive layer was too thick or not fully cured. Air-thin the adhesive to a thin layer and light-cure it for 5–10 s before loading the template. To remove the template, lift its gingival edge with an explorer or curette.` },
      { q: 'What composite resin should I use for attachments?', slug: 'attachment-bonding-tips-resin-and-template', a: `A moderate-viscosity resin, not a flowable one. Fill each well with an appropriate amount and compress it before seating. Light-cure from the incisal or proximal surface, because composite shrinks towards the light.` },
      { q: 'How do I prevent saliva contamination when bonding?', slug: 'attachment-bonding-tips-etching-and-adhesive', a: `Isolate with cotton rolls straight after rinsing. After applying the adhesive, do not over-dry; leave it about 15 s to penetrate the enamel rods. If the etched area is not chalky white after drying, re-etch.` },
      { q: 'What should I do if an attachment falls off?', slug: 'attachment-bonding-tips-resin-and-template', a: `Re-bond it using the previous or current aligner as the template. Attachments must fit the aligner closely at every stage.` },
      { q: 'Can I bond attachments one section at a time?', slug: 'attachment-bonding-tips-resin-and-template', a: `Yes. The template can be cut so you bond one segment at a time, which helps when isolation is difficult.` },
    ],
  },
  {
    id: 'ipr',
    title: 'Interproximal Reduction (IPR)',
    items: [
      { q: 'What is interproximal reduction (IPR)?', slug: 'ipr-indications-and-contraindications', a: `IPR removes a small amount of enamel between teeth to create space. Used well, it resolves mild crowding without extraction or excessive expansion. It is irreversible, so patient selection comes first.` },
      { q: 'When is IPR indicated?', slug: 'ipr-indications-and-contraindications', a: `- Low caries susceptibility
- Sufficient enamel width at the contact
- Suitable tooth morphology` },
      { q: 'When should IPR not be performed?', slug: 'ipr-indications-and-contraindications', a: `- Crowding over 8 mm
- Poor oral hygiene or a compromised periodontium
- Microdontia or thermal sensitivity (use caution)
- High caries susceptibility or extensive restorations
- Square teeth with flat, broad proximal surfaces, which can lead to food impaction and alveolar crest resorption` },
      { q: 'What are the principles of safe IPR?', slug: 'ipr-principles', a: `- Select patients carefully.
- Keep the amount removed within safe limits.
- Follow a standardized procedure.
- Expect that additional IPR may be needed, and control its timing and amount based on progress.` },
      { q: 'How to perform IPR with high-speed burs?', slug: 'ipr-high-speed-burs', a: `Burs are generally used for reductions over 0.4 mm.
- Hold the enamel reduction bur perpendicular to the long axis and pull gently from gingival to occlusal into the contact.
- Work the labial (buccal) and lingual (palatal) sides separately to avoid subgingival ledges.
- Use light strokes.
- Reshape axial angles and embrasures with an axial angle finishing bur.
- Finish with polishing burs or abrasive strips.` },
      { q: 'How to perform IPR with abrasive strips?', slug: 'ipr-diamond-strips-and-discs', a: `Strips suit reductions under 0.2 mm, especially on anterior teeth and late adjustments, and for refining contours after a bur.
- Start with the thinnest strip, wrap it around the contact and pull gently, then move to thicker strips.
- To reduce both surfaces, loosen the contact with a single-sided strip first, then fold the strip abrasive side out.` },
      { q: 'What are handpiece IPR discs used for?', slug: 'ipr-diamond-strips-and-discs', a: `Full steel discs on a dedicated slow-speed handpiece. A rapid, small labial–lingual movement cuts efficiently with accurate reduction and good contour.` },
      { q: 'Should IPR be done before rotations are corrected?', slug: 'ipr-precautions', a: `No. On a rotated tooth the contact you can reach is not the contact that will exist after alignment. Do IPR only at the correct contact position after alignment. If IPR on rotated teeth is unavoidable, separate the teeth first.` },
      { q: 'What precautions should I take with IPR?', slug: 'ipr-precautions', a: `- Use proper IPR instruments; kits are available from your BrightArk representative.
- Protect the soft tissues throughout.
- Do not do IPR before rotations are corrected.
- Tell patients that anterior IPR can change tooth contour and appearance.` },
      { q: 'How do I measure the amount of IPR?', slug: 'ipr-clinical-tips-measuring-and-recording', a: `Check the contact with floss first. If there is no contact, measure the existing space with a feeler gauge; the space gained is the post-IPR space minus the pre-existing space. Measure with dedicated IPR gauges using light tactile pressure, never force them.` },
      { q: 'How should IPR be recorded and followed up?', slug: 'ipr-clinical-tips-measuring-and-recording', a: `Record the amount and timing at each contact on the IPR documentation form. At every follow-up, check contacts with floss to confirm the teeth are moving as planned.` },
    ],
  },
  {
    id: 'occlusal-positioner',
    title: 'Occlusal Positioner',
    items: [
      { q: 'What is the BrightArk Occlusal Positioner?', slug: 'brightark-occlusal-positioner', a: `It is a customized orthodontic appliance that uses the growth force of the teeth during the mixed dentition stage to guide emerging permanent teeth into the correct position. It also corrects permanent teeth that have already erupted crooked.` },
      { q: 'What does the Occlusal Positioner do?', slug: 'brightark-occlusal-positioner', a: `- Controls vertical jaw height
- Adjusts arch width and length
- Aligns the dental arch
- Reconstructs the jaw position
- Improves the facial profile` },
      { q: 'What age is the Occlusal Positioner suitable for?', slug: 'brightark-occlusal-positioner', a: `From age 4: children (4–12), adolescents (12–18) and adults (18 and over). Each appliance is custom-made for the patient.` },
      { q: 'What problems can the Occlusal Positioner help correct?', slug: 'brightark-occlusal-positioner', a: `It is designed around the common signs of malocclusion: deep overbite, crowded teeth, crossbite, deep overjet, spaced teeth and open bite. Correction goals cover three areas:
- Teeth: alignment and a normal bite relationship.
- Jaw: lower jaw development, better upper–lower occlusion and coordinated growth.
- Habits: nasal breathing, natural lip closure, tongue posture and swallowing pattern.` },
      { q: 'What are the design features of the Occlusal Positioner?', slug: 'brightark-occlusal-positioner', a: `- Tongue position
- Frenum relief
- Custom tooth positioning
- Specially designed bite pad
- Lip bumper and cheek shield
- Air vent` },
      { q: 'What are the advantages of the Occlusal Positioner?', slug: 'brightark-occlusal-positioner', a: `- Tailor-made to each patient's teeth from imported medical-grade materials.
- Soft, comfortable and easy to put on and take off, which helps compliance.
- Digitally planned, with a simulated 3D animation of the correction.
- Designed for better efficiency, a shorter treatment time and predictable results.` },
      { q: 'How does Occlusal Positioner treatment work?', slug: 'brightark-occlusal-positioner', a: `- Intraoral scan: capture intraoral and facial data and take digital impressions.
- Design: create the plan, review the animated demo and select the final plan.
- Fabrication: 3D-print the models, thermoform the appliance, trim and polish.
- Wear: the patient wears the appliance and attends regular follow-up visits.` },
      { q: 'What records do I need to submit an Occlusal Positioner case?', slug: 'occlusal-positioner-submission-requirements', a: `- Extraoral photos: frontal with lips relaxed, frontal smiling, 45° oblique and 90° profile.
- Intraoral photos: frontal in occlusion, upper and lower occlusal, right and left 45° oblique, right and left 90° lateral incisor.
- Radiographs: panoramic radiograph (OPG) and lateral cephalogram, both required.
- Digital scans: upper and lower arch STL files with right and left buccal bite registration.

Upload everything with the case through the Order Portal.` },
      { q: 'Can I send physical casts or impressions for an Occlusal Positioner case?', slug: 'occlusal-positioner-submission-requirements', a: `No. BrightArk accepts intraoral scan data (STL files) only. Physical dental casts and conventional impressions are not accepted.` },
      { q: 'How should I take extraoral photos for an Occlusal Positioner case?', slug: 'occlusal-positioner-submission-requirements', a: `- Use a bright, plain background: white, neutral gray or pale blue. Avoid warm or dark colors.
- Keep the patient away from the background to reduce shadows.
- Keep the teeth in maximum intercuspation and the Frankfort horizontal plane parallel to the floor.
- Keep the lips relaxed, except in the frontal smiling view, which needs a full, natural smile.` },
      { q: 'How should I take intraoral photos for an Occlusal Positioner case?', slug: 'occlusal-positioner-submission-requirements', a: `- Remove lipstick and clear food debris, saliva and blood.
- Frame the dentition closely, with little facial tissue or retractor showing.
- Keep maximum intercuspation for the frontal, oblique and lateral views.
- Center oblique views on the canines and lateral views on the maxillary central incisors.
- For occlusal views, capture each full arch symmetrically with the mouth open wide.` },
      { q: 'What are the scan requirements for an Occlusal Positioner?', slug: 'occlusal-positioner-submission-requirements', a: `- Upper and lower STL files that keep their registered bite, plus right and left buccal bite registration.
- A bite that matches maximum intercuspation and the intraoral photos, with no teeth passing through each other.
- The complete dentition with clear gingival margins and no holes or defects.
- More than 5 mm of soft tissue beyond the gingival margin.` },
      { q: 'What are the X-ray requirements for an Occlusal Positioner?', slug: 'occlusal-positioner-submission-requirements', a: `Both a panoramic radiograph (OPG) and a lateral cephalogram are required, in diagnostic quality. Existing images are fine if they are adequate.
- Panoramic (OPG): include both condyles and the complete upper and lower jaws, with L/R markers.
- Lateral cephalogram: natural head position in maximum intercuspation, from forehead to neck and nasal tip to occiput, with hard and soft tissue both clear.` },
      { q: 'What extra records are needed for Occlusal Positioner retreatment cases?', slug: 'occlusal-positioner-submission-requirements', a: `Provide the original pretreatment extraoral and intraoral photos, radiographs and dental records. Add previous treatment plans, reports and supporting documents whenever available.` },
    ],
  },
]

const STOPWORDS = new Set(['a', 'an', 'the', 'is', 'are', 'to', 'do', 'does', 'i', 'my', 'of', 'for', 'in', 'on', 'and', 'or', 'can', 'what', 'how', 'when', 'why', 'which', 'should', 'with', 'it',
  // Indonesian
  'apa', 'apakah', 'itu', 'saja', 'bagaimana', 'cara', 'berapa', 'kapan', 'mengapa', 'saya', 'untuk', 'dan', 'atau', 'di', 'yang', 'dengan', 'pada', 'saat', 'dari', 'ke',
  // Vietnamese, without tone marks
  'la', 'gi', 'lam', 'nao', 'sao', 'vi', 'tai', 'co', 'khong', 'cho', 'va', 'cua', 'toi', 'khi', 'bao', 'nhieu', 'nhung', 'cac', 'nhu', 'duoc', 'de', 'voi', 'trong', 'mot', 'nen',
  // Spanish
  'el', 'los', 'las', 'un', 'una', 'del', 'al', 'que', 'como', 'cual', 'cuales', 'cuanto', 'cuando', 'por', 'para', 'se', 'es', 'son', 'en', 'y', 'o', 'con', 'mi', 'mis', 'debo', 'puedo'])

/** Lower-cased text without accents or tone marks: "Răng" becomes "rang". */
export function foldText(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')
}

export function normalizeFaqText(text: string): string {
  return foldText(text).replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
}

/** Edit distance, capped: returns max + 1 as soon as the distance must exceed max. */
function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      best = Math.min(best, row[j])
    }
    if (best > max) return max + 1
    prev = row
  }
  return prev[b.length]
}

/** Query words worth matching; falls back to every word when the query is only stopwords. */
export function faqQueryTerms(query: string): string[] {
  const words = normalizeFaqText(query).split(' ').filter(Boolean)
  const meaningful = words.filter((word) => !STOPWORDS.has(word))
  return meaningful.length ? meaningful : words
}

function termScore(term: string, text: string, words: string[]): number {
  if (text.includes(term)) return 1
  if (term.length < 4) return 0
  const max = term.length >= 7 ? 2 : 1
  return words.some((word) => editDistance(term, word.slice(0, term.length + max), max) <= max) ? 0.6 : 0
}

export interface FaqResult extends FaqItem { categoryId: string; categoryTitle: string; score: number }

/**
 * Fuzzy search: every query term must appear (or nearly appear, allowing typos) in the
 * question, answer or category. Question hits rank above answer-only hits.
 */
export function searchFaq(query: string, categories: FaqCategory[] = FAQ): FaqResult[] {
  const terms = faqQueryTerms(query)
  if (!terms.length) return []
  const results: FaqResult[] = []
  for (const category of categories) {
    for (const item of category.items) {
      const question = normalizeFaqText(item.q)
      const rest = normalizeFaqText(`${category.title} ${item.a} ${item.english ?? ''}`)
      const questionWords = question.split(' ')
      const restWords = rest.split(' ')
      let score = 0
      let matchedAll = true
      for (const term of terms) {
        const inQuestion = termScore(term, question, questionWords)
        const inRest = inQuestion ? 0 : termScore(term, rest, restWords)
        if (!inQuestion && !inRest) { matchedAll = false; break }
        score += inQuestion * 3 + inRest
      }
      if (matchedAll) results.push({ ...item, categoryId: category.id, categoryTitle: category.title, score })
    }
  }
  return results.sort((a, b) => b.score - a.score)
}
