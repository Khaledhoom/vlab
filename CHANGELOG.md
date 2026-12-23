# Changelog and bug record — سجل التغييرات والأخطاء

Every defect found by tests or review is recorded here with how it was found and how it was fixed.
New bugs are tracked in GitHub Issues; once fixed they are summarised here.

## 2026-12-23 — المتدرب الآلي لا يعلّق، وتحدي الأعطال
- المتدرب الآلي (أصل الإصلاح من نسخة المالك بتاريخ 21 ديسمبر، وراجعناها واختبرناها وأكملناها):
  - الرد يصل كلمة بكلمة (SSE) بدل انتظاره كاملًا، وطلب النموذج المحلي أقصر، ورسائل الخطأ تفرّق بين انتهاء المهلة وتوقف خدمة النموذج.
  - المهلة صارت على الصمت لا على مدة الرد: ما دام النموذج يكتب لا يُقطع الرد مهما كان الخادم بطيئًا.
  - ما وصل من الرد يبقى إن انقطع، والرد الفارغ تظهر له رسالة بدل «يفكّر…» الدائمة، والمتدرب يعرف أن أول الرد قد يتأخر.
  - Caddy لا يضغط مسار /api/ai حتى لا يحجز الكلمات. سياق النموذج 8192 وطلب واحد في كل مرة.
  - جُرّب عبر Caddy الحقيقي ونموذج تجريبي بسرعة خادم المعمل (100 ث قراءة، ثم 2.4 كلمة/ث): وصلت 200 كلمة في 183 ث، وأول كلمة عند 100 ث.
- العرض ثلاثي الأبعاد: جودة أخف تلقائيًا عند غياب كرت الشاشة (من النسخة نفسها).
- تحدي الأعطال (faults.js، والفكرة من نسخة index.html المرسلة في 23 ديسمبر): عطل مخفي في أي تجربة أو في الدائرة المفتوحة، على البوردات الخمسة. أخطاء تلك النسخة التي عولجت:
  - الدائرتان الجاهزتان كانتا تنهاران عند الفتح. الآن كل تجارب المكتبة صالحة للتحدي، وأُضيفت تجربة «حماية دائرة بفيوز».
  - الجواب كان يُحفظ داخل المشروع والمتصفح. الآن يُسجَّل في الخادم ولا يدخل المشروع ولا التصدير ولا التخزين.
  - النتائج لم يكن لها مسار في الخادم. الآن: جدول faults (الترحيل 0006)، وتصحيح وتوقيت في الخادم، وقائمة وCSV للمشرفين، وضمن النسخة الاحتياطية.
  - تدوير القرص كان يُحتسب قياسًا. الآن لا تُحتسب إلا قراءة حقيقية بين نقطتين والمحاكاة تعمل.
  - عطل لا يغيّر أي قراءة لا يُختار أصلًا: كل عطل يُحاكى قبل اعتماده.
- اختبارات جديدة: e2e/faultlab.py، ومتدرب آلي على نموذج بطيء في e2e/selfhost.py، وتحدٍّ كامل عبر الموقع في e2e/smoke.py. ورُفع حد زمن مجموعتي التجارب لأنهما كانتا تُقطعان وهما ناجحتان.

## 2026-12-12 (ليلًا) — مسار التيار المتحرك، والمعمل تطبيقًا يُثبَّت
- زر «مسار التيار» بجانب 3D. أثناء التشغيل تتحرك نقاط صفراء على كل سلك وعنصر باتجاه التيار الاصطلاحي، وسرعتها تتبع شدة التيار، وتتأرجح مع التيار المتردد. القيم من المحاكاة نفسها، ولا يُرسم ما دون 10 µA.
- المعمل صار تطبيقًا يُثبَّت على الجوال والكمبيوتر، بأيقونة VEL ودون شريط المتصفح (ملف التعريف manifest، وعامل خدمة sw.js). لا يُخزَّن أي محتوى خاص، وعند انقطاع الإنترنت تظهر صفحة «لا يوجد اتصال».

## 2026-12-12 (ليلًا) — مولد الإشارة والنبضات GW Instek SFG-1013، وشعار VEL بدل شعار المؤسسة
- مولد الطاولة صار جهاز المعمل GW Instek SFG-1013 بمواصفات الشركة المصنّعة:
  - الإشارات: جيبية ومربعة من 0.1 Hz حتى 3 MHz، ومثلثية حتى 1 MHz.
  - الجهد: حتى 10 Vpp على حمل 50 Ω (20 Vpp دون حمل)، ومقاومة الخرج 50 Ω.
  - الإزاحة ±5 V على 50 Ω، ونسبة النبضة 25–75 % للمربعة، ومخفّض −40 dB، ومخرج TTL.
  - له لوحة أمامية في عمود أجهزة القياس: تشغيل، وأزرار الإشارة، ولوحة أرقام لإدخال التردد، ومقابض AMPL وOFFSET وDUTY. والضغط على الجهاز المرسوم يفتح لوحته.
  - المشاريع القديمة: إشارة النبضة تصير مربعة 0–5 V، وسن المنشار تصير مثلثية.
- إصلاح: على Board 5 كانت خطوة المحاكاة 0.2 ms مهما كان تردد المولد، فتقلّ قراءة المتوسط لإشارة 1 kHz. الخطوة الآن لا تتجاوز 1/40 من دورة المولد.
- حُذف شعار المؤسسة من كل الصفحات، واعتُمد شعار VEL في الرأس والدخول والمالكين والشروط و«عن البرنامج» والتقرير المطبوع. وحُذف الملف assets/tvtc_logo.png.
- اختبار جديد e2e/sfg.py: المولد على البوردات الخمسة من لوحته، وقراءته بملتيميتر Fluke، ومقاومة خرجه 50 Ω.

## 2026-12-12 (ليلًا) — المتدرب الآلي مع النموذج المحلي
- خطأ: «تعذّر الوصول إلى المتدرب الآلي» مع النموذج المحلي. السبب: المعمل يرسل معرفة البرنامج كاملة (نحو 35 ألف حرف، أي أكثر من 10 آلاف رمز)، وسياق النموذج المحلي 4096 رمزًا، فيرفض الطلب.
- الإصلاح: مع النموذج المحلي يرسل المعمل خلاصة لا تتجاوز سدس الحجم (الاستعمال، والبورد الحالي، والعناصر الموجودة عليه، وأسماء التجارب، ومدخل الصيانة المطابق للسؤال)، وآخر أربع رسائل فقط. سياق النموذج صار 8192، والمهلة 180 ثانية، والرد حتى 700 رمز.

## 2026-12-12 (ليلًا) — بيانات دخول جديدة للمالكين من السيرفر
- tools/oracle/owner_reset.sh: كلمة مرور جديدة (واسم مستخدم جديد اختياريًا) لحساب مالك من طرفية السيرفر. يُنهي جلسات الحساب ويسجّل التغيير، ولا يكتب شيئًا في المستودع. له اختبار في worker/test/owner_reset.test.js.

## 2026-12-12 (مساءً) — التجارب تُركَّب على Boards 1–3
- خطأ أبلغ عنه المستخدم: اختيار Board 1 أو 2 أو 3 في صفحة التجربة كان يضبط المصادر وأجهزة القياس فقط ولا يركّب الدائرة، فتبدو التجربة كأنها لا تعمل. والاختبارات الآلية لم تكشف ذلك لأنها كانت تبني على Board 4 وحده.
- الإصلاح: كل تجربة تُركَّب الآن على البورد المختار. كل عنصر في مقابسه، وأسلاك تجمع أطراف كل عقدة، ومصادر المنضدة وطرف الأرضي موصولة، وأجهزة القياس والأوسيلسكوب على عقدها. «قارن النتائج» يعمل على كل البوردات.
- اختبار جديد e2e/boards13.py: يبني كل تجربة على Board 1 و2 و3، ويشغّلها، ويطابق نتائجها بالنظرية، ويجرّب زر «تركيب على البورد المختار» من الصفحة.

## 2026-12-12 — VEL 2026: الهوية، صفحة الدخول، Board 4 من الصورة، مركز وسائط كامل، إعلانات فورية
- الهوية: Copyright © VEL 2026، و«م.» قبل اسمي المالكين، وحُذف مسمى الكلية مع بقاء شعار المؤسسة واسمها. شعار VEL في الرأس وصفحة الدخول و«عن المشروع».
- صفحة الدخول على تصميم المالكين: بطاقة داكنة بإطار ذهبي، وزر متدرج، ومحاذاة يمينية، وخلفية المعمل من التصميم نفسه.
- Board 4 كما في صورة المحطة: أربع شرائح عمودية 64 × (A–E | F–J)، وخمسة أشرطة توزيع عمودية، وشريطان أفقيان، وأطراف أسود/أحمر/أزرق/أخضر. المجموع 3300 نقطة. أسماء الثقوب لم تتغير، والطاولة صارت بجانب البورد. العناصر على البورد تُرسم بشكلها الحقيقي.
- مركز الوسائط: صوت MP3/WAV/M4A، وملفات الجهاز دون رفع، وسرعة، و±10 ث، وملء الشاشة، وقائمة تشغيل مع التالي التلقائي، ورسالة واضحة للمقطع الممنوع تضمينه.
- الإعلانات تصل وحدها كل 30 ث: نغمتان ونطق «إعلان جديد من إدارة المعمل…» مرة واحدة لكل إعلان.
- مقارنة ngspice: 30 حالة (أُضيفت: مقاومة واحدة، توالٍ، توازٍ، RL، موجة كاملة، مضاعف جهد، مسح DC).
- مراجعة نسخة «VEL_2026_POLISHED»: أُخذ منها الصحيح، ورُفضت ثلاثة تعديلات خاطئة (التفاصيل في docs/FINAL_REPORT_VEL2026_AR.md).
- اختبار الخادم الذاتي يبني نفسه بالخادم داخل الحزمة الكاملة.

## 2026-12-10 — المرحلة المجانية من أمر التطوير الشامل
- اسم الكلية بلا «التطبيقية»: «الكلية التقنية بالرياض» / «College of Technology in Riyadh».
- إنشاء حساب من صفحة الدخول بطلب يوافق عليه المالك أو يرفضه، ومفتاح فتح/إغلاق التسجيل، و«تذكّرني» 30 يومًا (لا يشمل المالكين).
- الاختبارات: أنواع أسئلة (اختيار، صح/خطأ، حسابي بنسبة سماح، نظري بكلمات مفتاحية، عملي من فحص التجربة)، ونافذة إتاحة، ومحاولات، وعدّاد وتسليم تلقائي، وتصحيح على الخادم، ونتائج وCSV.
- إدارة المقررات والإعلانات المستهدفة (وقت النشر والانتهاء والأرشفة) ومكتبة الوسائط من لوحة المالكين. جرس تنبيهات للمتدرب.
- «المركز»: مشغّل وسائط عائم/مقسّم (YouTube بلا ملفات تعريف، Vimeo، فيديو مباشر)، والحاسبات الهندسية، و62 مصطلحًا و25 قانونًا، وتجارب المقررات، وصفحة «عن المشروع والمالكين»، وأصوات مع كتم.
- عناصر جديدة: SCR وTRIAC (قدح ومسك) ومرمّز أولوية 8→3. نسخ ولصق العناصر (Ctrl+C / Ctrl+V).
- tools/oracle/local_llm.sh: مساعد محلي مجاني (llama.cpp + Qwen2.5-3B) على السيرفر.
- إصلاح: نداءات بدء/تسليم الاختبار كانت ترسل الجسم في غير موضعه فلا يبدأ الاختبار (كشفه e2e/selfhost.py).
- تقرير البنود: docs/IMPLEMENTATION_REPORT_AR.md. اختبار جديد e2e/hub.py.

## 2026-12-10 — تعليق المالكين على الدروس
- الدروس الـ38 بصوت التعليق الذي أضافه المالكان على المقاطع الأصلية. الترجمة أُعيد توقيتها على صوتهم: كل جملة تبدأ مع أول كلمة منها (تعرّف آلي على الكلام ثم مطابقة الكلمات بالترتيب).
- حُذفت أداة إعادة الصوت الآلية (tools/video) ومسار site/videos_voice، فلم تعد لازمة.

## 2026-12-10 — صوت المعلّق السعودي
- tools/video/revoice.py يعيد صوت الدروس بصوت سعودي طبيعي من ElevenLabs (eleven_multilingual_v2، سرعة 0.9، تتابع النبرة بين الجمل) انطلاقًا من التسجيلات الأصلية في git، ويثبّت الصورة حيث يطول الكلام ويعيد توقيت الترجمة. يُشغَّل على السيرفر بمفتاح المالك، والناتج في site/videos_voice/ (خارج git) ويقدَّم على الأصل في البناء. الشرح في docs/ORACLE_AR.md.
- اختبار متغيرات التجارب ينتظر استقرار نقطة التشغيل قبل الحكم (كان يفشل أحيانًا على جهاز مشغول).

## 2026-12-10 — عرض ثلاثي الأبعاد مرتبط بنفس الدائرة
- زر «3D» على البورد: البورد والمنضدة كما في الرسم المسطح، والعناصر بأجسام حقيقية (مقاومة بألوان قيمتها، مكثف، دايود، LED يضيء بتياره المحاكى، ترانزستور، دائرة متكاملة، وحامل أبيض بقوابس 4 مم على البوردات 1–3 و5) والأسلاك أنابيب مقوّسة بقوابسها.
- لا حالة خاصة بالـ3D: يُبنى من المشروع نفسه، والشاشات والمؤشرات والمفاتيح تُنسخ حيّة من الرسم الذي تحدّثه المحاكاة. الضغط على ثقب في 3D يمرّ بالدالة نفسها في 2D (tapSocket)، فالسلك أو العنصر الذي يُركّب في أحد العرضين هو نفسه في الآخر، ومفاتيح Board 5 تعمل من 3D.
- تدوير وتحريك وتكبير بالماوس واللمس، وزر عودة للمنظر الكامل، ووضع «أداء منخفض»، وحلقة خضراء/حمراء على الثقب المستهدف كما في 2D. three.js يُحمَّل فقط عند فتح 3D (vendor/three.min.js، رخصة MIT).
- اختبار جديد e2e/view3d.py.

## 2026-12-09 — تجارب على البوردات الحقيقية
- عشر تجارب للمنطق الرقمي على Board 5 بكتلها المطبوعة فعلًا: AND/NAND، OR/NOR، NOT، XOR/XNOR، AND الرباعية، دي مورغان، الجامع النصفي، الجامع الكامل، القلاب JK، العداد BCD مع شاشة 7 مقاطع. لكل تجربة: الهدف والنظرية وخطوات توصيل بأسماء المقابس، وزر «ركّب التوصيلات» أو «جهّز البورد وأركّب بيدي»، وزر «افحص بالمحاكاة» يحرّك المفاتيح ومفتاح النبضة ويقرأ المؤشرات من المحاكاة صفًا صفًا.
- «افحص دائرتي» في كل تجربة دوائر: يقارن ما ركّبه المتدرب على أي بورد (1–4) بدائرة التجربة عقدةً بعقدة (لا بمواقع الثقوب)، ويسمّي العنصر الناقص أو الزائد، والطرف المقطوع، والقصر، والطرف غير الموصول بالمصدر، والقيمة المختلفة.
- صفحة الدخول: «أهلاً بك يا مهندس». نافذة «عن البرنامج»: «إعداد المهندسين».
- اختبار جديد e2e/labexp.py.

## 2026-12-09 — الجوال
- فيديوهات الدروس الـ38: صوت جديد أوضح (Piper، صوت «كريم» العربي) بسرعة درس، والأرقام وأسماء القطع (1N4007، BC140، M1) تُنطق صحيحة، ويُثبَّت الإطار حيث يطول الكلام، والترجمة أُعيد توقيتها. تصحيح نص: القدرة في قانون أوم «مئة ملّي واط»، ودرس البوردات يذكر البورد الخامس. الأداة: tools/video/revoice.py.
- المساعد الذكي يعمل أيضًا عبر بوابة متوافقة مع OpenAI مثل FreeLLMAPI (LLM_BASE_URL/LLM_API_KEY/LLM_MODEL) عند غياب مفتاح Anthropic؛ الشرح في docs/ORACLE_AR.md.
- أرجل العناصر تُرسم داخلة في الفتحة: نقطة نحاسية داخل فتحة البريدبورد، وقابس 4 مم داخل حلقة المقبس في البوردات 1–3 و5 (كانت الرجل تمر فوق الفتحة). ظل السلك لا يتجاوز طرفه.
- Board 5: مفاتيح الإدخال ومفتاح MAINS المرسوم لم تكن تستجيب للضغط (كان سحب اللوحة يلتقط الضغطة)، فلا تضيء مؤشرات الإخراج. أُصلح، ومساحة ضغط المفتاح أكبر، ومفتاح MAINS على اللوحة يشغّلها ويبدأ المحاكاة، وتنبيه إن ضُغط مفتاح واللوحة مطفأة، وتنبيه أن مخرج البوابة 5V لا يضيء مصباح 12V.
- البورد يظهر كاملاً بعرض شاشة الجوال من الأعلى (كان مقصوصاً من اليسار)، والتكبير بإصبعين للفتحات.
- محدد البوردات في الجوال يُبقي البورد الحالي ظاهراً عند التمرير.

## 2026-12-09 — exact values on touch screens; installer cannot end without owners
- Every slider now takes an exact value: tap the value beside it and type it ("2k", "1.5M", "250m", "25" for 25 %, Arabic
  digits too). On a phone a slider alone could not reach a value an experiment asks for (seen on the trial server: 2 kHz
  was unreachable). Out-of-range values are refused with the allowed range. New test suite e2e/mobile.py.
- Wiring lights: while connecting, the hole and every hole already joined to it (its strip, and what wires join to it)
  light green; a hole that cannot take the lead lights red and refuses it (a taken breadboard hole — one lead per hole, as
  on a real breadboard — or a jumper on a terminal); a new wire flashes green at both ends. A mouse shows the light
  before the click, a touch screen on the tap.
- Wire ends fit their holes: on the breadboard (Board 4) the end is a pin inside the hole and the wire thin hook-up wire
  (a 4 mm plug used to cover three holes); on Board 5 the plug is the size of its jack. New test suite e2e/wiring.py.
- Installers (Oracle and Cloudflare): pressing Enter at the owners' password prompt now generates a strong password and
  shows it, instead of skipping, which had left a fresh site with no owner able to sign in.

## 2026-12-07 (3) — the full site on an ordinary server (trial on Oracle Cloud's free tier)
- `worker/node/server.mjs` runs the same Worker code on Node.js 22: D1 as an SQLite file, the pages from dist/ with
  byte ranges for the videos, the caller's address from the proxy only, the daily clean-up plus a database backup
  (also on demand with SIGUSR2). `worker/node/d1.mjs` is shared with the tests (each migration applied once).
- `tools/oracle/install.sh`: Node.js, Caddy (HTTPS renewed by itself), firewall, a hardened systemd service and the
  owners' first passwords, on Ubuntu, in one run; running it again updates after a backup. Guide: docs/ORACLE_AR.md.
- New test suite `e2e/selfhost.py` (14 checks) behind an HTTPS proxy that adds Caddy's headers.

## 2026-12-07 (2) — one-command deployment, last review items
- `tools/deploy.sh`: database, tables, pages + backend, owners' first passwords (checked with the site's own rules),
  optional e-mail and own domain, in one run; works on the free workers.dev address. Cost options in docs/DEPLOY_AR.md.
- Board 5: the clock outputs F/2…F/16 now switch on F's falling edge (a ripple divider), never together with F's rising
  edge; Q̅ names sit inside their boxes clear of the bubble; the +5V/GND names no longer sit on the block's edge.
- Fixed: the build left old caption files in dist/videos (the folder is now cleared before copying).

## 2026-12-07 — Board 5, lesson videos, security review fixes
- Board 5: Digital Trainer 33 000 (gates, JK/D flip-flops, up/down counter, 4-bit adder, monoflop, BCD decoder with
  7-segment, LEDs, switches, debounced keys, clock). Only blocks in use enter the circuit; logic uses a coarser step.
  Fixed: flip-flops lost their state when a switch was toggled (outputs were re-evaluated from zero node voltages on the
  first step after the circuit was rebuilt).
- 38 lesson videos with Arabic captions, shown on experiment and tutorial pages for signed-in users only.
- Security review fixes: deleting an account now also removes the name and e-mail from tickets and the sign-in log; the
  audit log stores no e-mail addresses; the sign-in lock is per account and address (5) with an account ceiling (50), so a
  stranger cannot lock an owner out; admins can no longer sign out owners or other admins; 60 projects per account;
  import files over 2 MB refused; Board 5 settings range-checked on import; CSV export guards tab and CR; the video route
  closes during maintenance. Terms §4–5 corrected.
- Fixed: a valid project did not survive the import check unchanged (the default bench lacked the mains field).
- Engineering review fixes: the binary up/down counter now follows the 74191 polarities printed on the board (EN̅, U̅/D,
  RCO̅ a low pulse); the BCD counter counts on the falling edge as marked; a short pulse-key press is no longer lost (sent at
  once and simulated before the next change); fast clocks no longer alias at slow timebases; experiment 10's output fits
  the screen (0.5 V/div); "Measuring capacitance and frequency" runs at 1 kHz inside the Fluke's V~ band; capacitance
  reads in nF and the UT139A µA dial in µA; a reading that rounds to full scale moves to the next range; Fluke frequency
  digits match the meter.
- Interface review fixes: Board 5 jacks no longer crowd each other (LED inputs, monoflop outputs) and the clock marks sit
  on the right blocks; Arabic mode draws schematics left to right (labels beside their parts, "2 V" not "V 2");
  analog experiments are no longer offered on the digital trainer; mixed Arabic/English text in the power panel, report
  and support e-mail reads correctly; Board 5 appears in the welcome, guide and assistant; the board selector scrolls on
  phones; Board 5 switches and pulse keys work from the keyboard; lesson captions are inside the page, so they also load
  when the lab is opened as a local file, and are on by default only in Arabic.

## 2026-12-06 — reviewed changes ported from the v5.2 fork
- Course experiments 1–11 (15 pages, category «تجارب المقرر») with the manual's printed values; values the manual does
  not print are marked as suggested. New parts AA118 (Ge), 1N4735A (6.2 V/1 W Zener), BC140 (with Early voltage VAF).
  Six more library experiments: forward diode, LED, clipper, clamper, CE amplifier, capacitance and frequency.
- BJT model: optional Early effect (VAF), exported to SPICE; parts without VAF solve exactly as before (ngspice 20/20).
- Bench AC supply: 220 V 60 Hz mains outlet for a transformer primary; the circuit doctor flags anything else on it.
- Fixed: SPICE export wrote 1e6 as "1" (trailing zeros stripped before the decimal point); instrument loading is now
  exported. Circuit doctor warned on a pot wired as a rheostat and on 3-pin parts with two pins joined.
- Meters: manual resolution (Fluke 40 MΩ 0.01 MΩ, 10 A 0.01 A; UT139A 600 V 1 V, 10 A 0.01 A); Fluke V~ outside
  45 Hz–1 kHz flagged; realism uses the Fluke 600 Ω and 40 MΩ accuracies. Scope Freq/Period interpolate between
  samples and use falling edges when only one rising edge is on screen.

## 2026-12-05 (12)
- Experiments are built on the board the trainee picks (Board 4: placed automatically; Boards 1–3: bench and meters
  set, circuit built by hand, since their socket connections are unverified). The lab no longer switches boards by itself.
- Learning mode: ammeters are near-ideal, so readings match theory (Ohm's law 10.00 V, 10.00 mA instead of 9.99);
  the mA jack's ≈1 Ω burden applies only with measurement realism on.
- Parts lie flat across the breadboard, each supply rail reached by a jumper; probes sit beside the circuit; the
  board title is no longer under the clear/reset buttons.

## 2026-12-05 (11) — from the trainee's screen recording

### Fixed
- After “Build on Board 4” the bench still showed the previous settings (5.00 V) while the experiment had set 10 V:
  the board, with its bench, is now redrawn when an experiment is built.
- Simulation batches that arrived just after Stop brought live figures back onto the bench and meters of a stopped
  simulation: they are now ignored.
- Experiments were built in the top-left corner, where the probe flags hid the parts: the circuit is centred on
  Board 4, probes on the rails sit next to it, and probes take the lower holes of a column so the leads stay visible.
- Formulas on experiment pages are right-aligned in Arabic (they sat at the far left edge).

## 2026-12-05 (10) — the ten reviewed defects

### Fixed
- Fluke 117 mV position: DC by default; the yellow button gives AC mV, true-rms and dc-coupled as Fluke specifies.
- Fluke 117 current: 6.000 A and 10.00 A ranges; 10–20 A shown with the "30 s max, unspecified" warning; OL above 20 A;
  the fuse blows above 20 A. Experiments that measured tens of milliamps on it now use the UT139A mA range.
- UT139A: 20.00 mV range added; buzzer at ≤ 10 Ω (manual: ≤ 10 Ω sounds, > 150 Ω silent), was 50 Ω.
- Board 2/3: values not legible in the photos (±DC, second AC output, transformer 12 V, 100 mA, "max 0,5A", model
  number 32100) removed from the drawings and marked "unverified" (the simulation keeps them as stated assumptions).
- "Explain it to me" is disabled with a reason without the lab server; the assistant panel says it is unavailable and
  gives the maintenance guide's fix instead of doing nothing.
- Support message no longer mentions "Contributor" access from an old hosting.
- Server: the audit chain cannot fork (unique "prev", retry with jitter) and its check requires one unbroken chain;
  rate limits count in one statement, and sign-in attempts are counted before the password check.
- Low: realism uses Fluke's AC mV, diode and above-500 Hz accuracies; Fluke VoltAlert marked "not simulated".

### Not changed (no clear published figure) — see docs/KNOWN_ISSUES.md

## 2026-12-05 (9) — test-grading fixes; automatic support replies

### Fixed (found by the defect review, confirmed with real runs)
- Practical tests marked an honest reading wrong when the meter's resolution exceeded 3 % (Ohm's law at 1.2 k and
  1.5 k: Fluke A range shows 0.008 / 0.007 A). Readings are now graded ±(3 % + the last digit of the meter showing the
  quantity), plus its published accuracy when realism is on; Ohm's law measures current on the UT139A mA range
  (0.01 mA). New test: copying the display passes in every variant of every metered experiment (384 readings).
- Test answers keep only characters that survive saving (a "×" or "^" used to vanish on reload); "−" accepted.
- About: a stale "report: PDF via print" row removed.

### Added
- Automatic support replies: maintenance guide (worker/src/kb.js, shared by the server and the lab), then the AI model
  with the same guide when a key is set; the trainee confirms or sends it to the admins with a note; suggestions,
  complaints and admin-only problems go to people directly; staff are e-mailed only for tickets that need them;
  undisputed replies count as solved after 7 days. The lab's AI assistant receives the whole guide.

## 2026-12-05 (8) — practical tests, PDF report, measurement realism, security review

### Added
- Graded practical tests (tests.js): own E12 resistor/capacitor values per attempt; the trainee enters calculated and
  measured values; graded ±2 % / ±3 %; "Compare results" and the AI assistant closed while open; part changes after the
  start void the readings. Results with every answer kept in the account (migration 0003_tests.sql, /api/tests,
  /api/tests/mine, /api/staff/tests), shown to supervisors with CSV, in the owners' export and backup, kept anonymised
  when an account is deleted.
- Report as a real PDF file (pdf.js): the report's own content laid out on A4 pages, Arabic shaped by the browser.
- Optional measurement realism (realism.js): errors within the Fluke 117 and UT139A published accuracy, last-digit
  flicker, scope ±3 % gain, 8-bit steps and noise. Off by default.
- docs/SECURITY_REVIEW.md: internal review with the remaining risks.

### Security
- Login, dashboard and terms pages: scripts allowed only by SHA-256 hash (no 'unsafe-inline').
- The lab's ticket CSV now neutralises spreadsheet formulas, like the server exports.

### Found and fixed while testing
- Every experiment was run at both extremes of the test variation: "logicAnd" leaves its theory at the low end (the
  gate output current limit), so its tests keep the page values and grade the readings and calculations at them.
- PDF: values and units printed right-to-left ("kΩ 1") in Arabic reports: Latin-only text is now drawn left to right.

## 2026-12-05 (7) — user names; admin-generated passwords; e-mail optional

### Changed
- Sign-in is by user name (3–32 characters: a–z, 0–9, `. _ -`); a confirmed e-mail also works. Owners are `rakan` and `ali`.
- Self sign-up removed: owners and admins create accounts; the server generates a temporary password (12 characters,
  no look-alike letters) shown once. First sign-in forces an own password and acceptance of the terms; until then
  every API route except the change itself answers 403 and the lab redirects to `/login?change=1`.
- "Temporary password" button in the dashboard: new password, all sessions ended, change forced.
- E-mail is optional: added by the user from "My account" (confirmation link, 24 h) or by the admins (counted as
  confirmed). Recovery by link only for a confirmed e-mail; the reply never reveals whether an account exists.
- ADMIN_SEED entries use `username`. Settings tab reduced to idle time, connection limit and maintenance (the e-mail
  domain policy and the open/closed sign-up switch no longer apply).
- Audit, sign-in log, tickets, exports and backup record the user name.

### Found and fixed while testing
- A signed-in trainee who opened the e-mail confirmation link landed in the lab with no message: the lab now shows
  "your e-mail is confirmed" (found by e2e/smoke.py).

## 2026-12-05 (6) — full review; admin accounts; 60 simultaneous users

### Review
- Every source file syntax-checked; no unreferenced functions or constants; no leftovers of the invitation-link,
  Cloudflare Access, KV or AGPL stages in code or user-facing text.

### Added
- Admin role (مدير): dashboard, users (except owners and other admins), sessions, tickets, content and settings, 2-step;
  cannot grant admin or owner. Owners grant and revoke it.
- ADMIN_SEED Worker secret: first passwords for owners and new admin accounts before e-mail is configured; applied once
  per value, weak entries skipped, audited without passwords, never creates an owner.
- Simultaneous-user limit (default 60, owners' settings 1–1000; owners/admins exempt): checked before and after the
  session is created so a crowd pressing at once can never exceed it; dashboard shows "connected now / limit" and
  alerts at 90 %.
- Load test (e2e/load60.mjs) in the test suite: 60 simultaneous sign-ins with production hashing, 310 concurrent work
  requests, a 70-person rush admits exactly 60.

## 2026-12-05 (5) — RAT 2026 remaining items

### Added
- Experiments library (26): Ohm, series, parallel, series–parallel, voltage and current dividers, Kirchhoff with two
  sources, power, RC, RL, RLC, capacitor charge, half-wave, bridge, capacitor filter, Zener, BJT switch, BJT bias,
  inverting op-amp, 555 astable, AND gate, AC basics, resonance, high-pass filter, LDR sensor, MOSFET motor drive.
  Each builds itself on Board 4 as a new project, shows goal, equipment, parts, diagram, wiring table, steps, theory,
  laws, mistakes and practice questions, and compares simulation with theory. All 26 match within tolerance in the tests.
- Engineering tutorials centre: site usage, the four boards, every library part (with type notes), circuits and
  experiments; search, categories, levels; video only when the owners attach a real one (inline mp4/webm with captions,
  or a link), otherwise the illustrated explanation.
- Content management for owners, in place inside the lab: video links with source/licence, hiding parts and
  experiments, an announcement strip, tutorials of their own. Server-validated, audited, included in backups.
- AI Engineering Assistant: 10-point explanation structure, honesty about simulation state, mains-safety rule, no
  admin actions; direct commands («أفرغ البورد», «احفظ المشروع», run/stop) answered with a button, deleting ones confirm
  first; the assistant sees the open section, the loaded experiment's theory-vs-simulation and circuit-doctor findings.

### Bugs found and fixed
| # | Defect | Found by | Fix |
|---|---|---|---|
| 16 | Experiment parts wired to the first rail holes, giving long crossing leads | Visual check of built experiments | Each rail lead uses the rail hole nearest its part |
| 17 | Site CSP would have blocked owner-attached videos from another https host | Review of the content feature | `media-src 'self' https:` added and asserted in the backend test |

## 2026-12-05 (4) — RAT 2026 phase 2: accounts and owners' dashboard

### Added
- Own accounts system on Cloudflare Worker + D1 (replaces Cloudflare Access): login page (logo, show/hide password,
  Arabic/English), sign-up with college e-mail policy + 24 h single-use activation link, password recovery (30 min,
  single use, no account disclosure, ends sessions), sessions (__Host- cookie, HttpOnly/Secure/SameSite=Strict, new id
  per sign-in, configurable idle timeout, sign-out everywhere), lockout and rate limits, sign-in log.
- Owners seeded at first deployment without passwords (set by recovery link); protected from suspension, demotion and
  deletion; TOTP two-step verification.
- Owners' dashboard: overview and alerts, users (add by invitation, suspend, re-activate, edit, roles, end sessions,
  delete with retention), active sessions, sign-in log, append-only hash-chained audit log with integrity check,
  tickets, project review, program errors, settings and maintenance mode, JSON backup, CSV export.
- Lab: account menu, projects kept on the server and restored on any device, automatic error reports.
- Terms of use and privacy page. Daily clean-up job. Deploy applies D1 migrations first.

### Bugs found and fixed
| # | Defect | Found by | Fix |
|---|---|---|---|
| 14 | Rejected sign-up attempts counted toward the 5-per-hour limit | Backend test | Request validated before it is counted |
| 15 | Hidden anti-spam field placed at left:-9999px made right-to-left pages 10,000 px wide on phones | Visual check of the mobile sign-up page | Field hidden by clipping; overflow check added to the browser test |

## 2026-12-05 (3) — owners' requirements document (RAT 2026), first part

### Changed
- Ownership: **Copyright © RAKAN 2026 — All Rights Reserved.** (footer, About, reports, LICENSE); owners راكان بن علي معيدي
  and علي بن خالد حُمدي. The AGPL-3.0 notice is withdrawn for new versions; THIRD_PARTY.md lists every outside component.
- Official TVTC logo as supplied (margins cropped only) in the header, About and reports, with a non-endorsement note.
- Assistant named «المتدرب الآلي – AI Engineering Assistant».
- Two separate board actions, both with confirmation, a saved version first and one-step undo:
  «تفريغ البورد بالكامل – Clear Entire Board» (keeps instrument, power and bench settings) and
  «إعادة ضبط البورد – Reset Board» (everything back to defaults).
- Bug reports go through tickets (build, board and last error attached) instead of public GitHub issues.

## 2026-12-05 (2)

### Changed
- Entry restricted to college accounts: Cloudflare Access (one-time code) in front of the site; the Worker verifies the
  signed Access token on every request and accepts only `<number>@tvtc.edu.sa`. Invitation links removed.
- Supervisors by account (446223482@tvtc.edu.sa, 446248065@tvtc.edu.sa) — no shared password; the audit log names who acted.
- Tickets belong to the verified address; each trainee sees only their own.
- AI assistant renamed «المتدرب الآلي / AI Trainee»; TVTC emblem added from the owner's file; owner shown as «الادمن».
- Public GitHub Pages copy withdrawn (it bypassed the college-only rule).

### Added
- «تنظيف البورد / Clear board» button in the board corner: full clean of the current board only (parts, wires,
  probes, instrument settings, power and bench back to default), with a list of what will be removed and one-step undo.
  Replaces the partial «Reset board» that left power and instrument settings behind.

### Bugs found and fixed
| # | Defect | Found by | Fix |
|---|---|---|---|
| 12 | An English text with an apostrophe inside a single-quoted string broke the whole page | Browser check before release | Text reworded; the page is loaded with an error listener before every release |
| 13 | A rejected (invalid) ticket used up one of the five tickets allowed per hour | Backend test | Request is validated before it is counted |

## 2026-12-05

### Bugs found and fixed — أخطاء اكتُشفت وأُصلحت
| # | Defect | Found by | Fix |
|---|---|---|---|
| 1 | DC operating-point analysis accepted a false solution for LEDs/high-N diodes (junction limiting active at "convergence") — e.g. LED circuit gave V = 9 V instead of 1.861 V | Cross-validation with ngspice | SPICE-style non-convergence flag: no convergence while any junction voltage was limited (`engine.js`) |
| 2 | Multimeter probe connections were lost when a saved project was reopened | Import/round-trip test | Default-filling kept `null` defaults over saved strings; now unset leads accept a value that is then validated |
| 3 | An imported part with an invalid id was accepted as id `"undefined"` | Hostile-import test | Id check accepts strings only |
| 4 | Imported projects could carry pins off the board and out-of-range values (negative R, IS = 0, absurd bench settings) | External review (v0.5.1) | Every pin/wire/probe must be a real socket of that board; engineering limits for every parameter; instrument settings forced to real values |
| 5 | Ammeter showed "fuse blown" when no current sample had arrived yet | External review (v0.5.1) | Shows "waiting for a sample"; OL only when the fuse is recorded as blown |
| 6 | Ohms computed from a missing test-current sample | External review (v0.5.1) | Waits for the sample |
| 7 | Diode test showed 4 decimals (0.6200 V); Fluke 117 resolution is 1 mV | Instrument unit test | Diode test reads in 1 mV steps |
| 8 | Reversed LED above its 5 V reverse rating was reported only as "dark" | Fault-injection test | Separate error for reverse breakdown |
| 9 | Scope ground clips on two nodes were hidden by the chassis link in the net model | Fault-injection test | Doctor uses its own net model without the chassis link |
| 10 | A stray edit swallowed a statement in the bench validation (syntax error) | Browser test suite before release | Fixed before publishing; every release now runs the full suite |
| 11 | Floating bridge rectifier: ngspice reported a singular matrix where the lab solved it | Cross-validation | Test deck references the floating side (ngspice limitation, lab behaviour correct) |

### Added
Circuit doctor (live causes and fixes), import/load validation, instrument unit tests, fault-injection tests,
private invitation-only site with tickets and supervisor log, unified test runner and report, AGPL-3.0 licence.
