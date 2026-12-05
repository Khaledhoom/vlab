// ===== In-app user guide (Arabic / English): every section describes a control that exists in this build =====
const GUIDE = [
  { id: 'start', ar: ['البدء السريع', `<ol>
    <li>اختر البورد من أعلى الصفحة: <b>Board 1</b> أو <b>2</b> أو <b>3</b> (لوحات التدريب) أو <b>Board 4</b> (محطة التجارب الحرة). كل بورد مشروع مستقل ويبدأ فارغًا.</li>
    <li>من تبويب <b>العناصر</b> ركّب المكونات على الثقوب.</li>
    <li>من تبويب <b>الأسلاك</b> وصّل بين النقاط.</li>
    <li>من تبويب <b>التغذية</b> شغّل مصدر الطاقة واضبط قيمته.</li>
    <li>وصّل مجسات أجهزة القياس من لوحة <b>أجهزة القياس</b>.</li>
    <li>اضغط <b>▶ تشغيل</b> في الأعلى. تظهر القراءات وتتحدث باستمرار. للإيقاف اضغط <b>إيقاف</b>.</li></ol>
    <p class="gtip">على الجوال: أزرار الشريط السفلي تفتح المكتبة وأجهزة القياس والتشغيل والمزيد.</p>`],
    en: ['Quick start', `<ol><li>Pick a board at the top: Board 1–3 (trainers) or Board 4 (free prototyping station). Each board is an independent project and starts empty.</li><li>Place parts from the <b>Components</b> tab.</li><li>Connect points from the <b>Wires</b> tab.</li><li>Switch on a supply in the <b>Power</b> tab.</li><li>Attach instrument probes in the <b>Instruments</b> panel.</li><li>Press <b>▶ Run</b>. Readings update continuously; press Stop to end.</li></ol><p class="gtip">On a phone the bottom bar opens the library, instruments, run and more.</p>`] },
  { id: 'boards', ar: ['البوردات', `<ul>
    <li><b>Board 1/2/3</b>: لوحات تدريب لها مصادرها الداخلية. يجب تشغيل مفتاح <b>MAINS</b> من تبويب التغذية حتى تعمل مصادرها. النقاط غير المتجاورة لا تتصل إلا بسلك.</li>
    <li><b>Board 4</b>: وحدتان أفقيتان، كل عمود من خمسة ثقوب (a–e أو f–j) عقدة واحدة، والقناة الوسطى تفصل النصفين لتركيب الدوائر المتكاملة. خطوط <b>+</b> و<b>−</b> أعلى وأسفل كل وحدة متصلة بطولها.</li>
    <li>أطراف التغذية في Board 4 (V+ وV− وAUX والأرضي الأخضر) <b>غير موصولة داخليًا</b>: وصّل إليها مصدر الطاولة، ثم وصّلها بخطوط التوزيع بأسلاك. الطرف الأخضر هو مرجع الصفر.</li>
    <li>تحت كل بورد أجهزة الطاولة: مولد إشارات، ومصدر مستمر بقناتين معزولتين، ومصدر متردد معزول.</li>
    <li>تكبير وتصغير: أزرار + و− في زاوية البورد، أو عجلة الفأرة، أو قرص الإصبعين على الجوال. زر الإطار يعيد العرض كاملًا.</li></ul>`],
    en: ['Boards', `<ul><li><b>Boards 1–3</b>: trainers with internal sources; switch <b>MAINS</b> on in the Power tab. Separate points connect only through a wire.</li><li><b>Board 4</b>: two horizontal modules; every 5-hole column (a–e or f–j) is one node, the centre channel separates the halves for DIP ICs, + and − rails run full length.</li><li>Board 4 binding posts (V+, V−, AUX, green ground) are <b>not connected internally</b>: wire the bench supply to them, then jumper to the rails. Green is the 0 V reference.</li><li>Bench instruments sit below every board: function generator, dual isolated DC supply, isolated AC supply.</li><li>Zoom with the + / − buttons, mouse wheel or pinch; the frame button fits the whole board.</li></ul>`] },
  { id: 'parts', ar: ['العناصر: التركيب والتعديل والحذف', `<ul>
    <li><b>تركيب</b>: اضغط عنصرًا من المكتبة، ثم اضغط ثقبًا لكل طرف بالترتيب الظاهر في الشريط العلوي (مثل: الأنود ثم الكاثود). على الكمبيوتر يمكن سحب العنصر إلى البورد مباشرة.</li>
    <li><b>بحث</b>: اكتب في خانة البحث أعلى المكتبة. النجمة ☆ تضيف العنصر إلى المفضلة، وزر ⓘ يعرض صفحة معلوماته وأطرافه.</li>
    <li><b>القيم قبل التركيب</b>: في صفحة العنصر (ⓘ) خانات «المواصفات» قابلة للتعديل؛ غيّرها ثم «ضعه على البورد». تبقى القيم محفوظة لهذا النوع، وزر «استعادة القيم الافتراضية» يعيدها.</li>
    <li><b>تحديد</b>: اضغط العنصر على البورد مرة؛ تظهر خصائصه وقراءاته (الجهد، التيار، القدرة) في «خصائص العنصر».</li>
    <li><b>تغيير القيمة</b>: اكتب القيمة في خانتها ثم Enter. تقبل البادئات: <code>2.2k</code>، <code>470</code>، <code>100n</code>، <code>4.7u</code>، <code>1M</code>.</li>
    <li><b>استبدال العنصر</b>: من قائمة «استبدال بعنصر آخر في المكان نفسه» اختر بديلًا من العائلة نفسها؛ يبقى في الثقوب نفسها وتبقى الأسلاك، وتُحفظ القيمة المشتركة.</li>
    <li><b>تحريك</b>: اسحب جسم العنصر. <b>تدوير</b>: زر «تدوير» أو مفتاح R.</li>
    <li><b>حذف</b>: اضغط العنصر أو السلك فتظهر بجانبه <b style="color:#e5383b">✕ حمراء</b> — اضغطها للحذف. أو زر «حذف» 🗑 في الخصائص أو مفتاح Delete. للتراجع: زر ↶ أو Ctrl+Z.</li>
    <li>إزالة الإضافات الأخرى: ✕ بجانب كل عنصر في «آخر العناصر المستخدمة» (أو «مسح الكل»)، و✕ بجانب كل مشروع في «فتح»، و«إزالة» لكل جهاز قياس مضاف.</li>
    <li><b>تفريغ البورد بالكامل</b> (الزر الأحمر 🗑 في زاوية البورد): يحذف العناصر والأسلاك والتوصيلات ومجسات الأجهزة من البورد الحالي، ويُبقي إعدادات أجهزة القياس والأوسيلسكوب والتغذية والمنضدة كما هي. <b>إعادة ضبط البورد</b> (الزر المجاور ↶): يحذف الشيء نفسه ويعيد كل الإعدادات لوضع المشروع الجديد. كلاهما يطلب تأكيدًا، ويخص البورد الحالي فقط، ويحفظ نسخة في «الإصدارات» قبل التنفيذ، ويمكن التراجع عنه بخطوة واحدة ما دمت على البورد نفسه والصفحة مفتوحة.</li>
    <li><b>كل الأرقام مفتوحة</b>: القيمة الرئيسية تظهر جاهزة للكتابة بعد التركيب مباشرة، وتحت «كل المواصفات (قابلة للتعديل)» تجد بقية أرقام العنصر (القدرة، الحدود، معاملات النموذج).</li>
    <li>المفتاح: حدّده ثم زر «تبديل» في خصائصه لفتحه أو غلقه. زر الضغط (Push button) يوصل طوال ضغطك عليه على البورد.</li>
    <li>العناصر القطبية (المكثف الكيميائي، الدايود، LED، الترانزستور): انتبه لترتيب الأطراف؛ القطبية المعكوسة أو تجاوز الحدود تظهر تنبيهًا.</li></ul>`],
    en: ['Components: place, edit, delete', `<ul><li><b>Place</b>: tap a library part, then tap a socket for each pin in the order shown in the top bar. On desktop you can also drag it onto the board.</li><li><b>Search</b> at the top of the library; ☆ adds a favourite, ⓘ opens the part page with its pins.</li><li><b>Values before placing</b>: the specification fields on the part page (ⓘ) are editable; change them, then “Place on board”. They are remembered for that type; “Restore defaults” resets them.</li><li><b>Select</b>: tap the part once; its properties and readings (V, I, P) appear in the inspector.</li><li><b>Change value</b>: type it and press Enter; prefixes accepted: 2.2k, 470, 100n, 4.7u, 1M.</li><li><b>Replace</b>: choose a part of the same family from “Replace with another part in place”; sockets, wires and the shared value are kept.</li><li><b>Move</b>: drag the body. <b>Rotate</b>: button or R.</li><li><b>Delete</b>: tap a part or wire and press the red ✕ beside it, the Delete button, or the Delete key. Undo with ↶ or Ctrl+Z.</li><li>Other additions: ✕ on each “Recently used” item (or Clear all), ✕ beside each project in Open, Remove on each added instrument.</li><li><b>Clear Entire Board</b> (red 🗑 in the board corner): removes parts, wires, connections and instrument probes from the current board and keeps meter, scope, power and bench settings. <b>Reset Board</b> (the ↶ button beside it): removes the same and returns every setting to a new project's defaults. Both ask for confirmation, affect the current board only, save a version first, and can be undone in one step while you stay on that board with the page open.</li><li><b>Every number is open</b>: the main value is ready for typing right after placing; “All specifications (editable)” holds the rest.</li><li>Switch: select it and press “Toggle” in the inspector. A push button conducts while you hold it on the board.</li><li>Polarised parts: mind the pin order; reverse polarity and exceeded ratings raise warnings.</li></ul>`] },
  { id: 'wires', ar: ['الأسلاك', `<ul>
    <li>من تبويب <b>الأسلاك</b> اختر نوع السلك: <b>موز</b> (Banana) لأطراف الربط والأجهزة، و<b>Patch</b>، و<b>قفز</b> (Jumper) لثقوب الشبكة فقط، وسلكي الأرضي والتغذية. واختر الطول (قصير/متوسط/طويل) واللون من الألوان الثمانية.</li>
    <li>اضغط نقطة البداية ثم نقطة النهاية. التوصيل موجود فقط عند طرفي السلك.</li>
    <li>لكل نوع مقاومة وحد تيار حقيقيان؛ تجاوز حد التيار يظهر تنبيهًا.</li>
    <li><b>حذف سلك</b>: اضغط السلك لتحديده ثم «حذف» أو Delete. لإلغاء وضع التوصيل: Esc أو زر ✕ في الشريط العلوي.</li></ul>`],
    en: ['Wires', `<ul><li>In <b>Wires</b> choose the type (banana for posts and instruments, patch, jumper for grid holes only, ground, power), the length and one of eight colours.</li><li>Tap the start point, then the end point. Only the two ends connect.</li><li>Each type has a real resistance and current rating; overload raises a warning.</li><li><b>Delete</b>: tap the wire, then Delete. Cancel wiring with Esc or ✕.</li></ul>`] },
  { id: 'power', ar: ['التغذية', `<ul>
    <li><b>مصدر الطاولة المستمر</b>: قناتان معزولتان CH1 وCH2. شغّل القناة بزر I/O، واضبط الجهد (V set) وحد التيار (I limit). عند بلوغ الحد يعمل بتيار ثابت ويظهر <b>CC</b>. فعّل OCP ليفصل بدلًا من ذلك، وOVP للحماية من الجهد الزائد. <b>يبدأ مطفأً</b>.</li>
    <li><b>مولد الإشارات</b>: الشكل (sine/square/tri/saw/pulse)، التردد، Vpp، الإزاحة، نسبة النبضة، الطور. مقاومة خرجه 50 Ω.</li>
    <li><b>المصدر المتردد المعزول</b>: 0–30 Vrms عند 50 أو 60 Hz، بفيوز 2 A.</li>
    <li><b>لوحات التدريب</b>: شغّل MAINS ثم اضبط مصادر اللوحة من التبويب نفسه.</li>
    <li>إذا شغّلت المحاكاة دون مصدر مشغّل يظهر تنبيه في شريط الحالة أسفل الصفحة.</li></ul>`],
    en: ['Power', `<ul><li><b>Bench DC supply</b>: isolated CH1 and CH2; switch with I/O, set V and I limit; at the limit it runs constant-current (CC). OCP switches off instead; OVP protects against over-voltage. <b>Starts off.</b></li><li><b>Function generator</b>: shape, frequency, Vpp, offset, duty, phase; 50 Ω output.</li><li><b>Isolated AC supply</b>: 0–30 Vrms, 50/60 Hz, 2 A fuse.</li><li><b>Trainers</b>: switch MAINS on, then set the board sources.</li><li>Running with no active source shows a warning in the status bar.</li></ul>`] },
  { id: 'meters', ar: ['الملتيميتر (Fluke 117 وUNI-T UT139A)', `<ol>
    <li>أدر <b>القرص</b> إلى نوع القياس (اضغط على الرمز حول القرص): V⎓ جهد مستمر، V~ جهد متردد، Ω مقاومة، •))) استمرارية، →| دايود، ⊣⊢ سعة، A⎓/A~ تيار.</li>
    <li>اختر منفذ <b>المجس الأحمر</b>: VΩ للجهد والمقاومة، وA (أو mA في UT139A) للتيار. الأسود دائمًا في COM.</li>
    <li>اضغط «المجس الأحمر» ثم اضغط ثقبًا على البورد، ثم «المجس الأسود» وثقبًا آخر.</li>
    <li>اضغط ▶ تشغيل.</li></ol>
    <ul><li><b>الجهد</b>: المجسان على التوازي مع العنصر.</li>
    <li><b>التيار</b>: افتح الدائرة وضع الجهاز <b>على التوالي</b>؛ القياس بمنفذ A على التوازي مع مصدر يصهر الفيوز كما في الجهاز الحقيقي.</li>
    <li><b>المقاومة والاستمرارية والدايود والسعة</b>: على عنصر غير مغذّى.</li>
    <li>HOLD يثبت القراءة. في UT139A زر SELECT يبدّل الوظيفة داخل الموضع نفسه.</li>
    <li>رسائل الشاشة الصغيرة تخبرك بما ينقص: «الجهاز مطفأ — أدر القرص»، «وصّل المجسين»، «اضغط تشغيل»، «ضع المجس الأحمر في منفذ A».</li></ul>`],
    en: ['Multimeters (Fluke 117, UNI-T UT139A)', `<ol><li>Turn the <b>dial</b> (tap a symbol around it): V⎓, V~, Ω, continuity, diode, capacitance, A⎓/A~.</li><li>Pick the red-lead jack: VΩ for voltage/resistance, A (or mA on the UT139A) for current; black stays in COM.</li><li>Press “Red probe” and tap a socket, then “Black probe” and another.</li><li>Press ▶ Run.</li></ol><ul><li>Voltage: in parallel. Current: break the circuit and put the meter <b>in series</b> — across a source in the A jack blows the fuse, as on the real meter.</li><li>Resistance, continuity, diode, capacitance: on an unpowered part.</li><li>HOLD freezes the reading; SELECT on the UT139A changes function within a dial position.</li><li>The small display text tells you what is missing: meter off, connect probes, press Run, red lead in the A jack.</li></ul>`] },
  { id: 'scope', ar: ['الأوسيلسكوب TDS 2002B', `<ul>
    <li>في بطاقة الأوسيلسكوب: لكل قناة زر «الطرف» وزر «مشبك الأرضي»؛ اضغط الزر ثم ثقبًا على البورد. مشبكا القناتين متصلان بهيكل الجهاز، فضعهما على نقطة واحدة.</li>
    <li>زر <b>AUTOSET</b> يضبط التدريج تلقائيًا. أزرار − و+ تغيّر VOLTS/DIV وSEC/DIV، و▲▼ تحرك الموجة، وLEVEL ومستوى 50% للإطلاق.</li>
    <li>زر <b>⤢ الجهاز كاملًا</b> يفتح اللوحة الأمامية: الأقراص تُدار بالسحب للأعلى/اليمين، أو بعجلة الفأرة، أو بنقرة على نصف القرص الأيسر (−) أو الأيمن (+).</li>
    <li>أزرار القوائم (CH1، CH2، MATH، MEASURE، CURSOR، ACQUIRE، DISPLAY، TRIG MENU) تعرض خياراتها في عمود الشاشة؛ اضغط الزر الرمادي المقابل لكل خيار لتغييره.</li>
    <li>MEASURE: خمس خانات؛ اضغط خانة ثم اختر المصدر والنوع (Freq، Period، Mean، Pk-Pk، Cyc RMS، Min، Max، Rise، Fall، Pos/Neg Width).</li>
    <li>CURSOR: اختر Amplitude أو Time؛ تحرك المؤشرين بقرصي POSITION أو بسحبهما على الشاشة.</li>
    <li>MATH: CH1+CH2، CH1−CH2، FFT. DISPLAY: خطوط/نقاط، استمرارية العرض، وضع XY. ACQUIRE: متوسط 4–128.</li>
    <li>SINGLE SEQ يلتقط مرة واحدة ثم يتوقف، RUN/STOP يجمّد الشاشة، FORCE TRIG يجبر الالتقاط، DEFAULT SETUP يعيد الإعدادات.</li>
    <li>المجس 10X (الافتراضي) يحمّل الدائرة بـ 10 MΩ، و1X بـ 1 MΩ — يغيّر من قائمة CH.</li>
    <li>حفظ صورة الشاشة أو بيانات CSV من الأزرار.</li></ul>`],
    en: ['Oscilloscope TDS 2002B', `<ul><li>On the scope card each channel has “Tip” and “Ground clip”: press, then tap a socket. Both clips share the chassis — put them on one point.</li><li><b>AUTOSET</b> scales automatically; − / + change VOLTS/DIV and SEC/DIV, ▲▼ move the trace, LEVEL and 50% set the trigger.</li><li><b>⤢ Full instrument</b> opens the front panel: drag knobs up/right, use the wheel, or tap the left (−) / right (+) half.</li><li>Menu buttons show options in the screen column; press the grey bezel button beside an option to change it.</li><li>MEASURE: five slots, each with source and type. CURSOR: amplitude or time, moved by the POSITION knobs or by dragging.</li><li>MATH: CH1+CH2, CH1−CH2, FFT. DISPLAY: vectors/dots, persistence, XY. ACQUIRE: average 4–128.</li><li>SINGLE SEQ, RUN/STOP, FORCE TRIG, DEFAULT SETUP.</li><li>10X probe (default) loads the circuit with 10 MΩ, 1X with 1 MΩ.</li><li>Save the screen image or CSV data.</li></ul>`] },
  { id: 'more', ar: ['أجهزة إضافية ومركز التحليل', `<ul>
    <li>«إضافة جهاز قياس آخر» أسفل لوحة الأجهزة: فولتميتر وأميتر تماثليان، جلفانومتر، فولتميتر/أميتر/أوميتر رقمي، واتميتر، عداد تردد، مقياس LCR، أميتر كلّاب، ميجر، مقياس تتابع الأطوار، ومجس منطقي ومحلل منطقي. لكل جهاز ملاحظة طريقة توصيله.</li>
    <li><b>مركز التحليل</b> (من قائمة «ملف»): نقطة التشغيل DC، مسح جهد DC، استجابة ترددية AC (بود)، تحليل زمني، ومنحنيات خصائص العناصر. اختر نقطة القياس والمرجع بالضغط على البورد، ثم «تشغيل التحليل». النتائج قابلة للتصدير CSV.</li></ul>`],
    en: ['More instruments and the analysis centre', `<ul><li>“Add another instrument”: analog voltmeter/ammeter, galvanometer, digital V/A/Ω, wattmeter, frequency counter, LCR meter, clamp meter, megger, phase-sequence meter, logic probe/analyser — each with its connection note.</li><li><b>Analysis centre</b> (File menu): DC operating point, DC sweep, AC (Bode) response, transient, device curves. Pick the measure point and reference on the board, then run; export CSV.</li></ul>`] },
  { id: 'check', ar: ['مرشد الأخطاء (الأخطاء والحلول)', `<ul>
    <li>البرنامج يفحص دائرتك باستمرار. عند أي خطأ يظهر في <b>شريط الحالة</b> أسفل الصفحة عدد الأخطاء ⛔ والتنبيهات ⚠، ويظهر إشعار عند ظهور خطأ جديد، ويتوهج العنصر المخطئ بالأحمر على البورد.</li>
    <li>اضغط الشريط، أو زر <b>فحص الدائرة</b> ✓ في الأعلى، لتفتح <b>مرشد الأخطاء</b>: لكل مشكلة <b>السبب</b>، و<b>الحلول المقترحة</b> بخطوات، وزر «أرني على البورد».</li>
    <li>أمثلة لما يكتشفه: لا يوجد مصدر مشغّل، قصر على المصدر، مصدر غير موصول، طرف عنصر حر، طرفا العنصر في نفس العمود، LED بلا مقاومة (ويحسب لك قيمة المقاومة المناسبة)، LED أو مكثف كيميائي معكوس، تجاوز القدرة أو التيار أو الجهد أو الحرارة، ترانزستور بلا مقاومة قاعدة، فيوز منصهر، المصدر في حد التيار أو فصل بالحماية، سلك أرفع من التيار.</li>
    <li>أخطاء أجهزة القياس: القرص على OFF، مجس غير موصول، المجسان على نفس النقطة، المجس الأحمر في منفذ التيار أثناء قياس الجهد، الأميتر على التوازي مع المصدر، قياس المقاومة والدائرة مغذّاة، مشبكا أرضي الأوسيلسكوب على نقطتين مختلفتين.</li>
    <li>إن حدث خطأ غير متوقع في البرنامج نفسه يظهر إشعار بما تجربه: تراجع، أو إعادة تشغيل المحاكاة، أو إعادة تحميل الصفحة (العمل محفوظ)، أو إرسال تذكرة.</li></ul>`],
    en: ['Circuit doctor (errors and fixes)', `<ul><li>Your circuit is checked continuously. Errors ⛔ and warnings ⚠ are counted in the status bar, a notice appears for each new error, and the faulty part glows red.</li><li>Tap the bar or <b>Check circuit</b> ✓ to open the <b>Circuit doctor</b>: each problem has its cause, step-by-step fixes and a “Show me on the board” button.</li><li>It finds: no source, shorted source, unwired source, floating pins, both pins on one node, LED without resistor (with the resistor value worked out), reversed LED or electrolytic, power/current/voltage/temperature over rating, missing base resistor, blown fuse, supply in current limit or tripped, overloaded wire.</li><li>Instrument mistakes: dial on OFF, missing probe, probes on one node, red lead in the current jack while measuring volts, ammeter across the source, ohms on a powered circuit, scope ground clips on two nodes.</li><li>An unexpected program error shows what to try: undo, restart the simulation, reload (work is saved) or send a ticket.</li></ul>`] },
  { id: 'files', ar: ['المشاريع والملفات', `<ul>
    <li>الحفظ تلقائي لكل بورد. من قائمة <b>ملف</b>: مشروع جديد، فتح، الإصدارات السابقة (استرجاع)، تصدير المشروع واستيراده (ملف .vlab.json)، وتفريغ البورد بالكامل أو إعادة ضبطه (متاحان أيضًا في زاوية البورد).</li>
    <li><b>تصدير Netlist SPICE</b>: ملف .cir يُفتح في ngspice أو LTspice للتحقق المستقل من نتائج المعمل.</li>
    <li><b>التقرير</b>: صورة الدائرة والعناصر والقياسات والتنبيهات، مع خانات قابلة للكتابة لاسم التجربة والاستنتاج.</li>
    <li>إذا لم يُتح التنزيل في نافذة العرض تظهر البيانات في مربع نسخ.</li></ul>`],
    en: ['Projects and files', `<ul><li>Each board autosaves. File menu: new, open, versions (restore), export/import (.vlab.json), reset board.</li><li><b>Export SPICE netlist</b>: a .cir file for ngspice or LTspice to verify the lab’s results independently.</li><li><b>Report</b>: circuit picture, parts, readings and warnings, with editable title and conclusion.</li><li>Where downloads are blocked, data is shown in a copy box.</li></ul>`] },
  { id: 'account', ar: ['الحساب والدخول (على موقع المشروع)', `<ul>
    <li><b>الدخول</b>: بالبريد الجامعي (رقمك@tvtc.edu.sa) وكلمة المرور. أول مرة: «إنشاء حساب جديد» ثم افتح رابط التفعيل الذي يصل إلى بريدك خلال 24 ساعة.</li>
    <li><b>نسيت كلمة المرور؟</b> من صفحة الدخول: يصلك رابط صالح 30 دقيقة لمرة واحدة؛ بعد تعيين كلمة جديدة تنتهي جلساتك القديمة.</li>
    <li><b>حسابي</b> (زر في الأعلى): تغيير كلمة المرور، تسجيل الخروج، أو الخروج من جميع الأجهزة. تنتهي الجلسة تلقائيًا بعد خمول، وعملك محفوظ.</li>
    <li><b>مشاريعك</b> تُحفظ في حسابك أيضًا، فتجدها عند الدخول من جهاز آخر.</li>
    <li><b>المالكون</b>: «لوحة المالكين» لإدارة المستخدمين والجلسات والسجلات والإعدادات والنسخ الاحتياطي.</li></ul>`],
    en: ['Account and sign-in (project website)', `<ul><li><b>Sign in</b> with your college e-mail (ID@tvtc.edu.sa) and password. First time: “Create a new account”, then open the activation link sent to your mailbox within 24 hours.</li><li><b>Forgot password?</b> on the sign-in page sends a 30-minute single-use link; setting a new password ends your old sessions.</li><li><b>My account</b> (top button): change password, sign out, or sign out of all devices. Sessions end after inactivity; your work is saved.</li><li><b>Your projects</b> are also kept in your account and appear when you sign in on another device.</li><li><b>Owners</b>: the owners' dashboard manages users, sessions, logs, settings and backups.</li></ul>`] },
  { id: 'help', ar: ['التجارب والمتدرب الآلي والدعم', `<ul>
    <li>تبويب <b>التجارب</b>: أدلة تجارب بخطوات وقوانين.</li>
    <li><b>المتدرب الآلي</b> (الزر العائم): يشرح البرنامج والدوائر، ويقرأ دائرتك وقراءاتها عند موافقتك، ولا يعدّل الدائرة بنفسه.</li>
    <li><b>الدعم والشكاوى</b>: أرسل تذكرة برقم متابعة؛ لا يرى التذكرة إلا صاحبها والمشرف.</li></ul>`],
    en: ['Experiments, AI Engineering Assistant, support', `<ul><li><b>Experiments</b> tab: guided experiments with steps and formulas.</li><li><b>AI Engineering Assistant</b> (floating button): explains the program and circuits, reads your circuit with consent, never edits it.</li><li><b>Support</b>: submit a ticket with a tracking number; only you and the supervisor see it.</li></ul>`] },
  { id: 'keys', ar: ['اختصارات لوحة المفاتيح', `<table class="st"><tr><td>مسافة</td><td>تشغيل / إيقاف</td></tr><tr><td>R</td><td>تدوير العنصر المحدد</td></tr><tr><td>Delete</td><td>حذف المحدد</td></tr><tr><td>Esc</td><td>إلغاء الوضع الحالي / إغلاق النافذة</td></tr><tr><td>Ctrl+Z / Ctrl+Y</td><td>تراجع / إعادة</td></tr><tr><td>Ctrl+S</td><td>حفظ فوري</td></tr></table>`],
    en: ['Keyboard shortcuts', `<table class="st"><tr><td>Space</td><td>Run / stop</td></tr><tr><td>R</td><td>Rotate selection</td></tr><tr><td>Delete</td><td>Delete selection</td></tr><tr><td>Esc</td><td>Cancel mode / close dialog</td></tr><tr><td>Ctrl+Z / Ctrl+Y</td><td>Undo / redo</td></tr><tr><td>Ctrl+S</td><td>Save now</td></tr></table>`] },
  { id: 'trouble', ar: ['حل المشكلات', `<table class="st">
    <tr><th>المشكلة</th><th>الحل</th></tr>
    <tr><td>لا تظهر أرقام على الملتيميتر</td><td>أدر القرص عن OFF، وصّل المجسين (الأحمر والأسود)، شغّل مصدر التغذية، اضغط ▶ تشغيل.</td></tr>
    <tr><td>القراءة 0 دائمًا</td><td>تأكد أن الدائرة مغلقة: كل طرف موصول، والمصدر موصول بطرفيه. في Board 4 أطراف التغذية لا تتصل بالخطوط إلا بسلك.</td></tr>
    <tr><td>قياس التيار لا يعمل</td><td>القرص على A، والمجس الأحمر في منفذ A، والجهاز على التوالي. إن ظهر OL فالفيوز منصهر — افصل وأعد التوصيل.</td></tr>
    <tr><td>لا موجة على الأوسيلسكوب</td><td>وصّل الطرف ومشبك الأرضي، شغّل مولد الإشارات، ثم AUTOSET.</td></tr>
    <tr><td>الموجة تتحرك</td><td>اضبط LEVEL أو اضغط SET TO 50%، واختر مصدر الإطلاق الصحيح.</td></tr>
    <tr><td>«تعذّر التقارب»</td><td>ابحث عن قصر مباشر على مصدر أو قيم غير منطقية (0 Ω، سعات ضخمة جدًا).</td></tr></table>`],
    en: ['Troubleshooting', `<table class="st"><tr><th>Problem</th><th>Fix</th></tr><tr><td>No numbers on the meter</td><td>Turn the dial off OFF, connect both probes, switch a supply on, press ▶ Run.</td></tr><tr><td>Always reads 0</td><td>Close the circuit; on Board 4 the posts reach the rails only through a wire.</td></tr><tr><td>Current reads nothing</td><td>Dial on A, red lead in the A jack, meter in series. OL = blown fuse.</td></tr><tr><td>No scope trace</td><td>Connect tip and ground clip, switch the generator on, AUTOSET.</td></tr><tr><td>Trace drifts</td><td>Adjust LEVEL or SET TO 50%, check the trigger source.</td></tr><tr><td>“Did not converge”</td><td>Look for a short across a source or unrealistic values.</td></tr></table>`] },
];
function guide(id) {
  const ar = S.lang === 'ar', k = ar ? 'ar' : 'en';
  modal(ar ? 'دليل الاستخدام' : 'User guide', `<nav class="gnav">${GUIDE.map(g => `<a href="#g-${g.id}" onclick="event.preventDefault();document.getElementById('g-${g.id}').scrollIntoView({behavior:'smooth'})">${g[k][0]}</a>`).join('')}</nav>`
    + GUIDE.map(g => `<section class="gsec" id="g-${g.id}"><h3>${g[k][0]}</h3>${g[k][1]}</section>`).join(''));
  if (id) setTimeout(() => { const e = document.getElementById('g-' + id); if (e) e.scrollIntoView(); }, 50);
}
