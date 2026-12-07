-- Clear Aligners 101 articles written from BrightArk Training Part 2 - Hands on (pages 7–34). Images are in public/academy/training2.
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-tooth-morphology', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 1: Tooth Morphology', 'Plan Review: Tooth Morphology', '/academy/training2/h07-morphology.webp', '3D model of upper and lower arches in the treatment planning software', 'Bright Ark', '2026-12-07', '<p>Before you approve a clear aligner treatment plan, review it in a fixed order. This series walks through the checklist used in BrightArk hands-on training: tooth morphology, initial relationship, final positions, staging, attachments, elastics, and gingiva and periodontium. The first step is the simplest and the easiest to skip: make sure the digital teeth match the patient''s real teeth.</p>
<p><img src="/academy/training2/h07-morphology.webp" alt="Digital model of both arches shown in the planning software" /></p>
<h2>What to check</h2>
<ol>
<li><strong>Crown morphology and undercut fill.</strong> Compare each digital crown with the scan and intraoral photos. Undercuts should be filled so the aligner can seat and be removed without locking on the teeth, but the fill must not distort the crown shape that the aligner relies on to grip.</li>
<li><strong>Morphological variations.</strong> Look for features that change how a tooth should be segmented or moved, such as a central cusp on a premolar or fused teeth. These need to be modeled correctly, or the planned movement and the aligner fit will be wrong.</li>
<li><strong>Previous attachments.</strong> If the patient has attachments from earlier treatment, confirm whether they were captured in the scan and whether they will be removed or reused. An old attachment left on the model changes the crown shape for every aligner that follows.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> If a crown looks different from the photos, query it before approving. Fixing segmentation later means re-making aligners.</p></blockquote>', 'published', 15) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-initial-relationship', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 2: The Initial Relationship', 'Plan Review: Initial Relationship', '/academy/training2/h08-initial.webp', 'Occlusal views of the upper and lower arches with a contact map', 'Bright Ark', '2026-12-07', '<p>The plan''s starting point has to be the patient''s real bite. If the initial relationship on screen is wrong, every movement planned from it is measured from the wrong place.</p>
<p><img src="/academy/training2/h08-initial.webp" alt="Occlusal views of both arches, with occlusal contacts shown as a color map" /></p>
<h2>What to check</h2>
<ol>
<li><strong>Coincidence in all three dimensions and the midline.</strong> Confirm that the sagittal (anteroposterior), vertical and transverse relationships on the model match the clinical records, and that the upper and lower midlines sit where they are in the mouth.</li>
<li><strong>Occlusal contacts.</strong> Contacts should be even and symmetrical and should match what you found intraorally. A model that bites only on one side, or on a single tooth, usually means the bite registration is off.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> Use articulating paper to mark contacts and record them in intraoral photos. You can then compare the paper marks with the contact map in the software.</p></blockquote>', 'published', 16) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-final-positions-occlusion', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 3: Final Positions and Occlusion', 'Plan Review: Final Occlusion', '/academy/training2/h09-final.webp', 'Right, frontal and left views of the planned final occlusion', 'Bright Ark', '2026-12-07', '<p>The final position is what the patient is paying for. Review it against your prescription first, then against the occlusal goals that make the result stable.</p>
<p><img src="/academy/training2/h09-final.webp" alt="Right buccal, frontal and left buccal views of the planned final occlusion" /></p>
<h2>Does it meet the prescription?</h2>
<ul>
<li><strong>Anteroposterior relationship</strong> — the molar and canine relationship you asked for.</li>
<li><strong>Vertical correction</strong> — deep bite or open bite corrected as prescribed.</li>
<li><strong>Transverse compatibility</strong> — upper and lower arches coordinated, with no crossbite left behind.</li>
</ul>
<h2>Alignment and arch form</h2>
<ul>
<li>Alignment of every tooth.</li>
<li>Overjet and overbite: the right magnitude, and uniform across the anterior teeth.</li>
<li>Transverse curve and curve of Spee leveled appropriately.</li>
<li>Arch width and arch form suitable for the patient.</li>
</ul>
<h2>Occlusion</h2>
<p>Check that the occlusal contacts are stable and that the canines, premolars and molars meet in good cusp–fossa relationships. A plan can look well aligned from the front and still finish with posterior teeth that barely touch.</p>
<blockquote><p><strong>Clinical tip:</strong> Turn on the occlusal contact view in the final stage. Light, evenly spread posterior contacts are a better sign than a perfect frontal view.</p></blockquote>', 'published', 17) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-final-positions-safe-limits', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 4: Midline, Cant and Safe Movement Limits', 'Plan Review: Safe Movement Limits', '/academy/training2/h10-movement.webp', 'Tooth movement table from the planning software', 'Bright Ark', '2026-12-07', '<p>The second half of the final-position review asks two questions: is every movement biologically safe, and is it right for this patient''s face and smile?</p>
<h2>Plane and midline</h2>
<ul>
<li><strong>Occlusal plane cant.</strong> Check that the final occlusal plane is level, or at least no worse than at the start.</li>
<li><strong>Final midline.</strong> Confirm where the upper and lower midlines end up and that this matches the prescription.</li>
</ul>
<h2>Movements within safe limits</h2>
<p>Open the tooth movement table and check the amount of each movement type tooth by tooth:</p>
<p><img src="/academy/training2/h10-movement.webp" alt="Tooth movement table listing the amount of movement for each tooth" /></p>
<ul>
<li>Distalization and mesialization</li>
<li>Expansion and proclination</li>
<li>Interproximal reduction (IPR)</li>
<li>Extrusion</li>
<li>Intrusion</li>
</ul>
<p>Any value that looks large for the tooth and the bone around it should be questioned before approval.</p>
<h2>Movements that are clinically appropriate</h2>
<ul>
<li><strong>Proclination or retraction</strong> of the incisors should suit the patient''s facial profile.</li>
<li><strong>Anterior extrusion or intrusion</strong> should suit the smile line, so the result shows the right amount of tooth when the patient smiles.</li>
</ul>
<blockquote><p><strong>Clinical tip:</strong> Set the movement table to "relative to step zero" to see the total planned movement for each tooth in one view.</p></blockquote>', 'published', 18) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-staging', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 5: Staging', 'Plan Review: Staging', '/academy/training2/h11-staging.webp', 'Upper and lower arches shown at an intermediate stage', 'Bright Ark', '2026-12-07', '<p>Two plans can end in the same final position and still behave very differently in the mouth. Staging — the order and timing of movements — decides whether the aligners track and whether the bite stays comfortable along the way.</p>
<p><img src="/academy/training2/h11-staging.webp" alt="Upper and lower arches viewed at an intermediate stage of treatment" /></p>
<h2>Seven staging checks</h2>
<ol>
<li><strong>Anterior and posterior sequence.</strong> Check which segment moves first and that the order makes sense for the space and anchorage available.</li>
<li><strong>Round tripping.</strong> Teeth should not move one way and then back again. Round tripping adds stages and stress on the root without benefit.</li>
<li><strong>Anchorage control during en masse movement.</strong> When a group of teeth moves together, make sure enough teeth are held still to act as anchorage.</li>
<li><strong>Space for derotation.</strong> A rotating tooth needs room. Check that space is created before or as the rotation happens.</li>
<li><strong>Collisions.</strong> Look for adjacent teeth running into each other, or premature contacts with the opposing arch, at any stage.</li>
<li><strong>IPR stage and space.</strong> IPR should be scheduled at a stage where the contact is accessible, and the space it creates should be used.</li>
<li><strong>Occlusion during treatment.</strong> The bite should not get significantly worse in the middle of treatment, for example by opening up posteriorly for many stages.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> Play the staging animation slowly and watch one segment at a time. Collisions and round tripping are easy to miss at full speed.</p></blockquote>', 'published', 19) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-attachments', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 6: Attachments', 'Plan Review: Attachments', '/academy/training2/h12-attachments.webp', 'Rectangular attachments on a premolar and molar model', 'Bright Ark', '2026-12-07', '<p>Attachments give the aligner something to push against. The right attachment in the right place makes a movement predictable; an unnecessary or badly placed one makes seating harder and adds chair time.</p>
<p><img src="/academy/training2/h12-attachments.webp" alt="Close-up of rectangular attachments on posterior teeth" /></p>
<h2>Six attachment checks</h2>
<ol>
<li><strong>Design suits the movement.</strong> The shape and orientation should match what the tooth needs to do, such as extrusion, rotation or root control.</li>
<li><strong>Placement on the crown.</strong> The attachment should sit on enamel in a position that delivers force in the right direction and is easy to bond.</li>
<li><strong>Not too many.</strong> Excessive attachments can interfere with each other and make the aligner hard to seat and remove.</li>
<li><strong>Bonding surface.</strong> Short or conical teeth and existing restorations need checking: can an attachment be bonded there and will it hold?</li>
<li><strong>No occlusal interference.</strong> An attachment must not hit the opposing teeth or cause a premature contact.</li>
<li><strong>Nothing missing or unindicated.</strong> Every tooth with a difficult movement should have the attachment it needs, and no attachment should be there without a reason.</li>
</ol>', 'published', 20) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-elastics', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 7: Elastics', 'Plan Review: Elastics', '/academy/training2/h13-elastic.webp', 'Model with precision cuts for elastics and the elastic settings panel', 'Bright Ark', '2026-12-07', '<p>Elastics with clear aligners attach to precision cuts or buttons. Check them on the plan the same way you would check a wire-and-bracket setup.</p>
<p><img src="/academy/training2/h13-elastic.webp" alt="Model with elastic cutouts and the attachment and elastic settings panel" /></p>
<h2>What to check</h2>
<ol>
<li><strong>Location, orientation and dimensions</strong> of each precision cut or button.</li>
<li><strong>Soft tissue.</strong> A cutout should not irritate the labial, buccal or lingual tissue.</li>
<li><strong>Design matches the objective.</strong> The configuration, direction, force and the stages in which elastics are used should all support the planned correction.</li>
<li><strong>The patient can manage it.</strong> The patient must be able to place the elastic themselves, and the elastic must not interfere with the occlusion.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> Show the patient how to place the elastic at the delivery appointment and watch them do it once. Elastics that are hard to place are elastics that are not worn.</p></blockquote>', 'published', 21) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('plan-review-gingiva-periodontium', 'clear-aligners-101', 'Plan Review', 'Reviewing a Treatment Plan, Part 8: Gingiva and Periodontium', 'Plan Review: Gingiva and Periodontium', '/academy/training2/h14-gingiva.webp', 'Intraoral photo next to the matching 3D model with attachments', 'Bright Ark', '2026-12-07', '<p>The last check protects the soft tissue. Aligner margins, cutouts and attachments all sit close to the gingiva, and pressure there is uncomfortable and can cause inflammation.</p>
<p><img src="/academy/training2/h14-gingiva.webp" alt="Intraoral frontal photo beside the matching 3D model" /></p>
<h2>What to check</h2>
<ol>
<li><strong>No compression of the gingiva.</strong> Check that attachments, cutout margins and the aligner margin do not press on the gingiva. Pay special attention to cutouts on the terminal (last) teeth in the arch.</li>
<li><strong>Periodontitis patients.</strong> For patients with periodontal disease, reduce the aligner coverage so the margins stay away from compromised tissue.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> Compare the 3D model with an intraoral photo taken from the same angle. Recession or swollen papillae that are visible in the photo should change how you trim the aligner.</p></blockquote>', 'published', 22) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('attachment-bonding-kit-and-preparation', 'clear-aligners-101', 'Attachment Bonding', 'Attachment Bonding, Part 1: The Kit, Cleaning, Etching and Adhesive', 'Attachment Bonding: Preparation', '/academy/training2/h17-kit.webp', 'Attachment bonding kit laid out on a tray', 'Bright Ark', '2026-12-07', '<p>Attachments only work if they stay on and match the aligner exactly. This two-part guide follows the bonding procedure from the BrightArk hands-on training. Part 1 covers preparing the tooth surface.</p>
<p><img src="/academy/training2/h17-kit.webp" alt="Attachment template, etchant, adhesive, composite and curing light" /></p>
<h2>What you need</h2>
<p>The attachment template supplied with the case, a polishing brush and paste, alcohol cotton balls, etchant, a bonding agent, composite resin, a composite plugger, a spatula or explorer, a curing light, and a fine finishing bur.</p>
<h2>Step 1: Polish and clean</h2>
<p>Polish the labial or buccal surfaces that will receive attachments, wipe them with an alcohol cotton ball, and dry.</p>
<h2>Step 2: Etch</h2>
<p><img src="/academy/training2/h18-etch.webp" alt="Applying etchant to the teeth with a cheek retractor in place" /></p>
<p>Apply etchant to the attachment areas for <strong>20–30 seconds</strong>. Wipe it off with a dry cotton ball, then rinse under pressure with the 3-in-1 syringe for <strong>20 seconds</strong>.</p>
<h2>Step 3: Dry and apply bonding agent</h2>
<p><img src="/academy/training2/h19-bond.webp" alt="Applying bonding agent to the etched enamel" /></p>
<p>Dry the teeth. The etched area should look chalky white. Apply the bonding agent evenly over the etched area.</p>
<h2>Step 4: Air-thin and cure</h2>
<p>Gently air-thin the adhesive to a thin, uniform layer, then light-cure for <strong>10 seconds</strong>.</p>
<blockquote><p><strong>Clinical tip:</strong> If the etched area does not look chalky white after drying, it was contaminated or under-etched. Re-etch before applying adhesive.</p></blockquote>', 'published', 23) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('attachment-bonding-template-and-curing', 'clear-aligners-101', 'Attachment Bonding', 'Attachment Bonding, Part 2: Loading the Template, Curing and Finishing', 'Attachment Bonding: Template and Curing', '/academy/training2/h20-template.webp', 'Seating the attachment template and pressing the attachment margins', 'Bright Ark', '2026-12-07', '<p>With the teeth etched and the adhesive cured, the attachments are formed with the template — a thin aligner with wells in the shape of each attachment.</p>
<h2>Step 5: Fill the template</h2>
<p>Fill each attachment well in the template with composite resin.</p>
<h2>Step 6: Seat the template</h2>
<p><img src="/academy/training2/h20-template.webp" alt="Seating the template and pressing the attachment margins with a plugger" /></p>
<p>Seat the template on the teeth. Press on the occlusal surface so it seats fully, then press around the attachment margins with a composite plugger.</p>
<h2>Step 7: Light-cure</h2>
<p>Light-cure each attachment for <strong>30–40 seconds</strong>.</p>
<h2>Step 8: Remove the template and finish</h2>
<p><img src="/academy/training2/h21-cure.webp" alt="Curing the attachments, then trimming flash with a fine bur" /></p>
<p>Use a spatula to pry the edge of the template away from the teeth and remove it. Grind away any flash, refine the attachment margins and polish.</p>
<blockquote><p><strong>Clinical tip:</strong> Check every attachment against the template before the patient leaves. A missing or short attachment is much easier to fix now than at the next visit.</p></blockquote>', 'published', 24) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('attachment-bonding-tips-etching-and-adhesive', 'clear-aligners-101', 'Attachment Bonding', 'Attachment Bonding Tips: Etching and Adhesive', 'Bonding Tips: Etch and Adhesive', '/academy/training2/h22-tip.webp', 'Isolating the teeth with cotton during bonding', 'Bright Ark', '2026-12-07', '<p>Most attachment failures start before the composite goes on. These six tips from the hands-on training cover the surface preparation.</p>
<p><img src="/academy/training2/h22-tip.webp" alt="Keeping the field dry with cotton rolls while bonding" /></p>
<ol>
<li><strong>Polish first.</strong> Polish the teeth just as you would before bonding brackets.</li>
<li><strong>Use a thick, low-flow etchant.</strong> A runny etchant spreads onto adjacent teeth or the gingiva after about 30 seconds.</li>
<li><strong>Use an etch-required adhesive.</strong> Choose a fifth-generation adhesive that needs a separate etch step (such as Single Bond), not a self-etch adhesive.</li>
<li><strong>Isolate after rinsing.</strong> Place cotton rolls straight after rinsing so saliva cannot contaminate the etched enamel.</li>
<li><strong>Do not over-dry.</strong> After applying the adhesive, leave it for about 15 seconds so it can penetrate the enamel rods.</li>
<li><strong>Keep the adhesive thin.</strong> Air-thin it and light-cure for 5–10 seconds. A thick or uncured adhesive layer makes the template hard to separate.</li>
</ol>', 'published', 25) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('attachment-bonding-tips-resin-and-template', 'clear-aligners-101', 'Attachment Bonding', 'Attachment Bonding Tips: Resin, Template Removal and Repairs', 'Bonding Tips: Resin and Template', '/academy/training2/h24-template.webp', 'Clear attachment template', 'Bright Ark', '2026-12-07', '<p>The second set of tips covers the composite, the template and what to do when an attachment comes off during treatment.</p>
<p><img src="/academy/training2/h23-cure.webp" alt="Light-curing the attachments through the template" /></p>
<ol>
<li><strong>Use a moderate-viscosity resin, not a flowable one.</strong> Fill each well with an appropriate amount, compress it, then seat the template. Light-cure from the incisal or proximal surface, because composite shrinks towards the light.</li>
<li><strong>Remove the template from the gingival edge.</strong> Lift the gingival edge with an explorer or curette and peel the template off.</li>
<li><strong>Trim excess.</strong> Remove flash with a fine-grit bur and polish.</li>
<li><strong>Re-bond with an aligner.</strong> If an attachment debonds during treatment, re-bond it using the previous or current aligner as the template.</li>
<li><strong>Check the fit at every stage.</strong> Attachments must fit the aligner closely throughout treatment.</li>
<li><strong>Section the template if needed.</strong> The template can be cut so you can bond one segment at a time.</li>
</ol>
<p><img src="/academy/training2/h25-seat.webp" alt="Seating the template on the upper arch with both hands" /></p>
<blockquote><p><strong>Clinical tip:</strong> Sectional bonding is useful when isolation is difficult. Bond the anterior segment and each posterior segment separately rather than rushing the full arch.</p></blockquote>', 'published', 26) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-indications-and-contraindications', 'clear-aligners-101', 'IPR', 'Interproximal Reduction (IPR): Indications and Contraindications', 'IPR: When to Use It', '/academy/training2/h27-ipr.webp', 'IPR being performed with a bur and with a strip', 'Bright Ark', '2026-12-07', '<p>Interproximal reduction (IPR) removes a small amount of enamel between teeth to create space. Used well, it resolves mild crowding without extraction or excessive expansion. Used on the wrong patient, it can lead to sensitivity, caries and food impaction. Patient selection comes first.</p>
<p><img src="/academy/training2/h27-ipr.webp" alt="IPR with a high-speed bur and with an abrasive strip" /></p>
<h2>Indications</h2>
<ol>
<li>Low caries susceptibility.</li>
<li>Sufficient width of hard tissue (enamel) at the contact.</li>
<li>Suitable tooth morphology.</li>
</ol>
<p><img src="/academy/training2/h28-ipr.webp" alt="IPR between lower anterior teeth" /></p>
<h2>Contraindications</h2>
<ol>
<li>Crowding of more than 8 mm.</li>
<li>Poor oral hygiene or a compromised periodontium.</li>
<li>Microdontia and thermal sensitivity — proceed with caution.</li>
<li>High caries susceptibility or extensive restorations.</li>
<li>Square-shaped teeth with flat, broad proximal surfaces. These already have large contact areas, and reducing them can lead to food impaction and resorption of the alveolar crest.</li>
</ol>', 'published', 27) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-principles', 'clear-aligners-101', 'IPR', 'Four Principles of Safe IPR', 'IPR: Four Principles', '/academy/training2/h30-ipr.webp', 'IPR on a posterior contact', 'Bright Ark', '2026-12-07', '<p>IPR is irreversible: enamel does not grow back. Four principles keep it safe.</p>
<p><img src="/academy/training2/h30-ipr.webp" alt="Performing IPR on a posterior contact" /></p>
<ol>
<li><strong>Select patients carefully.</strong> Appropriate patient selection is mandatory. Check the indications and contraindications before you accept a plan with IPR.</li>
<li><strong>Stay within safe limits.</strong> The amount of enamel removed at each contact must stay within safe limits for that tooth.</li>
<li><strong>Follow a standard procedure.</strong> Use the same instruments, sequence and measurement every time so the amount removed is predictable.</li>
<li><strong>Expect additional IPR.</strong> Extra IPR may be needed during treatment. Follow the treatment progress summary and the clinical situation, and control both the timing and the amount.</li>
</ol>', 'published', 28) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-high-speed-burs', 'clear-aligners-101', 'IPR', 'IPR Technique: High-Speed Diamond Burs', 'IPR: High-Speed Burs', '/academy/training2/h31-burs.webp', 'Set of IPR diamond burs in a bur block', 'Bright Ark', '2026-12-07', '<p>High-speed diamond burs remove enamel quickly. They are the tool for larger reductions, and they need a controlled technique.</p>
<p><img src="/academy/training2/h31-burs.webp" alt="Enamel reduction, axial angle finishing and polishing burs" /></p>
<h2>When to use them</h2>
<ul>
<li>Diamond burs on a high-speed handpiece.</li>
<li>Generally used when more than <strong>0.4 mm</strong> of enamel needs to be removed at a contact.</li>
</ul>
<h2>Technique</h2>
<ol>
<li><strong>Enamel reduction bur first.</strong> Hold it perpendicular to the long axis of the tooth and pull it gently from gingival to occlusal into the contact.</li>
<li><strong>Work each side separately.</strong> Open the contact from the labial (buccal) side and from the lingual (palatal) side separately. This separates the contact and avoids leaving a ledge below the gingiva.</li>
<li><strong>Use light strokes.</strong></li>
<li><strong>Reshape with an axial angle finishing bur.</strong> Restore the axial angles and the embrasures so the teeth keep a natural shape.</li>
<li><strong>Finish and polish.</strong> Finish with polishing burs or abrasive strips.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> Protect the lips, cheeks and tongue with a retractor or mirror throughout. A high-speed bur in a tight contact can slip.</p></blockquote>', 'published', 29) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-diamond-strips-and-discs', 'clear-aligners-101', 'IPR', 'IPR Technique: Diamond Abrasive Strips and Handpiece Discs', 'IPR: Strips and Discs', '/academy/training2/h32-strips.webp', 'Diamond abrasive strips, a strip handpiece and a strip holder', 'Bright Ark', '2026-12-07', '<p>Abrasive strips remove enamel slowly and precisely. They are the tool for small reductions and for finishing after a bur.</p>
<p><img src="/academy/training2/h32-strips.webp" alt="Hand strips, a strip holder and a handpiece-mounted strip" /></p>
<h2>Diamond abrasive strips</h2>
<ul>
<li>Available as hand-operated strips and as strips mounted on a handpiece.</li>
<li>Used for small reductions of less than <strong>0.2 mm</strong>, especially on anterior teeth and for minor adjustments late in treatment. They can also release a tight contact.</li>
<li>Used after IPR with a bur to refine the surface and give a natural contour.</li>
</ul>
<h3>Technique</h3>
<ol>
<li>Start with the thinnest strip. Wrap it around the contact and pull it through gently, then move to thicker strips.</li>
<li>When you need to reduce both surfaces of the contact, first loosen the contact with a single-sided strip, then fold the strip with the abrasive side facing outwards.</li>
</ol>
<h2>Handpiece-mounted discs</h2>
<p><img src="/academy/training2/h33-handpiece.webp" alt="Slow-speed handpiece used for oscillating IPR discs" /></p>
<p>Full steel discs are used on a dedicated slow-speed handpiece. A rapid, small labial–lingual movement cuts efficiently, gives an accurate reduction and leaves a good contour.</p>', 'published', 30) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-precautions', 'clear-aligners-101', 'IPR', 'IPR Precautions: Instruments, Soft Tissue and Rotated Teeth', 'IPR: Precautions', '/academy/training2/h29-ipr.webp', 'IPR on lower anterior teeth with a handpiece', 'Bright Ark', '2026-12-07', '<p>Four precautions prevent the most common IPR problems.</p>
<p><img src="/academy/training2/h29-ipr.webp" alt="IPR on the lower anterior teeth" /></p>
<ol>
<li><strong>Use the right instruments.</strong> Use appropriate, purpose-made IPR instruments. IPR kits are available — ask your local BrightArk representative.</li>
<li><strong>Protect the soft tissue.</strong> Retract and shield the lips, cheeks, tongue and gingiva throughout.</li>
<li><strong>Do not do IPR before rotations are corrected.</strong> On a rotated tooth, the contact you can reach is not the contact that will exist after alignment. Perform IPR only at the correct contact position after alignment. If IPR is unavoidable on rotated teeth, separate the teeth first.</li>
<li><strong>Tell the patient about anterior IPR.</strong> IPR on anterior teeth can change their contour and appearance. Fully inform the patient before you start.</li>
</ol>', 'published', 31) ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position") VALUES ('ipr-clinical-tips-measuring-and-recording', 'clear-aligners-101', 'IPR', 'IPR Clinical Tips: Measuring, Recording and Follow-Up', 'IPR: Measuring and Recording', '/academy/training2/h34-floss.webp', 'Checking a contact with dental floss', 'Bright Ark', '2026-12-07', '<p>Accurate IPR depends on measuring what is already there, measuring what you removed, and writing it down.</p>
<p><img src="/academy/training2/h34-floss.webp" alt="Passing floss through a contact to check it" /></p>
<ol>
<li><strong>Control the amount, site and timing</strong> of every reduction, exactly as the plan specifies.</li>
<li><strong>Check the contact first.</strong> Pass floss through the contact. If there is no contact, measure the existing space with a feeler gauge. The space actually gained is the space after IPR minus the space that was already there.</li>
<li><strong>Measure with an IPR gauge.</strong> Use dedicated IPR gauges and slide them in with light tactile pressure. Never force a gauge into the contact.</li>
<li><strong>Record it.</strong> Write the amount and timing of IPR at each contact on the IPR documentation form.</li>
<li><strong>Check at every follow-up.</strong> Check the contacts with floss at each visit to confirm the teeth are moving as planned.</li>
</ol>
<blockquote><p><strong>Clinical tip:</strong> If the gauge passes easily before you start, there is already space. Reduce only the difference, or you will open a gap the plan did not intend.</p></blockquote>', 'published', 32) ON CONFLICT ("slug") DO NOTHING;
