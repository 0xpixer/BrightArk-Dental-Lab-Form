CREATE TABLE IF NOT EXISTS "academy_articles" (
	"id" serial PRIMARY KEY NOT NULL,
	"slug" text NOT NULL,
	"section" text NOT NULL,
	"tag" text,
	"title" text NOT NULL,
	"card_title" text,
	"excerpt" text,
	"cover_image_url" text,
	"cover_alt" text,
	"author" text,
	"published_on" date,
	"body_html" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"source_url" text,
	"created_by" integer,
	"updated_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "academy_articles_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "academy_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"event_date" date NOT NULL,
	"location" text,
	"time_label" text,
	"status" text DEFAULT 'draft' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"updated_by" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "academy_articles" ADD CONSTRAINT "academy_articles_created_by_admin_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academy_articles" ADD CONSTRAINT "academy_articles_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "academy_events" ADD CONSTRAINT "academy_events_updated_by_admin_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."admin_users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "academy_articles_section_idx" ON "academy_articles" USING btree ("section","position");--> statement-breakpoint
-- Articles imported from https://www.thebrightark.com/for-dental-professionals/academy. Images are served from public/academy; videos stay on https://www.thebrightark.com.
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('idesign-case-submission-approval', 'knowledge-base', 'iDesign', 'Submit, Approve and Modify Cases in iDesign', 'How to submit ,approve or modify a case in the iDesign portal', '/academy/3c9f0cbb786632f7d6433bba.webp', 'How to submit ,approve or modify a case in the iDesign portal', 'Bright Ark', '2026-07-05', '<h2>Data Submission in <a href="https://www.thebrightark.com/products/digital-workflow" target="_blank" rel="noopener noreferrer">iDesign portal</a>:</h2>
<ul>
<li>
For submission requirement details refer to :  <a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/submission-requirements" rel="noopener noreferrer" target="_blank">iDesign Portal Submission Requirements</a> 
</li>
<li>
.stl files are a must have
</li>
</ul>
<img src="/academy/71f37233e795618f84d7aac3.webp" alt="iDesign portal model upload options" width="1280" height="716" />
<ul>
<li>
Intraoral photos + front face photos: It is suggested that doctors use smartphones to take photos of the patient''s mouth, including upper and lower photos. These photos are essential for designers, and doctors should submit them at the same time as uploading other information.
</li>
</ul>
<img src="/academy/fbc857993ee669d7e4a19d8b.webp" alt="iDesign portal photograph upload options" width="1280" height="840" />
<h2><strong>Design Approval and Feedback</strong></h2>
<ul>
<li>
<strong>View and Approval</strong>: Doctors can view and approve the design plans when they open the I design portal for the first time. An <strong>approval button</strong> will be available, allowing them to approve the plan if they choose to.</li>
</ul>
<img src="/academy/8a8d16025e7717e138cd0728.webp" alt="iDesign treatment planning screen with tooth movement measurements" width="1280" height="848" />
<h2>
<strong>Feedback and Response</strong>:</h2>
<ul>
<li>If doctors have feedback on the plan, they can click "<strong>Message</strong>" button and send messages to the designer.</li>
<li>Designers are required to reply on the same day if the message is received before 9 p.m., or the next morning if received after 9 p.m.</li>
</ul>
<br />
<h2><strong>Modification:</strong></h2>
<ul>
<li>Doctors can<strong> </strong>click “Message” button and send “<strong>Provide editable link</strong>” in the system request a modification link to edit the plan themselves.</li>
<li>
Designer provides an editable link of new plan in “Message”.
</li>
<li>
<strong>Doctor click the editable link to edit the plan, after finish click “Message” and input “Edit completed”. (<a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-edit-a-treatment-plan" rel="noopener noreferrer" target="_blank">How to edit a treatment plan</a>) </strong>
</li>
<li>
<strong></strong>Designer click “Comprehensive Review” of new plan.
</li>
<li>
<strong>Doctor click “Approve” for new plan.</strong>
</li>
</ul>
<p><img src="/academy/f0dc3b8ce5e0c6bc6ced025d.webp" alt="iDesign treatment planning screen with the treatment timeline" width="1280" height="849" /></p>', 'published', 0, 'https://www.thebrightark.com/for-dental-professionals/knowledge-base/idesign-case-submission-approval') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('how-to-edit-a-treatment-plan', 'knowledge-base', 'iDesign', 'How to Edit a Treatment Plan in iDesign', 'How To Edit a Treatment Plan', '/academy/354e61afff4ec0a1ba9f09c3.webp', 'How To Edit a Treatment Plan', 'Bright Ark', '2026-05-15', '<p><video src="https://www.thebrightark.com/_source/ad6e442aecc1ef73f2269e9e2cd9.mp4" controls playsinline></video></p>
<a href="https://www.thebrightark.com/for-dental-professionals/book-a-demo" target="_blank" rel="noopener noreferrer">Book a Demo</a>
<hr />
<h2>Model Preprocessing</h2>
<p>The <strong>Model Preprocessing</strong> node lets you remove attachments, repair the model, and calibrate the model.</p>
<ul>
<li>Views: during preprocessing you can rotate the model by dragging with the mouse, pan by pressing the middle mouse button, and switch views via the view buttons. Auxiliary view tools such as <strong>Grid</strong> and <strong>Occlusal Collision</strong> are provided.</li>
</ul>
<p><img src="/academy/20af8c9f0853e40ad99959151a31.webp" alt="Model Preprocessing - Views" width="1744" height="960" /></p>
<p>Model Preprocessing - Views</p>
<ul>
<li>Adjustments: in the top‑right <strong>Adjust Model</strong> panel you can remove attachments, repair, and calibrate the model.</li>
</ul>
<p>STEP1 - <strong>Remove Attachments</strong>: attachment locations are auto-detected, and you may also manually select areas, then click <strong>Confirm Remove Attachments</strong>.</p>
<p><img src="/academy/f86589dd99919a5e295f46524dcc.webp" alt="Model Preprocessing - Remove Attachments" width="1744" height="960" /></p>
<p>Model Preprocessing - Remove Attachments</p>
<p>STEP2 - <strong>Model Repair</strong>: locally raise, lower, fill, smooth, trim, and fill holes on the model.</p>
<p>Animation unavailable. Follow the written instructions for this step.</p>
<p>Model Preprocessing - Repair</p>
<p>STEP3 - <strong>Model Calibration</strong>: adjust occlusal plane angles and occlusion for the whole arch or mandible only. <img src="/academy/666f5dc8ef6adda2577a3e734da0.webp" alt="Model Preprocessing - Calibration" width="1744" height="960" /></p>
<p>Model Preprocessing - Calibration</p>
<hr />
<h2>Segmentation</h2>
<p>The <strong>Segmentation</strong> node helps you segment teeth and adjust tooth numbers.</p>
<ul>
<li>Views: the top-left <strong>Tooth Numbers</strong> control toggles tooth number display. In segmentation, the top-right <strong>Adjust Segmentation</strong> offers two adjustment modes: move key points on the gingival line, or reselect teeth by lasso.</li>
</ul>
<p><img src="/academy/c08cd7680c1db0835e6f3cec74fa.webp" alt="Segmentation" width="1916" height="942" /></p>
<p>Segmentation</p>
<hr />
<h2>Initial Position Model</h2>
<p>The <strong>Initial Position</strong> node helps you adjust tooth axes and landmarks and offers tools such as <strong>Crown-Root View</strong>, <strong>Distance Measurement</strong>, <strong>Bolton</strong>, <strong>Crowding</strong>, <strong>Symmetry</strong>, <strong>Overbite/Overjet</strong> analysis and <strong>Bite-jumping</strong> editing.</p>
<ul>
<li>Provides <strong>Root</strong> and <strong>Gingiva</strong> views, plus auxiliary tools for <strong>Tooth Axis</strong>, <strong>Tooth Landmarks</strong>, and <strong>Adjacent Gaps</strong>.</li>
</ul>
<p><img src="/academy/577fd99f5b81f9402c06e01518dd.webp" alt="Initial Position - Views" width="1916" height="942" /></p>
<p>Initial Position - Views</p>
<p><img src="/academy/c933e559095bbedf5b2c1a07321e.webp" alt="Initial Position - Crown-Root View" width="1916" height="942" /></p>
<p>Initial Position - Crown-Root View</p>
<ul>
<li>
<strong>Bite-jumping</strong> editor: adjust position and occlusal relationship for the mandible or individual teeth.</li>
</ul>
<p><img src="/academy/dbc1c3f69285d693ad16ee86338d.webp" alt="Initial Position - Bite-jumping" width="1744" height="960" /></p>
<p>Initial Position - Bite-jumping</p>
<ul>
<li>Analysis tools: <strong>Distance Measurement</strong>, <strong>Three-View</strong>, <strong>Bolton</strong>, <strong>Crowding</strong>, <strong>Symmetry</strong>, <strong>Overjet/Overbite</strong>.</li>
</ul>
<p><img src="/academy/10273539a041679e4624b8462617.webp" alt="Initial Position - Analysis Tools" width="1916" height="942" /></p>
<p>Initial Position - Analysis Tools</p>
<ul>
<li>Adjustments: click <strong>Adjust Tooth Axes &amp; Landmarks</strong> (top-right) and follow prompts to adjust maxillary and mandibular tooth axes and landmarks. You can drag controls on selected teeth or edit numeric fields.</li>
</ul>
<p>Animation unavailable. Follow the written instructions for this step.</p>
<p>Initial Position - Adjust</p>
<hr />
<h2>Treatment Plan</h2>
<p>The <strong>Treatment Plan</strong> node contains AI-generated treatment proposals and supports manual edits; changes will affect downstream nodes. It includes <strong>Basic Treatment Plan</strong> and <strong>Expected Treatment Outcome</strong>.</p>
<ul>
<li>
<strong>Basic Treatment Plan</strong> → <strong>Tooth Information</strong>: includes <strong>Extractions</strong>, <strong>Locked Teeth</strong>, and <strong>Reserved Space</strong>.</li>
<li>
<strong>Basic Treatment Plan</strong> → <strong>Collision Resolution</strong>: includes <strong>Release Upper</strong> and <strong>Interproximal Reduction (IPR)</strong>.</li>
</ul>
<p><img src="/academy/4116ac2a1478ca6dab17a334fc7b.webp" alt="Treatment Plan - Basic" width="1916" height="942" /></p>
<p>Treatment Plan - Basic</p>
<ul>
<li>
<strong>Expected Treatment Outcome</strong> → <strong>Target Position Reference</strong>: used to adjust sagittal &amp; vertical target references. The AI tooth-arrangement algorithm aligns the full dentition based on anterior tooth positions.</li>
<li>
<strong>Expected Treatment Outcome</strong> → <strong>Midline Target Position</strong>: used to adjust midline reference.</li>
</ul>
<p><img src="/academy/8d48638ee6de06720243403bf898.webp" alt="Treatment Plan - Expected Outcome" width="1916" height="942" /></p>
<p>Treatment Plan - Expected Outcome</p>
<hr />
<h2>Final Position</h2>
<p>The <strong>Final Position</strong> node helps you view, analyze, and adjust AI tooth-arrangement results.</p>
<ul>
<li>Views: new <strong>Occlusal View</strong>, <strong>Composite View</strong>, and <strong>Comparison View</strong>.</li>
</ul>
<p><img src="/academy/1458a54a1a79c37a121b2841ed43.webp" alt="Final Position - Views" width="1916" height="942" /></p>
<p>Final Position - Views</p>
<ul>
<li>Auxiliary view tools: <strong>Grid</strong>, <strong>Occlusal Collision</strong>, <strong>Tooth Numbers</strong>, <strong>Crown-Root View</strong>, <strong>Superimpose</strong>, <strong>Arch Curve</strong>, <strong>IPR</strong>, <strong>Tooth Landmarks</strong>.</li>
</ul>
<p><img src="/academy/65ee894cee3af34c7f0faa6b540b.webp" alt="Final Position - Aux Tools" width="1916" height="942" /></p>
<p>Final Position - Auxiliary Tools</p>
<ul>
<li>Analysis tools: <strong>Distance Measurement</strong>, <strong>Three Views</strong>, <strong>Bolton</strong>, <strong>Crowding</strong>, <strong>Symmetry</strong>, <strong>ABO-OGS</strong>, <strong>Overjet/Overbite</strong>, <strong>Movement Scale</strong>. When viewing <strong>Crown-Root View</strong> together with <strong>Movement Scale</strong>, you can inspect root and crown movement separately.</li>
</ul>
<p>If you modified the model in <strong>Model Preprocessing</strong>, <strong>Segmentation</strong>, or <strong>Initial Position</strong>, please click <strong>Reanalyze</strong> at the bottom of the page; otherwise the crown-root view will not update automatically.</p>
<p><img src="/academy/36c3f07bcdd8157eefa2caa221c8.webp" alt="Final Position - Analysis Tools" width="1916" height="942" /></p>
<p>Final Position - Analysis Tools</p>
<ul>
<li>Adjustments: in top-right <strong>Adjust Final Position Model</strong>, you can move teeth and edit the arch curve.</li>
</ul>
<p>PART 1 - <strong>Tooth Movement</strong>:</p>
<ul>
<li>Locking teeth: select a tooth and click the lock button to lock it; quick lock options exist for anterior/posterior.</li>
<li>Movement control: select teeth, choose rotation center (root, crown center, cusp tip, pivot). Drag controls to translate/rotate, or change numbers in the fields. On the left side of the model you may enable "Allow IPR over limit". You can also click the plus on the model to add IPR or reserved space.</li>
</ul>
<p><img src="/academy/7fdfcf37cc93464ce8d318274e53.webp" alt="Adjust Final Position - Tooth Movement" width="1916" height="942" /></p>
<p>Adjust Final Position - Tooth Movement</p>
<p>Configuration: <strong>Tooth Adjustment Options</strong> can enable auto adjacent teeth movement and arch-curve matching. <strong>IPR Configuration</strong> controls whether anterior or posterior movement is prioritized when adjusting IPR/space. <strong>Mesial/Distal movement along arch curve</strong> and <strong>Tooth coordinate system options</strong> are available — using the final-position tooth coordinate system is recommended for movement calculations.</p>
<p><img src="/academy/321733ee0ce9f39e4f70e9d8857d.webp" alt="Adjust Final Position - Configs" width="1916" height="942" /></p>
<p>Adjust Final Position - Configs</p>
<p>PART 2 - <strong>Arch Curve</strong>: drag anchor points on the arch curve to manually adjust, or use <strong>Adjust Arch Shape</strong> to set Square-Round, Oval, or Sharp-Round profiles.</p>
<p><img src="/academy/4e6f445be66b7eedae3eb5b71118.webp" alt="Adjust Final Position - Arch Curve" width="1916" height="942" /></p>
<p>Adjust Final Position - Arch Curve</p>
<hr />
<h2>Staging</h2>
<p>The <strong>Staging</strong> node helps you view and edit the AI automatic staging plan. It also provides editors for <strong>Bite-jumping</strong>, <strong>Overcorrection</strong>, and <strong>Passive Appliances</strong>.</p>
<ul>
<li>Views: click the play button in the bottom navigation to view the staging animation. You can combine this with <strong>Occlusal Collision</strong>, <strong>Crown-Root View</strong>, <strong>Superimpose</strong>, and other auxiliary tools. <img src="/academy/c0478db68c0f6aa0db4c121df9ff.webp" alt="Staging - Views" width="1916" height="942" />
</li>
</ul>
<p>Staging - Views</p>
<ul>
<li>Adjustments: two modes.</li>
</ul>
<p><strong>1.AI Preferences</strong> (quick edit, recommended for clinicians): By adjusting the Maximum Correction per Step, you can set the movement threshold for each stage of treatment. Once edited and submitted, the AI algorithm will ensure that tooth movement in the newly generated staging sequence does not exceed this predefined limit.</p>
<p><img src="/academy/f6d991bb521107b071835298b11e.webp" alt="Staging - AI Preferences" width="1916" height="908" /></p>
<p>Staging - AI Preferences</p>
<p>Set the default <strong>per-step maximum movement</strong> under Profile → <strong>Account Settings</strong> → <strong>Preferences</strong>. New cases will apply this default when generating staging.</p>
<p><img src="/academy/fcee483db620a62199d779d1.webp" alt="Preferences - Staging" width="1920" height="945" /></p>
<p>Preferences - Staging</p>
<p><strong>2. Manual Staging Adjustments</strong> (powerful; recommended for technicians): the staging navigation left panel shows movement/rotation types; top-right lets you set the normal treatment maximum steps. Drag keyframes to edit tooth movement steps; select a tooth and edit movement amounts via numeric fields.</p>
<p><img src="/academy/25965331c95073d33c09a4aa04d0.webp" alt="Staging - Manual Adjustments" width="1916" height="942" /></p>
<p>Staging - Manual Adjustments</p>
<p><strong>Keyframe Operations</strong></p>
<p>1. Right-click a keyframe to open the context menu and copy or delete the current keyframe.</p>
<p><img src="/academy/9bd9f768620bccecc97365a784a3.webp" alt="Keyframe - Copy &amp; Delete" width="1916" height="942" /></p>
<p>Keyframe - Copy &amp; Delete</p>
<p>2. Deleting a custom keyframe will undo the corresponding tooth movement; undoing a tooth movement will remove its custom keyframe. Undo shortcut: Ctrl+Z.</p>
<p><img src="/academy/43699871cc70c3f9c98d16f2e7e1.webp" alt="Keyframe - Undo" width="1916" height="942" /></p>
<p>Keyframe - Undo</p>
<p>3. Hold Ctrl to multi-select keyframes, or hold Alt to box-select, then drag to move in bulk.</p>
<p><img src="/academy/73672e86b6cfdc8c71ce9ea48475.webp" alt="Keyframe - Multi-select &amp; Box-select" width="1738" height="960" /></p>
<p>Keyframe - Multi-select &amp; Box-select</p>
<p>4. Right-click empty space to create a new keyframe.</p>
<p><img src="/academy/134b5da35fc68a333c4c9be9081d.webp" alt="Keyframe - Add" width="1916" height="942" /></p>
<p>Keyframe - Add</p>
<p><strong>Keyframe Direction Sequences</strong> To inspect movement/rotation directions, select the desired direction type on the left. Click a tooth sequence dropdown to show six direction components.</p>
<p><img src="/academy/11a83816488e332254af22b4dc58.webp" alt="Keyframe - Direction Sequence" width="1916" height="942" /></p>
<p>Keyframe - Direction Sequence</p>
<p><strong>Keyframe Sequence Speed</strong> To view tooth movement speed at each stage, first click the <strong>Reset to Linear Interpolation Plan</strong> button on the left. Then hold the Ctrl key and select the keyframes at both ends of the sequence; the system will automatically display the tooth movement speed in six directions within that sequence.</p>
<p><img src="/academy/87fbc97af3077ca9d88552969b4c.webp" alt="Keyframe - Sequence Speed" width="1916" height="916" /></p>
<p>Keyframe - Sequence Speed</p>
<p><strong>Examples</strong></p>
<p>1. Slow down a tooth movement</p>
<p><img src="/academy/f7c9b744d3df08fa5c8093d08403.webp" alt="Example - Slow Movement" width="1916" height="942" /></p>
<p>Example - Slow Tooth Movement</p>
<p>2. Speed up a tooth movement and end earlier</p>
<p><img src="/academy/ba95a4fa9608d77d00d93a67972c.webp" alt="Example - Speed Up Movement" width="1916" height="942" /></p>
<p>Example - Speed Up Tooth Movement</p>
<p>3. Pause a tooth movement for a few steps then resume</p>
<p><img src="/academy/c906a84525b8d3d859fc51e2a870.webp" alt="Example - Pause &amp; Resume" width="1916" height="942" /></p>
<p>Example - Pause &amp; Resume</p>
<p>Editors:</p>
<ul>
<li>
<strong>Bite-jumping</strong>: set the step number for bite-jumping. To use bite-jumping, configure it earlier in <strong>Model Preprocessing</strong>.</li>
</ul>
<p><img src="/academy/8b71ef1897e254d8ba4f096897a3.webp" alt="Staging - Bite-jumping" width="1916" height="916" /></p>
<p>Staging - Bite-jumping</p>
<ul>
<li>
<strong>Overcorrection</strong>: add overcorrection steps to the upper/lower arch and edit affected teeth.</li>
</ul>
<p><img src="/academy/77837357c8198c3feb3ec1e200f9.webp" alt="Staging - Overcorrection" width="1916" height="942" /></p>
<p>Staging - Overcorrection</p>
<ul>
<li>
<strong>Passive Appliances</strong>: added passive appliance steps are appended to the final steps and applied to both arches simultaneously. To add during staging or to a single arch, duplicate keyframes in the keyframe sequence list.</li>
</ul>
<p><img src="/academy/dc3886704d9d0f98587b6460cefd.webp" alt="Staging - Add Passive Appliance" width="1916" height="942" /></p>
<p>Staging - Add Passive Appliance</p>
<hr />
<h2>Attachments</h2>
<p>The <strong>Attachments</strong> node helps you check automatic attachments and add pontics.</p>
<ul>
<li>Views: includes <strong>Attachments</strong> , <strong>Pontics </strong>and <strong>Dome</strong>.</li>
</ul>
<p><img src="/academy/6c918c415b1738f3cf044aee1ac3.webp" alt="Attachments - Views" width="1916" height="864" /></p>
<p>Attachments - Views</p>
<ul>
<li>
<strong>Adjust Attachments</strong>: drag an attachment onto a selected tooth to add it. Click an attachment to translate/rotate via controls; right-click to set staging or delete.</li>
<li>Red Attachment Alert: A red attachment indicates an anomaly (e.g., Base detachment from tooth surface or Close to Gingival Margin). Adjust the position until the red highlight disappears.</li>
</ul>
<p><img src="/academy/d187c8d2af254487a541b33d15ee.webp" alt="Attachments - Red Highlight" width="1916" height="916" /></p>
<p>Attachments - Adjust</p>
<ul>
<li>Attachment types: (1) Solid attachments (Vertical Rectangular, Horizontal Rectangular, Mesial Translation, Distal Translation, Stabilization, Mesial Anterior Root Control, Distal Anterior Root Control, Mesial Rotation, Distal Rotation, Extrusion attachments). (2) Traction attachments (Mesial Hook, Distal Hook, Traction Hook Cut-out, Elastics Button). (3) Mandibular reinforcement attachments (MA attachments, occlusal pads, guide plates).(4) Negative Attachments(Power Ridges, Pressure Points)</li>
</ul>
<p><img src="/academy/61ed57697f413114574bf6819ecb.webp" alt="Attachments - Adjust" width="1916" height="916" /></p>
<p>Attachments - Adjust</p>
<ul>
<li>
<strong>Adjust Pontics</strong>: Support adding pontics automatically by clicking the button, or manually adding pontics by clicking on the tooth map.Click a pontic to translate and rotate it using the controls. Use the numeric panel on the left to adjust its height, width, thickness, and steps.You can also choose whether to enable Global Sync Mode. When enabled, subsequent adjustments will be applied to all steps equally; when disabled, adjustments will affect only the current step.</li>
</ul>
<p><img src="/academy/e7397b896db870174ddb14a2d264.webp" alt="Attachments - Pontics" width="1916" height="864" /></p>
<p>Attachments - Pontics</p>
<ul>
<li>
<strong>Adjust Dome</strong>: Support adding domes automatically by clicking the button, or manually adding domes by clicking on the tooth map.Click a dome to translate and rotate it using the controls. Use the numeric panel on the left to adjust its height, width, thickness, and steps.You can also choose whether to enable Global Sync Mode. When enabled, subsequent adjustments will be applied to all steps equally; when disabled, adjustments will affect only the current step.</li>
</ul>
<p><img src="/academy/edd7ef494970f4e570eb09a5a877.webp" alt="Attachments - Domes" width="1916" height="864" /></p>
<p>Attachments - Domes</p>
<hr />
<h2>Other Features</h2>
<p><strong>1. Keyboard Shortcuts</strong>: shortcuts for Tooth Movement controls, View &amp; Display, Animation &amp; Timeline, and Basic Operations. Custom shortcuts supported and there is a one-click reset to defaults.</p>
<p><img src="/academy/e46af9b4877a1e222bcc9dc0.webp" alt="Preferences - Shortcuts" width="1920" height="1563" /></p>
<p>Preferences - Shortcuts</p>
<p><strong>2. Treatment Plan Info</strong> sidebar:</p>
<p><img src="/academy/c8201d99c8138c8df2a95973.webp" alt="Treatment Plan Sidebar" width="1920" height="945" /></p>
<p>Treatment Plan Info Sidebar</p>
<p><strong>3. Photo Info</strong> sidebar:</p>
<p><img src="/academy/73cdd258380af0dfc6aae518.webp" alt="Photo Info Sidebar" width="1920" height="945" /></p>
<p>Photo Info Sidebar</p>
<hr />
<h2>Export Submission</h2>
<h3>Overview</h3>
<p>Provides multiple export formats, supports generating shareable read-only links, and supports submitting plans to labs for further design and production.</p>
<h3>Features</h3>
<p><strong>Export Plan</strong></p>
<p>1. Export 3D printing files: download printable jaw model and aligner files. Exported DSG files require LingOral production post-processing software; see the "Post-Processing" section for details.</p>
<p><img src="/academy/00158d06abd1b978aaaa59c22276.webp" alt="Export - 3D Printing Files" width="1916" height="908" /></p>
<p>Export - 3D Printing Files</p>
<p>2. Export operation report: users can download standardized diagnostic, production, and execution documents to synchronize information across stakeholders.</p>
<p><img src="/academy/9042ea241d80c2bce65b3731624a.webp" alt="Export - Operation Report" width="1738" height="960" /></p>
<p>Export - Operation Report</p>
<p>3. Export staging video: users can download staging videos locally to demonstrate overall treatment progression to patients.</p>
<p><img src="/academy/69ce3431ad29654f2b7c56c12bcc.webp" alt="Export - Staging Video" width="1916" height="942" /></p>
<p>Export - Staging Video</p>
<p>4. Share plan link: Supports generating "Read-only" or "Editable" sharing links for treatment plans. The Read-only mode is ideal for presenting the complete treatment plan to doctors or patients, while the Editable mode allows doctors to make necessary adjustments, enabling seamless and efficient collaboration.</p>
<p><img src="/academy/364d1f146613d7a74f014c0f9357.webp" alt="Export - Share Plan Link" width="1916" height="1036" /></p>
<p>Export - Share Plan Link</p>
<p><strong>Submit Plan</strong>: supports submitting to a lab for design or production (currently only available for test lab).</p>
<blockquote>
<h3>Learn more:</h3>
<p><a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/submission-requirements" rel="noopener noreferrer" target="_blank">iDesign Portal Submission Requirements</a></p>
<p><a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-use-idesign-portal" rel="noopener noreferrer" target="_blank">How To Use iDesign Portal</a></p>
</blockquote>', 'published', 1, 'https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-edit-a-treatment-plan') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('ialign-how-it-works', 'knowledge-base', NULL, 'How the iAlign Workflow Works', 'iAlign | How It Works', '/academy/2b94324bd4dfe729b8d83ec2.webp', 'iAlign | How It Works', 'Bright Ark', '2026-04-27', '<p><video src="https://www.thebrightark.com/_source/f37224b2f7cbcfa3638d8530e1d1.mp4" controls playsinline></video></p>
<h2>
 Brighter Smiles in Simple Steps
</h2>
<p><img src="/academy/d7d2311e43979251275e90d3.webp" alt="Consultation, scan, design, production and tracking workflow" width="2782" height="722" /></p>
<a href="https://www.thebrightark.com/for-dental-professionals/book-a-demo" target="_blank" rel="noopener noreferrer">Book a Demo</a>', 'published', 2, 'https://www.thebrightark.com/for-dental-professionals/knowledge-base/ialign-how-it-works') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('how-to-use-idesign-portal', 'knowledge-base', 'iDesign', 'How to Use the iDesign Portal', 'How To Use iDesign Portal', '/academy/5d999b14f807018b3288012b.webp', 'How To Use iDesign Portal', 'Bright Ark', '2026-04-24', '<p><video src="https://www.thebrightark.com/_source/11ea42c2fff66623a98d93a300da.mp4" controls playsinline></video></p>
<a href="https://www.thebrightark.com/for-dental-professionals/book-a-demo" target="_blank" rel="noopener noreferrer">Book a Demo</a>
<blockquote>
<h2>Learn more:</h2>
<a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/submission-requirements" rel="noopener noreferrer" target="_blank">iDesign Portal Submission Requirements</a>
<br /><a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-edit-a-treatment-plan" rel="noopener noreferrer" target="_blank">How To Edit a Treatment Plan</a>
</blockquote>', 'published', 3, 'https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-use-idesign-portal') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('submission-requirements', 'knowledge-base', 'iDesign', 'iDesign Portal Case Submission Requirements', 'iDesign Portal Submission Requirements', '/academy/65dd6075bfc10b16464eb42b.webp', 'iDesign Portal Submission Requirements', 'Bright Ark', '2026-03-20', '<blockquote>
<p><em>These significantly improve planning accuracy and reduce back-and-forth communication:</em><em></em></p>
</blockquote>
<p><strong>Cases will NOT be accepted or processed without the following:</strong></p>
<h2>
1. <strong>Patient Information</strong><strong></strong>
</h2>
<p>• Patient name </p>
<p>• Age &amp; Gender</p>
<p>• Chief Complaint/ Patient main concern (Important)</p>
<h2>
<strong>2. Intraoral Scan / Impressions </strong><strong>(</strong><strong>Mandatory</strong><strong>)</strong><strong></strong>
</h2>
<p><img src="/academy/6ea1e84973035501016967c0.webp" alt="Examples of upper and lower intraoral scans" width="1334" height="744" /></p>
<p>• High-quality STL files (Upper &amp; Lower arches)</p>
<p>• Complete anatomical capture (no voids or distortions)</p>
<p>• Proper bite registration </p>
<p>(Please make sure the upper and lower are in correct occlusion.)</p>
<h2>
<strong>3. </strong><strong>Clinical Photographs (Clear &amp; Standardized) </strong><strong>(</strong><strong>Mandatory</strong><strong>)</strong><strong></strong>
</h2>
<p><strong>Extraoral Photos</strong><strong></strong></p>
<p><img src="/academy/2a9190f45b02b5c28ca151bb.webp" alt="Examples of smile, frontal and profile photographs for case submission" width="487" height="176" /></p>
<p><strong>Intraoral Photo</strong><strong></strong><img src="/academy/0f6d9891ff897501fafc419a.webp" alt="Examples of intraoral photographs from five views" width="681" height="157" /></p>
<h2>
<strong>4. </strong><strong>Radiographs (As Required Based on Case Complexity)</strong><strong></strong>
</h2>
<ul>
<li>
OPG / Panoramic X-ray <img src="/academy/35e407d9801cde9dcb75289b.webp" alt="Example panoramic dental radiograph" width="400" height="234" />
</li>
<li>
Lateral Cephalogram (for orthodontic planning)<strong> (</strong><strong>Mandatory</strong><strong>)</strong><strong></strong><strong><img src="/academy/e3d1f2357b6023864feb47ed.webp" alt="Example lateral cephalometric radiograph" width="252" height="243" /></strong>
</li>
<li>
IOPA (if indicated)<strong> (Non-</strong><strong>Mandatory</strong><strong>)</strong><strong></strong> <img src="/academy/9a20225a095019d2e0ab92ec.webp" alt="Examples of intraoral periapical dental radiographs" width="474" height="153" />
</li>
<li>
CBCT (mandatory for impacted teeth or complex case)<img src="/academy/094a6db270d072f37062af75.webp" alt="Example three-dimensional CBCT skull rendering" width="168" height="188" />
</li>
</ul>
<p>(DICOM file format only. Output and save your CBCT in dicom (.dcm) before upload.) <strong>(Non-</strong><strong>Mandatory</strong><strong>)</strong> </p>
<h2>
<strong>5. Prescription Form </strong><strong>(</strong><strong>Mandatory</strong><strong>)</strong><strong></strong>
</h2>
<p>• Clear Treatment Goals (e.g. Overjet and Overbite goals, Midline correction (if required), crowding relief, spacing closure)</p>
<p>• Missing Teeth,Implant,</p>
<p>• Extraction Plan (if applicable)</p>
<p>• IPR Plan (if applicable) and attachments preferences.</p>
<p>• Previous dental history (e.g. Extractions done before,Prior Orthodontic Treatment/Extractions/IPR if done before /Bridges/RCT/Restorations/Implants/Veneers and any known TMJ/TMD issues.)</p>
<h2>Quick Check List:</h2>
<h3>Mandatory</h3>
<ul>
<li>
<strong>Patient Profile:</strong> Name, Age, Gender, and Chief Complaint.</li>
<li>
<strong>3D Digital Records:</strong> High-quality STL files (Upper &amp; Lower), Proper bite registration.</li>
<li>
<strong>Clinical Photography:</strong> All 4 Extraoral and 5 Intraoral photos as shown in the examples.</li>
<li>
<strong>Radiographs:</strong> Lateral Cephalogram is strictly required for orthodontic planning.</li>
<li>
<strong>Prescription:</strong> Clear treatment goals (Midline, Crowding, Spacing) and specific preferences for IPR or attachments.</li>
<li>
<strong>OPG/Panoramic X-ray:</strong> Standard for general assessment.</li>
</ul>
<h3>Conditional</h3>
<ul>
<li>
<strong>CBCT (DICOM only):</strong> Mandatory only for impacted teeth or complex skeletal cases.</li>
<li>
<strong>IOPA:</strong> Only if specifically indicated for localized pathology.</li>
</ul>
<hr />
<p>Tips:</p>
<ul>
<li>
<strong>Scan Quality:</strong> "Complete anatomical capture" must include the molar retromolar pad and palatal vault to ensure appliance fit.</li>
<li>
<strong>Bite Registration:</strong> Scans should be exported in "multi-file STL" format rather than a single merged mesh, to allow software to manipulate the bite.</li>
<li>
<strong>Photography Standards:</strong> Photos should be taken using retractors and mirrors to match the high-quality examples provided in this doc.</li>
</ul>
<blockquote>
<h3>Learn more:</h3>
<p><a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-use-idesign-portal" rel="noopener noreferrer" target="_blank">How To Use iDesign Portal</a></p>
<p><a href="https://www.thebrightark.com/for-dental-professionals/knowledge-base/how-to-edit-a-treatment-plan" rel="noopener noreferrer" target="_blank">How To Edit a Treatment Plan</a></p>
</blockquote>', 'published', 4, 'https://www.thebrightark.com/for-dental-professionals/knowledge-base/submission-requirements') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('clear-aligners-vs-traditional-braces-which-is-more-effective', 'clear-aligners-101', NULL, 'Clear Aligners vs Braces: Suitability, Practical Differences and Limitations', 'Clear Aligners vs. Traditional Braces: Which is More Effective?', '/academy/d891e801199f9c8ed41b60cc.webp', 'Clear Aligners vs. Traditional Braces: Which is More Effective?', 'Bright Ark', '2026-05-13', '<p>Clear aligners and fixed braces both move teeth in planned stages. Which option fits your needs depends on the movements required, the health of your teeth and gums, and the daily routine you can follow.<strong></strong></p>
<p>At your consultation, ask your clinician to explain how each option would address your bite and what wearing and caring for it would involve.</p>
<h2>How Clear Aligners and Braces Work</h2>
<p>Both appliances apply controlled forces over time. The way you wear and care for them differs.</p>
<ul>
<li>Fixed braces use brackets attached to the teeth and a wire that your clinician adjusts during treatment.<strong></strong></li>
<li>Clear aligners fit over your teeth. You change trays on the schedule prescribed by your dentist. Small attachments may help guide particular movements.<strong></strong></li>
</ul>
<h2>Clinical Suitability and Limits</h2>
<p>Your dentist assesses your bite, available space and the movements each tooth needs. Some plans require attachments, elastics or another appliance.</p>
<ul>
<li>Tooth movement. Ask which rotations or vertical movements are needed and how each appliance would deliver them.<strong></strong></li>
<li>Bite assessment. Your clinician can explain whether the bite problem involves tooth position, jaw position or both, and whether further assessment is needed.<strong></strong></li>
<li>Treatment limits. Discuss which results are realistic and how the plan might change if a tooth responds differently than expected.<strong></strong></li>
</ul>
<h2>Monitoring Treatment Progress</h2>
<p>At review visits, your clinician checks tooth movement, bite and oral health. With aligners, bring your current trays so the clinician can check the fit.<strong></strong></p>
<p>With fixed braces, your clinician checks brackets and wires and makes adjustments when needed. Ask whom to contact between visits if an appliance is lost, damaged or uncomfortable.</p>
<h2>Comfort, Hygiene and Daily Wear</h2>
<p>Use this comparison to discuss what each option would mean for your daily routine.</p>
<table>
<thead>
<tr>
<td><strong>Feature</strong></td>
<td><strong>Clear Aligners</strong></td>
<td><strong>Traditional Braces</strong></td>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Comfort</strong></td>
<td>A new tray may feel tight. Contact the clinic if an edge rubs or the tray does not seat.</td>
<td>Brackets or wires may rub. Contact the clinic about a loose bracket or protruding wire.</td>
</tr>
<tr>
<td><strong>Cleaning</strong></td>
<td>Remove trays for meals. Clean the teeth and trays before putting them back in.</td>
<td>Clean around each bracket and under the wire as your clinician shows you.</td>
</tr>
<tr>
<td><strong>Daily wear</strong></td>
<td>Follow your prescribed wear hours and tray-change schedule.</td>
<td>Brackets remain attached. Follow advice on food and any prescribed elastics.</td>
</tr>
<tr>
<td><strong>Suitability</strong></td>
<td>Suitability depends on planned movements and whether the patient can follow the wear schedule.</td>
<td>Your clinician assesses whether fixed braces can deliver the movements your bite needs.</td>
</tr>
</tbody>
</table>
<h2>Questions to Ask Your Dentist</h2>
<p>Which movements in my case favour one option? Ask your dentist to show you on your records and explain any limits. How often will I need a review? Discuss planned visits and what to do if you miss one.</p>
<p><strong>What happens after active treatment? Ask which retainer your dentist recommends, how often to wear it and when its fit will be checked.</strong></p>', 'published', 0, 'https://www.thebrightark.com/patients/guides/clear-aligners-vs-traditional-braces-which-is-more-effective') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('clear-aligner-before-and-after', 'clear-aligners-101', NULL, 'Clear Aligner Before and After: What to Expect', 'Clear Aligner Before and After', '/academy/c89cbcfe742918d4d751013c.webp', 'Clear Aligner Before and After', 'Bright Ark', '2026-05-13', '<p>Are you considering clear aligners to achieve the smile of your dreams? Whether you’re looking at BrightArk iAlign, or other orthodontic systems, understanding the journey from "before" to "after" is crucial. While the promise of a straighter smile is exciting, managing your expectations and staying disciplined are the true keys to success.</p>
<p>Here is what you can expect during your clear aligner transformation.</p>
<hr />
<h2>1. The Suitability Phase: Is It Right for You?</h2>
<p>Before the transformation begins, a professional assessment is mandatory. While clear aligner technology has advanced significantly, it isn''t a "one size fits all" solution.</p>
<ul>
<li>
<p><strong>Professional Diagnosis:</strong> If you have complex dental health needs—such as severe malocclusions, impacted teeth, or significant jaw alignment issues—clear aligners may not be the most effective path.</p>
</li>
<li>
<p><strong>The Orthodontist’s Call:</strong> Ultimately, your orthodontist will determine if you are a candidate. They evaluate your unique bone structure and tooth movement requirements to ensure the treatment is both safe and effective.</p>
</li>
</ul>
<h2>2. Setting Realistic Expectations</h2>
<p>It is important to understand what clear aligners <em>can</em> and <em>cannot</em> do.</p>
<ul>
<li>
<p><strong>What they do:</strong> They exert gentle, consistent pressure to move teeth into a straighter, more functional position.</p>
</li>
<li>
<p><strong>What they don''t do:</strong> Orthodontic treatment focuses on <strong>position</strong>, not <strong>cosmetics</strong>. Aligners will not change the natural size, shape, or shade of your teeth.</p>
</li>
<li>
<p><strong>The Bonus:</strong> While they don''t whiten teeth, a straighter smile is often easier to clean, which naturally leads to better oral health and a brighter appearance over time.</p>
</li>
</ul>
<hr />
<h2>3. The Transformation Timeline: When Will You See Results?</h2>
<p>The most common question patients ask is: <em>"How long until I see a difference?"</em></p>
<h2>The 12-to-18 Month Window</h2>
<p>On average, clear aligner treatment lasts between <strong>12 and 18 months</strong>. However, this is a broad estimate. Some minor crowding cases may be resolved in six months, while complex cases may take longer.</p>
<h2>Early Milestones</h2>
<p>You don''t have to wait until the end of your treatment to see progress!</p>
<ul>
<li>
<p><strong>The First Few Months:</strong> Many patients begin to notice subtle shifts within the first 2 to 3 months.</p>
</li>
<li>
<p><strong>The "Social" Reveal:</strong> It’s common for friends or family members to notice your teeth looking "different" or "better" long before you reach your final tray.</p>
</li>
</ul>
<hr />
<h2>4. Maximizing Your Results: The "22-Hour" Rule</h2>
<p>The "after" photo you desire depends entirely on your compliance during the "before" phase. Because clear aligners are removable, the temptation to leave them out is the biggest hurdle to success.</p>
<ul>
<li>
<p><strong>Wear Time:</strong> You must wear your aligners for <strong>22 hours a day</strong>.</p>
</li>
<li>
<p><strong>The Consequence of Non-Compliance:</strong> If trays are left out for too long, your teeth can begin to shift back to their original positions (relapse), making the next tray in your series painful or impossible to fit.</p>
</li>
<li>
<p><strong>Discipline Equals Results:</strong> Consistency is the only way to give yourself the best chance to experience the full, life-changing effect of the treatment.</p>
</li>
</ul>
<hr />
<h2>5. Life After Aligners: Maintaining the "After"</h2>
<p>The journey doesn''t end when you finish your last tray. To ensure your teeth stay in their new, straight positions, you will transition to a <strong>retainer</strong>.</p>
<p>Retainers are essential because bone and gum tissue need time to stabilize around the new tooth positions. Skipping your retainer is the quickest way to lose the results you worked so hard to achieve.</p>
<hr />
<h2>Final Thoughts</h2>
<p>Clear aligners offer a discreet, comfortable, and effective way to enhance your smile. While they require a high level of personal responsibility, the result—a straighter, healthier smile—is something truly worth celebrating.</p>
<p><strong>Ready to start your journey?</strong> Consult with your dental professional today to see if clear aligners are the right fit for your dental health needs.</p>', 'published', 1, 'https://www.thebrightark.com/patients/guides/clear-aligner-before-and-after') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('the-essential-guide-to-clear-aligner-maintenance', 'clear-aligners-101', NULL, 'Clear Aligner Maintenance and Daily Care', 'The Essential Guide to Clear Aligner Maintenance', '/academy/39cd7048603f4d432aeccae9.webp', 'The Essential Guide to Clear Aligner Maintenance', 'Bright Ark', '2026-05-13', '<p>Investing in clear aligners is a major step toward your dream smile. However, the success of your orthodontic treatment doesn''t just depend on the aligners themselves, it depends on how you care for them.</p>
<p>Proper maintenance prevents staining, odors, and bacteria buildup, ensuring your journey to straight teeth is hygienic and discreet. Here is everything you need to know about <strong><a href="https://www.thebrightark.com/products/aligners" rel="noopener noreferrer" target="_blank">BrightArk iAlign</a> </strong><strong>clear aligner aftercare.</strong></p>
<h2>1. Master the "22-Hour Rule"</h2>
<p>For clear aligners to work effectively, they must be in constant contact with your teeth. To stay on track with your treatment plan:</p>
<p><strong>Wear time:</strong> Aim for 20 to 22 hours per day.</p>
<p><strong>Only remove for:</strong> Eating, drinking (anything other than water), and your oral hygiene routine.</p>
<p><strong>Consistency is key:</strong> Forgetting to put your trays back in can lead to discomfort when you''re-insert them and may extend your total treatment time.</p>
<h2>2. Hygiene Rituals: Cleaning Your Aligners</h2>
<p>Your aligners can become a breeding ground for plaque if neglected. Follow these cleaning tips:</p>
<p><strong>Rinse immediately:</strong> Every time you take your trays out, rinse them under lukewarm water to remove saliva and prevent it from drying into a film.</p>
<p><strong>Gentle brushing:</strong> Use a soft-bristled toothbrush and a small amount of clear, fragrance-free liquid soap or specialized aligner cleaner.</p>
<p><strong>Avoid toothpaste:</strong> Most standard toothpastes contain abrasives that can create microscopic scratches on the plastic, making them look cloudy and "dull."</p>
<p><strong>Deep soak:</strong> Once a day, soak your trays in an orthodontic cleaning solution to keep them crystal clear.</p>
<h2>3. Oral Care While Undergoing Treatment</h2>
<p>While the trays need cleaning, your teeth need even more attention.</p>
<p><strong>Brush after every meal:</strong> Before putting your aligners back in, you must brush and floss. Trapping food particles between your teeth and the plastic tray can lead to rapid tooth decay and gum irritation.</p>
<p><strong>Travel kit:</strong> Keep a portable toothbrush and floss in your bag so you are never caught off guard when dining out.</p>
<h2>4. Watch What You Drink</h2>
<p>One of the biggest perks of clear aligners is that there are no "forbidden foods," as you remove them to eat. However, liquids are a different story:</p>
<p><strong>Stick to Water:</strong> Drinking coffee, tea, or red wine with aligners in will lead to permanent staining.</p>
<p><strong>Avoid Heat:</strong> Never wash your aligners in hot or boiling water. High temperatures can warp the medical-grade plastic, ruining the fit and requiring a costly replacement.</p>
<p><strong>Sugar Warning:</strong> Sugary or acidic drinks can seep under the trays, sitting against your enamel for hours and increasing the risk of cavities.</p>
<h2>5. Proper Storage and Handling</h2>
<p>"If they aren''t in your face, they''re in the case."</p>
<p><strong>Use the BrightArk protective case:</strong> Never wrap your aligners in a napkin while eating; this is the most common way they end up in the trash.</p>
<p><strong>Handle with care:</strong> When removing your trays, start from the back (molars) and work your way forward to avoid snapping the plastic.</p>
<h2>6. What to Do If You Lose an Aligner</h2>
<p>Accidents happen. If you lose or break a tray:</p>
<p><strong>Don’t panic:</strong> Call your dentist immediately.</p>
<p><strong>Backtrack if necessary:</strong> They may advise you to wear your previous set of trays temporarily to prevent your teeth from shifting back.</p>
<p><strong>Don''t skip ahead:</strong> Never move to the next set early without professional advice, as this can damage the roots of your teeth.</p>
<h2>A Smile Worth Protecting</h2>
<p>Consistent aligner aftercare ensures your treatment stays on schedule and your breath stays fresh. By following these simple steps, you’ll maximize your investment and achieve a beautiful, healthy smile in no time.</p>', 'published', 2, 'https://www.thebrightark.com/patients/guides/the-essential-guide-to-clear-aligner-maintenance') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('how-clear-aligners-work', 'clear-aligners-101', NULL, 'How Clear Aligners Work: A Patient Guide', 'Clear Aligners: What They Are, How They Work, and Whether They''re Right for You', '/academy/084eeb1b21d186402f361c2c.webp', 'Clear Aligners: What They Are, How They Work, and Whether They''re Right for You', 'Bright Ark', '2026-05-13', '<p>Wanting a straighter, more confident smile is one of the most common reasons people visit a dentist today. But choosing <em>how</em> to get there — traditional braces, clear aligners, or something else — can feel overwhelming without the right information.</p>
<p>This guide breaks down everything you need to know about clear aligners: what they are, how they work, what they cost, and how to decide if they suit your lifestyle and dental needs. By the end, you''ll have a clear picture of what the treatment journey looks like — from your very first consultation to the day you complete your last set of aligners.</p>
<p><strong>In this guide, we cover:</strong></p>
<ul>
<li>What clear aligners are and how they differ from traditional braces</li>
<li>The key benefits that make clear aligners a popular orthodontic choice</li>
<li>A step-by-step breakdown of how the clear aligner process works</li>
<li>Maintenance routines that keep your aligners effective and hygienic</li>
<li>Realistic expectations around effectiveness and treatment timelines</li>
<li>Common challenges and practical ways to manage them</li>
<li>A breakdown of clear aligner costs</li>
<li>How to choose the right aligner system for your specific situation</li>
<li>Frequently asked questions about clear aligner treatment</li>
</ul>
<hr />
<h2>Contents</h2>
<ol>
<li><a href="#what-are-clear-aligners" target="_blank" rel="noopener noreferrer">What Are Clear Aligners?</a></li>
<li><a href="#clear-aligners-vs-traditional-braces" target="_blank" rel="noopener noreferrer">Clear Aligners vs Traditional Braces: Key Differences</a></li>
<li><a href="#benefits-of-clear-aligners" target="_blank" rel="noopener noreferrer">Benefits of Clear Aligners</a></li>
<li><a href="#how-the-clear-aligner-process-works" target="_blank" rel="noopener noreferrer">How the Clear Aligner Process Works, Step by Step</a></li>
<li><a href="#how-to-care-for-and-maintain-your-clear-aligners" target="_blank" rel="noopener noreferrer">How to Care for and Maintain Your Clear Aligners</a></li>
<li><a href="#how-effective-are-clear-aligners" target="_blank" rel="noopener noreferrer">How Effective Are Clear Aligners?</a></li>
<li><a href="#common-clear-aligner-challenges" target="_blank" rel="noopener noreferrer">Common Clear Aligner Challenges and How to Handle Them</a></li>
<li><a href="#clear-aligner-costs-in-singapore" target="_blank" rel="noopener noreferrer">Clear Aligner Costs</a></li>
<li><a href="#how-to-choose-the-right-clear-aligner-treatment" target="_blank" rel="noopener noreferrer">How to Choose the Right Clear Aligner Treatment</a></li>
<li><a href="#frequently-asked-questions" target="_blank" rel="noopener noreferrer">Frequently Asked Questions</a></li>
<li><a href="#next-steps" target="_blank" rel="noopener noreferrer">Next Steps</a></li>
</ol>
<hr />
<h2>What Are Clear Aligners?</h2>
<p>Clear aligners are custom-made, removable orthodontic appliances used to gradually move teeth into their correct positions. They are made from medical-grade, BPA-free transparent plastic, which makes them nearly invisible when worn — a major reason why many people prefer them over traditional metal braces.</p>
<p>Each aligner is precisely shaped to fit your teeth at a specific stage of treatment. As you progress through a series of aligners — usually switching to a new set every one to two weeks — your teeth move incrementally toward their target alignment. The total number of aligners in a treatment plan can range from just a few sets for minor corrections to several dozen for more complex cases.</p>
<p><strong>What conditions can clear aligners treat?</strong></p>
<p>Clear aligners are most effective for mild to moderate orthodontic concerns, including:</p>
<ul>
<li>Crowded or overlapping teeth</li>
<li>Gapped or spaced teeth</li>
<li>Mild overbites, underbites, and crossbites</li>
<li>General tooth misalignment affecting aesthetics or bite function</li>
</ul>
<p>For severely complex bite issues, traditional braces or a combination approach may still be the more appropriate clinical choice — something your dentist will assess during your consultation.</p>
<hr />
<h2>Clear Aligners vs Traditional Braces: Key Differences</h2>
<p>Understanding how clear aligners compare to conventional braces helps you weigh up which option genuinely suits your needs.</p>
<table>
<thead>
<tr>
<th>Feature</th>
<th>Clear Aligners</th>
<th>Traditional Metal Braces</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Appearance</strong></td>
<td>Nearly invisible</td>
<td>Visible metal brackets and wires</td>
</tr>
<tr>
<td><strong>Removability</strong></td>
<td>Removable for eating, drinking, and cleaning</td>
<td>Fixed in place for the duration of treatment</td>
</tr>
<tr>
<td><strong>Comfort</strong></td>
<td>Smooth edges, custom fit</td>
<td>Wires and brackets can irritate soft tissue</td>
</tr>
<tr>
<td><strong>Oral Hygiene</strong></td>
<td>Easier to brush and floss normally</td>
<td>Requires special flossing tools; higher plaque risk</td>
</tr>
<tr>
<td><strong>Diet Restrictions</strong></td>
<td>None — aligners are removed when eating</td>
<td>Hard, sticky, and chewy foods must be avoided</td>
</tr>
<tr>
<td><strong>Dental Visits</strong></td>
<td>Fewer required; check-ins every 6–8 weeks typically</td>
<td>More frequent appointments for wire adjustments</td>
</tr>
<tr>
<td><strong>Treatment Suitability</strong></td>
<td>Mild to moderate cases</td>
<td>Mild to complex, including severe bite issues</td>
</tr>
<tr>
<td><strong>Treatment Predictability</strong></td>
<td>High — 3D digital planning used</td>
<td>More dependent on manual adjustment at each visit</td>
</tr>
</tbody>
</table>
<hr />
<h2>Benefits of Clear Aligners</h2>
<p>The appeal of clear aligners goes well beyond aesthetics, though that is certainly part of it. Here is a closer look at why this orthodontic approach has grown so popular around the world.</p>
<h3>1. Discreet Appearance</h3>
<p>Clear aligners are virtually undetectable during everyday interactions — at work, in social settings, or in photos. For adults and teenagers who feel self-conscious about wearing traditional braces, this is often the deciding factor.</p>
<h3>2. Greater Comfort</h3>
<p>Because the aligners are made from smooth, flexible plastic and custom-fitted to your teeth, there are no metal edges to irritate your cheeks or gums. Initial pressure when transitioning to a new aligner set is normal and typically subsides within a day or two.</p>
<h3>3. Removable for Eating and Cleaning</h3>
<p>Unlike fixed braces, clear aligners are taken out at mealtimes — meaning no food restrictions whatsoever. You can eat anything you like, then brush and floss as normal before reinserting your aligners. This makes maintaining good oral hygiene throughout treatment significantly easier.</p>
<h3>4. Fewer Dental Appointments</h3>
<p>Clear aligner treatment generally requires fewer in-clinic visits than traditional braces. Rather than monthly wire-tightening appointments, most patients check in with their dentist every six to eight weeks to monitor progress and collect the next batch of aligners.</p>
<h3>5. Predictable, Digitally Planned Outcomes</h3>
<p>Before treatment even begins, your dentist uses 3D imaging software to map out the exact movement of each tooth from start to finish. This means you can often see a digital preview of your projected results before committing to treatment.</p>
<h3>6. Suitable for Teenagers and Adults</h3>
<p>Clear aligner systems exist for both adult patients and teenagers, with teen-specific options including compliance indicators (small blue dots that fade with wear) to help both patients and parents monitor usage.</p>
<hr />
<h2>How the Clear Aligner Process Works, Step by Step</h2>
<p>Understanding the clear aligner journey from beginning to end helps you set realistic expectations and feel confident about what lies ahead.</p>
<h3>Step 1: Initial Consultation and Assessment</h3>
<p>Your dentist conducts a thorough oral examination, reviews your dental and medical history, and assesses your teeth and bite using X-rays or digital scans. This is also when you can discuss your smile goals and ask questions. At the end of the consultation, your dentist advises whether clear aligners are appropriate for your specific case.</p>
<h3>Step 2: Digital Scanning and 3D Treatment Planning</h3>
<p>Rather than using physical moulds, most modern clinics use an intraoral scanner to capture precise 3D images of your teeth. This data is used to map out the staged movement of each tooth and produce a detailed, personalised treatment plan — including a projected timeline and the number of aligners required.</p>
<h3>Step 3: Custom Aligner Fabrication</h3>
<p>Once the treatment plan is approved, your custom aligners are manufactured using medical-grade thermoplastic material. Precision attachments — small tooth-coloured composite dots bonded to specific teeth — may also be added to help the aligners grip and move teeth more effectively.</p>
<h3>Step 4: Fitting Your First Set of Aligners</h3>
<p>At your fitting appointment, your dentist places any necessary attachments, fits the first set of aligners, and shows you how to insert and remove them correctly. You will also receive clear instructions on wear time and care.</p>
<h3>Step 5: Wearing Your Aligners (20–22 Hours Per Day)</h3>
<p>For treatment to progress as planned, aligners must be worn for at least 20–22 hours each day. They are only removed for eating, drinking anything other than water, and oral hygiene routines. Consistency here is the single biggest factor in how quickly and effectively treatment works.</p>
<h3>Step 6: Transitioning Through Aligner Sets</h3>
<p>Depending on your treatment plan, you will move to a new set of aligners every one to two weeks. Each new set continues the gradual repositioning of your teeth. Mild pressure or sensitivity after each transition is normal.</p>
<h3>Step 7: Ongoing Progress Appointments</h3>
<p>Regular check-ups — typically every six to eight weeks — allow your dentist to assess treatment progress, provide the next aligner sets, and make any refinements to the plan if needed.</p>
<h3>Step 8: Completion and Retainer Fitting</h3>
<p>Once your final aligner set has been worn and the target alignment achieved, treatment concludes. Your dentist will take new scans to assess the outcome and fit you with a retainer — worn at night — to maintain your results long-term.</p>
<hr />
<h2>How to Care for and Maintain Your Clear Aligners</h2>
<p>Proper aligner care protects both your oral health and the integrity of the aligners themselves. Neglecting maintenance can lead to discolouration, bacterial build-up, and reduced treatment effectiveness.</p>
<h3>Daily Cleaning Routine</h3>
<ul>
<li>
<strong>Rinse immediately upon removal:</strong> Each time you take out your aligners, rinse them under cool water to clear saliva and surface debris.</li>
<li>
<strong>Brush gently with a soft toothbrush:</strong> Use a clear, unscented soap or an aligner-specific cleaning solution — never regular toothpaste, which is abrasive and can cause micro-scratches that cloud the plastic.</li>
<li>
<strong>Soak daily:</strong> Submerging your aligners in a purpose-made cleaning tablet solution for 15–20 minutes each day removes bacteria and keeps them fresh.</li>
</ul>
<h3>Handling and Storage</h3>
<ul>
<li>
<strong>Always use the protective case:</strong> When not in your mouth, aligners belong in their case — not wrapped in a napkin, not left on a table. Lost or damaged aligners can delay treatment.</li>
<li>
<strong>Remove from the back molars first:</strong> Removing aligners from the back and moving forward minimises stress on the plastic and reduces the risk of distortion.</li>
</ul>
<h3>What to Avoid</h3>
<ul>
<li>
<strong>Hot drinks while wearing aligners:</strong> Heat distorts the plastic. Remove aligners before any hot beverage — coffee, tea, or warm water included.</li>
<li>
<strong>Coloured drinks while wearing aligners:</strong> Red wine, soft drinks, and fruit juice can stain the plastic. Only plain water should be consumed while aligners are in place.</li>
<li>
<strong>Eating with aligners in:</strong> Even soft foods can damage or warp aligners. Always remove them before meals or snacks.</li>
</ul>
<hr />
<h2>How Effective Are Clear Aligners?</h2>
<p>Clear aligners have a strong track record for treating mild to moderate misalignment, with consistently positive outcomes when treatment protocols are followed correctly.</p>
<table>
<thead>
<tr>
<th>Outcome Factor</th>
<th>Clear Aligners</th>
<th>Traditional Braces</th>
</tr>
</thead>
<tbody>
<tr>
<td><strong>Speed</strong></td>
<td>Often faster for mild to moderate cases</td>
<td>May require longer treatment for equivalent cases</td>
</tr>
<tr>
<td><strong>Precision</strong></td>
<td>Very high — digitally planned from the outset</td>
<td>Dependent on manual adjustments at each visit</td>
</tr>
<tr>
<td><strong>Range of cases</strong></td>
<td>Mild to moderate orthodontic issues</td>
<td>Mild through to complex, including severe bite problems</td>
</tr>
<tr>
<td><strong>Patient compliance required</strong></td>
<td>High — treatment depends on consistent wear</td>
<td>Lower — appliance is fixed</td>
</tr>
</tbody>
</table>
<h3>What Affects the Outcome?</h3>
<p><strong>Wear time consistency</strong> is the primary variable. Patients who wear aligners for fewer than 20 hours per day consistently will see slower progress and potentially incomplete results.</p>
<p><strong>Case complexity</strong> also plays a role. Clear aligners are highly effective for the conditions they are designed to treat, but some severe bite corrections still require fixed appliances or a combined approach.</p>
<p><strong>Oral health</strong> matters too. Untreated gum disease or decay can complicate treatment. Your dentist will address any underlying issues before starting aligner therapy.</p>
<p><strong>Regular dental check-ups</strong> throughout treatment ensure that any deviation from the planned tooth movement is identified and corrected early.</p>
<hr />
<h2>Common Clear Aligner Challenges and How to Handle Them</h2>
<p>Like any orthodontic treatment, clear aligners come with an adjustment period. Being prepared for these common experiences makes the transition far smoother.</p>
<h3>Discomfort When Starting a New Set</h3>
<p>New aligner sets apply gentle pressure to move teeth, which can feel sore or tight for the first 24–48 hours. This is a sign the treatment is working. Over-the-counter pain relief (as directed) and starting new aligners at bedtime can help manage this.</p>
<h3>A Slight Lisp or Change in Speech</h3>
<p>Some patients notice a subtle change in speech during the first few days of wearing aligners. This typically resolves within a week as your tongue adapts. Reading aloud or practising conversation can speed up the adjustment.</p>
<h3>Aligner Discomfort Against Soft Tissue</h3>
<p>If the edge of an aligner is irritating your cheek or gum, your dentist can smooth the edge at your next appointment. In the meantime, dental wax can provide temporary relief.</p>
<h3>Forgetting to Wear Aligners Long Enough</h3>
<p>Building a consistent routine — removing aligners only to eat and clean — is the biggest practical challenge for many patients. Setting phone reminders and keeping your case visible can help reinforce the habit.</p>
<h3>Accidental Loss or Damage</h3>
<p>Aligners are sometimes lost or damaged. Contact your clinic promptly. Depending on where you are in the set sequence, your dentist may advise moving back to the previous set, forward to the next, or arranging a replacement.</p>
<hr />
<h2>Clear Aligner Costs in Singapore</h2>
<p>Clear aligner treatment is a meaningful financial investment, and the total cost varies considerably based on several factors.</p>
<h3>What Affects the Price?</h3>
<ul>
<li>
<strong>Complexity of your case:</strong> Simple spacing issues require fewer aligners and shorter treatment than complex misalignment. More aligners mean higher lab costs.</li>
<li>
<strong>Geographic location:</strong> Clinic pricing varies across cities and regions.</li>
<li>
<strong>Whether refinements are needed:</strong> Some treatment plans include additional aligner sets at no extra cost; others may charge separately.</li>
</ul>
<h3>Estimated Cost Ranges in Singapore</h3>
<table>
<thead>
<tr>
<th>Case Type</th>
<th>Estimated Cost (SGD)</th>
</tr>
</thead>
<tbody>
<tr>
<td>Minor corrections</td>
<td>$2,500 – $4,500</td>
</tr>
<tr>
<td>Moderate treatment</td>
<td>$4,500 – $7,000</td>
</tr>
<tr>
<td>Complex treatment</td>
<td>$7,000 – $9,500+</td>
</tr>
</tbody>
</table>
<p><em>These figures are indicative only. An accurate quote requires an in-person consultation and clinical assessment.</em></p>
<h3>Making Clear Aligners More Affordable</h3>
<ul>
<li>
<strong>Private health insurance:</strong> Many extras cover policies include an orthodontic benefit. Check whether clear aligners are covered under your specific policy.</li>
<li>
<strong>Payment plans:</strong> Most dental clinics offer interest-free or low-interest instalment plans, making it easier to spread the cost over the course of treatment.</li>
<li>
<strong>Comparing quotes:</strong> Receiving assessments from two or more clinics is reasonable and can help you understand your options and pricing.</li>
</ul>
<hr />
<h2>How to Choose the Right Clear Aligner Treatment</h2>
<p>With multiple aligner brands and clinic options available, the decision can feel complicated. Here are the key factors worth weighing up.</p>
<h3>Follow Your Dentist''s Clinical Recommendation</h3>
<p>Your dentist''s assessment of which system is best suited to your anatomy and treatment goals is the most important factor. An experienced clinician will recommend the option most likely to achieve your results effectively and safely.</p>
<h3>Clarify What Is Included in the Cost</h3>
<p>Ask specifically whether refinements, retainers, and follow-up appointments are included in the quoted price. Some providers include a comprehensive package; others charge for each component separately.</p>
<h3>Consider Your Lifestyle</h3>
<p>If compliance is a known challenge for you, a more streamlined system or a shorter treatment plan might suit you better than an ambitious outcome requiring perfect adherence over 18+ months.</p>
<h3>Look at Verified Patient Outcomes</h3>
<p>Before-and-after case examples from real patients treated at the clinic — particularly those with similar starting points to yours — offer a realistic indication of what results are achievable.</p>
<h3>Ask About Digital Previews</h3>
<p>Many modern aligner systems allow your dentist to show you a 3D simulation of your predicted result before you begin. This helps you make an informed decision about whether the expected outcome meets your goals.</p>
<hr />
<h2>Frequently Asked Questions</h2>
<p><strong>How long does clear aligner treatment typically take?</strong> Treatment duration depends on case complexity. Minor corrections can be achieved in as little as three to six months, while moderate cases commonly take 12–18 months. Complex treatment may extend beyond 18 months in some instances.</p>
<p><strong>Do I have to wear clear aligners all day?</strong> Yes. Aligners must be worn for 20–22 hours per day to achieve the planned tooth movements on schedule. Reducing wear time significantly slows treatment and can lead to aligners no longer fitting correctly.</p>
<p><strong>Are clear aligners painful?</strong> Most patients experience mild pressure or sensitivity for the first day or two after transitioning to each new aligner set. This is a normal response to the gradual repositioning of teeth and is considerably less intense than the discomfort often associated with traditional brace tightening.</p>
<p><strong>Can clear aligners fix an overbite or underbite?</strong> Yes, in many cases. Mild to moderate overbites and underbites can be effectively treated with clear aligners, sometimes in combination with elastics (rubber bands). Severe bite discrepancies may require traditional orthodontic treatment or, in some cases, surgical input.</p>
<p><strong>Is there an age limit for clear aligner treatment?</strong> There is no upper age limit. Clear aligners are suitable for adults of any age, provided the teeth and supporting bone structure are healthy. Specialised teen aligner systems are also available for younger patients whose adult teeth have fully erupted.</p>
<p><strong>Will clear aligners affect how I speak?</strong> A slight lisp or speech adjustment is common in the first few days of wearing a new set of aligners. For the vast majority of patients, this resolves quickly as the tongue adapts to the appliance.</p>
<p><strong>Can I drink coffee or tea with aligners in?</strong> No. Hot beverages can warp the plastic, and dark drinks like coffee and tea can stain aligners. Plain, room-temperature water is the only beverage recommended while aligners are in place.</p>
<p><strong>What happens after I finish treatment?</strong> Once your final aligner set is complete, your dentist will fit you with a retainer. Retainers — typically worn nightly — hold the teeth in their new positions and prevent gradual relapse. Retainer wear is an ongoing commitment following any orthodontic treatment.</p>
<p><strong>Do I need a referral to see a dentist about clear aligners?</strong> No referral is required. You can contact a dental clinic directly to book a clear aligner consultation.</p>
<hr />
<h2>Next Steps</h2>
<p>A straighter smile begins with a single appointment. A clear aligner consultation is a low-commitment starting point — it simply gives you clinically accurate information about what treatment would involve for your specific situation, what results you can realistically expect, and what it will cost.</p>
<p>If you have been considering clear aligners, the most useful thing you can do is book an assessment with an experienced dental provider. From there, you will have everything you need to make a confident, well-informed decision about your orthodontic care.</p>
<hr />
<p><em>Any dental or orthodontic treatment involves clinical considerations specific to the individual. The information in this guide is for general educational purposes and does not replace a personalised assessment by a qualified dental practitioner. Always consult a registered dentist before proceeding with any dental treatment.</em></p>', 'published', 3, 'https://www.thebrightark.com/patients/guides/how-clear-aligners-work') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('brightark-clinic-membership-program', 'news', NULL, 'BrightArk Introduces Its Clinic Membership Program', 'BrightArk Introduces Clinic Membership Program for Long-Term Clear Aligner Partnerships', '/academy/48033b2dde7177800689e155.webp', 'BrightArk Introduces Clinic Membership Program for Long-Term Clear Aligner Partnerships', 'Bright Ark', '2026-07-27', '<p><strong>SINGAPORE and JAKARTA, 21 July 2026 </strong>— BrightArk has launched a clinic membership program focused on helping growing and mid-sized dental practices build sustainable clear aligner services.</p>
<p><img src="/academy/038ff0bd9628f3eb812bbd6a.webp" alt="BrightArk clinic membership event photographs" width="1470" height="1470" /></p>
<p>The program moves beyond one-off purchasing by establishing a structured commercial relationship between BrightArk and each participating clinic. Depending on the agreed membership tier, clinics may receive preferred pricing, case-volume benefits, product access, onboarding, and joint marketing or education support. </p>
<p>Mid-sized clinics are an important part of BrightArk’s growth strategy. These practices often have the patient base and clinical capability to develop aligner treatment, but may need a more flexible operating model than large dental groups. BrightArk’s membership structure is intended to give them a practical path to launch, learn, and expand at a pace that fits their business.</p>
<blockquote><p>“We designed the membership program around continuity,” said Simon Cen, CEO of BrightArk. “A clinic should know what support it can expect, how its commercial benefits improve with participation, and how BrightArk will grow alongside its team.”</p></blockquote>
<p>Early clinic response has been encouraging. Since July 2026, more than 10 clinics have signed membership or cooperation agreements across Indonesia, Singapore and Thailand, with additional practices in onboarding or commercial discussions. </p>
<p>The agreements are designed to support recurring collaboration across iAlign clear aligner cases and related BrightArk products. They may also include regular business reviews so both parties can assess case activity, workflow performance, product quality, and opportunities for further cooperation.</p>
<p>For BrightArk, the membership program establishes a repeatable way to serve a broad clinic segment while building visibility into future case demand. For clinics, it provides clearer economics and a closer working relationship with an aligner and digital dentistry partner.</p>
<p>Clinics interested in membership can register at info@thebrightark.com. Program benefits, commitments, and eligibility vary by market and are confirmed in each clinic’s agreement.</p>', 'published', 0, 'https://www.thebrightark.com/news/brightark-clinic-membership-program') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('iscan-ialign-growth-bundle', 'news', NULL, 'BrightArk Launches the iScan–iAlign Clinic Growth Bundle', 'BrightArk Launches iScan–iAlign Growth Bundle to Help Clinics Start Digital Aligner Treatment', '/academy/c2f8f6da8ddaf3453209053f.webp', 'BrightArk Launches iScan–iAlign Growth Bundle to Help Clinics Start Digital Aligner Treatment', 'Bright Ark', '2026-07-27', '<p><strong>SINGAPORE and JAKARTA, 21 July 2026 </strong>— BrightArk has introduced a new commercial program designed to make digital clear aligner treatment more accessible to dental clinics. Under the program, eligible clinics can receive 50% off an iScan intraoral scanner when they commit to starting BrightArk iAlign cases within six months.</p>
<p><img src="/academy/d616ad88c065dfb5c8540332.webp" alt="BrightArk iScan and iAlign growth bundle announcement" width="1470" height="1470" /></p>
<p>The bundle connects two important parts of a clinic’s digital workflow: <strong>intraoral scanning</strong> and <strong>clear aligner case</strong> delivery.</p>
<p>By linking the scanner discount to a practical case commitment, BrightArk aims to reduce the initial investment required from clinics while helping participating teams put the technology into regular clinical use.</p>
<blockquote><p>“Our goal is not simply to place a scanner in a clinic,” said Simon Cen, CEO of BrightArk. “We want to help clinics build a repeatable digital dental workflow, from patient scanning through case submission and treatment delivery.”</p></blockquote>
<p>BrightArk has seen strong early interest from clinics following the launch. 10+ clinics have signed or entered the contracting process since July 2026, representing high volume expected iAlign cases over the six-month commitment period.</p>
<p>For clinics, the structure provides a lower-cost entry point into digital dentistry and a clear activation target. For BrightArk, the program is designed to create durable product adoption: each participating clinic gains experience using iScan while establishing an initial pipeline of iAlign cases.</p>
<p>The launch is part of BrightArk’s broader strategy to grow through long-term clinic relationships rather than one-time product sales. Participating clinics receive onboarding and training/workflow support to help their teams integrate scanning and case submission into day-to-day practice.</p>
<p>Eligible clinics can contact BrightArk at info@thebrightark.com for full program terms, availability, and onboarding requirements. The offer is subject to BrightArk’s written confirmation and applicable commercial terms.</p>', 'published', 1, 'https://www.thebrightark.com/news/iscan-ialign-growth-bundle') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('crafting-the-perfect-smile-together', 'news', NULL, 'BrightArk Joins a Dental Academy Event in Thailand', 'Crafting the Perfect Smile - Together!', '/academy/e500ca26d404f7a36fc241c6.webp', 'Crafting the Perfect Smile - Together!', 'Bright Ark', '2026-05-05', '<p>Bangkok 5 May 2026. Today, BrightArk had the privilege of joining The Dentistry Academy Thailand at their inspiring "Crafting the Peace of Smile" event. </p>
<p><img src="/academy/c99023454fe2695a1547d9f3.webp" alt="BrightArk intraoral scanner and dental devices at an exhibition" width="5712" height="4284" />We were thrilled to showcase our latest <strong>digital dental solutions</strong> to an incredible community of dental professionals, from advanced imaging workflows to seamless chairside digital tools designed to elevate patient care.</p>
<p><img src="/academy/fff28c73295543e1bd972df41c91.jpg" alt="BrightArk exhibition representatives" width="1292" height="1080" />Thailand''s dental industry is thriving, and we''re excited to deepen our commitment to this dynamic market, empowering clinics and practitioners with the technology to deliver exceptional smiles.</p>
<p><img src="/academy/4f2aff1f2c3318f0f70559f8.webp" alt="Dental conference exhibition hall" width="4032" height="3024" />Here''s to better dentistry, better experiences, and more beautiful smiles across Thailand! 🇹🇭</p>', 'published', 2, 'https://www.thebrightark.com/news/crafting-the-perfect-smile-together') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_articles" ("slug", "section", "tag", "title", "card_title", "cover_image_url", "cover_alt", "author", "published_on", "body_html", "status", "position", "source_url") VALUES ('brightark-redefines-the-digital-dental-solutions-at-idem-2026', 'news', 'IDEM2026', 'BrightArk Showcases Digital Dentistry at IDEM 2026', 'BrightArk Redefines the Digital Dental Solutions at IDEM 2026', '/academy/f7a7926986f451ac7991119d.webp', 'BrightArk Redefines the Digital Dental Solutions at IDEM 2026', 'Bright Ark', '2026-04-27', '<p><strong>SINGAPORE</strong> — BrightArk, a leading Singapore-based company, made a significant impact at IDEM 2026, showcasing its comprehensive suite of end-to-end digital dental solutions at the Singapore Pavilion, Booth M48.</p>
<p><img src="/academy/c11c610285efb86ea03dad74.webp" alt="BrightArk at the IDEM 2026 exhibition" width="1920" height="1080" /></p>
<p>Throughout the exhibition, the BrightArk booth was a hub of activity, drawing intense interest from dental professionals and distributors across Singapore, Indonesia, Thailand, Australia, and China. Attendees were particularly drawn to the "closed-loop" nature of the workflow, with many returning multiple times to experience the hardware and AI integration firsthand.</p>
<p><img src="/academy/09d618d91340c079f2edbffd.webp" alt="BrightArk exhibition booth at IDEM 2026" width="4032" height="3024" /></p>
<p><img src="/academy/1ed17f3c3a928e8864854288.webp" alt="Visitors at the BrightArk exhibition booth" width="4032" height="3024" /></p>
<p>The showcase centered on BrightArk’s flagship ecosystem, designed to improve clinical precision while remaining accessible to the mid-market:</p>
<p><img src="/academy/9a7de31ead388637d64b367c.webp" alt="BrightArk dental devices on display" width="4032" height="3024" /></p>
<ul>
<li>
<strong>BrightArk iScan:</strong> An ultra-lightweight, calibration-free intraoral scanner that delivers full-arch scans in under 90 seconds.</li>
<li>
<strong>BrightArk iAlign &amp; iTracker:</strong> <strong>iTracker</strong> AI system for remote weekly monitoring.</li>
<li>
<strong>BrightArk iDesign:</strong> An advanced AI platform that streamlines diagnostics, including CBCT root fusing and automated treatment simulations.</li>
<li>
<strong>BrightArk iShade:</strong> A digital shade detector using spectrophotometer technology to achieve 92.5% matching accuracy.</li>
</ul>
<p>The company also displayed its expanding range of <strong>prosthetics</strong>, including crowns and veneers, rounding out a total digital solution for modern clinics.</p>
<p><img src="/academy/b2b6ca9d5024e5049c5b6a55.webp" alt="BrightArk dental devices and materials on display" width="4032" height="3024" /></p>
<p>"BrightArk develops and commercializes highly effective and affordable digital dental solutions for clinics to deliver joyful experiences for most people," said Simon Cen, Founder and CEO of BrightArk. "We believe that rapid innovations in digital dentistry—including intraoral scanners, AI design tools, and 3D printers—are driving market growth by enhancing precision and efficiency".</p>
<p><img src="/academy/86a3198018e11f6df935b6c1.webp" alt="BrightArk team at the Singapore Pavilion" width="4032" height="3024" /></p>
<p>By bridging the gap between high-end innovation and mid-market affordability, BrightArk continues to advance its mission of bringing "Brighter Smiles for Everyone".</p>
<hr />
<p><strong>About BrightArk</strong> Headquartered in Singapore, BrightArk is a digital dental solutions company specializing in digital dental products. With local support teams across Southeast Asia China and Australia, BrightArk provides a complete digital workflow—from scanning and AI-driven design to advanced aligner therapy and prosthetics.</p>
<hr />
<a href="https://www.thebrightark.com/for-dental-professionals/book-a-demo" target="_blank" rel="noopener noreferrer">Book a Demo</a>', 'published', 3, 'https://www.thebrightark.com/news/brightark-redefines-the-digital-dental-solutions-at-idem-2026') ON CONFLICT ("slug") DO NOTHING;--> statement-breakpoint
INSERT INTO "academy_events" ("title", "description", "event_date", "location", "time_label", "status", "position") VALUES ('iDesign in Action: Real-Case Workflows for Clinical Practice', 'A hands-on training session walking dentists through the iDesign system using actual patient cases — from scan to design to delivery.', '2026-05-22', 'Jakarta, Indonesia', '2.00pm - 3.30 pm (GMT+8)', 'published', 0);
