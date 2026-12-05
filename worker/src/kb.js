// Maintenance knowledge used by the automatic support reply (server) and by the lab (AI assistant context, offline
// suggestions). Each entry: words that identify the problem, and the fix. admin: true means only the admins can fix
// it, so the ticket goes to them straight away with the explanation. Facts here must match the program; when the
// program changes, change them here (tests in worker/test check the matching).
export const KB = [
  // ---------- multimeters ----------
  { id: 'meter-off', k: ['ملتيميتر', 'الملتيميتر', 'جهاز القياس', 'الجهاز', 'meter', 'multimeter', 'لا يقرأ', 'لا يعطي', 'ما يقرا', 'ما يقيس', 'صفر', '0.000', 'لا شيء', 'فاضي', 'shows nothing', 'no reading', 'reads zero', 'blank'],
    ar: 'إذا كانت شاشة الملتيميتر فارغة أو تعرض 0.000:\n1) أدر القرص من OFF إلى نوع القياس (V⎓ للجهد المستمر، V~ للمتردد، Ω للمقاومة، A للتيار).\n2) وصّل المجسين: اضغط «المجس الأحمر» ثم ثقبًا على البورد، ثم «المجس الأسود» ثم ثقب الأرضي أو الطرف الآخر.\n3) اضغط زر التشغيل (▶) في الأعلى: القراءات تظهر والمحاكاة تعمل فقط.\n4) تأكد أن مصدر التغذية مشغّل وموصول بالدائرة.\nالسطر الصغير تحت الرقم في الجهاز يذكر سبب غياب القراءة.',
    en: 'If the multimeter is blank or shows 0.000:\n1) Turn the dial from OFF to the quantity (V⎓ DC volts, V~ AC, Ω, A).\n2) Connect the probes: “Red probe” then a hole on the board, “Black probe” then ground or the other end.\n3) Press Run (▶) at the top: readings appear only while the simulation runs.\n4) Make sure the supply is on and wired to the circuit.\nThe small line under the number says why there is no reading.' },
  { id: 'meter-dashes', k: ['----', 'شرط', 'خطوط', 'بانتظار', 'waiting', 'dashes'],
    ar: '«----» تعني أن الجهاز ينتظر أول عينة من المحاكاة. انتظر ثانية بعد التشغيل. إن بقيت: أوقف المحاكاة وشغّلها، وتأكد أن المجسين على ثقبين موصولين فعلًا بالدائرة.',
    en: '“----” means the meter is waiting for the first sample. Wait a second after Run. If it stays: stop and run again, and check both probes sit in holes that are really part of the circuit.' },
  { id: 'meter-ol', k: ['OL', 'أو إل', 'overload', 'خارج النطاق', 'out of range'],
    ar: '«OL» تعني أن القيمة أكبر من أعلى نطاق للجهاز، أو أن الدائرة مفتوحة في قياس المقاومة. في المقاومة: افصل التغذية عن العنصر وقِس عليه وحده. في الدايود: OL فوق 2.0 V طبيعية في الاتجاه العكسي. وإذا كان القرص على التيار وظهر OL مع «الفيوز منصهر» فانظر حل الفيوز.',
    en: '“OL” means the value is above the meter’s top range, or the circuit is open on ohms. On ohms: remove power and measure the part alone. On diode test: OL above 2.0 V is normal in reverse. On current with “fuse blown”, see the fuse fix.' },
  { id: 'meter-fuse', k: ['فيوز', 'الفيوز', 'منصهر', 'انصهر', 'احترق الفيوز', 'fuse', 'blown'],
    ar: 'انصهر فيوز منفذ التيار لأن الجهاز وُصل على التوازي (كأنه سلك) أو مرّ تيار أكبر من حد المنفذ (Fluke 117: منفذ A حتى 10A؛ UT139A: منفذ mA حتى 200mA). الحل: اضغط «استبدال الفيوز» أسفل الجهاز، ثم صِل جهاز التيار على التوالي (تفتح الدائرة وتضعه في الفتحة)، واختر المنفذ المناسب للتيار المتوقع.',
    en: 'The current-jack fuse blew because the meter was connected in parallel (like a wire) or the current exceeded the jack limit (Fluke 117 A jack 10 A; UT139A mA jack 200 mA). Fix: press “Replace fuse” under the meter, then put the ammeter in series (open the circuit and insert it), using the jack that suits the expected current.' },
  { id: 'meter-jack', k: ['منفذ', 'المنفذ', 'jack', 'current jack', 'منفذ التيار', 'المجس الأحمر في'],
    ar: 'الرسالة تعني أن المجس الأحمر في منفذ لا يناسب القرص: للجهد والمقاومة ضعه في منفذ VΩ، وللتيار في منفذ A (أو mAµA في UT139A للتيارات الصغيرة). اضغط على المنفذ المطلوب أسفل الجهاز.',
    en: 'The red lead is in a jack that does not match the dial: VΩ for volts and ohms, A (or mAµA on the UT139A for small currents) for current. Press the right jack under the meter.' },
  { id: 'meter-current', k: ['قياس التيار', 'التيار', 'امبير', 'أمبير', 'measure current', 'ammeter', 'current reading'],
    ar: 'لقياس التيار: 1) القرص على A⎓ (أو mA في UT139A). 2) المجس الأحمر في منفذ A أو mAµA. 3) الجهاز يوضع على التوالي: افصل طرف العنصر عن مساره، وصِل المجس الأحمر بجهة المصدر والأسود بطرف العنصر. القياس على التوازي يقصر الدائرة ويحرق الفيوز. للتيارات تحت 200 mA استخدم UT139A على mA لدقة 0.01 mA.',
    en: 'To measure current: 1) dial on A⎓ (or mA on the UT139A); 2) red lead in A or mAµA; 3) the meter goes in series: break the path and put red toward the supply, black toward the part. In parallel it shorts the circuit and blows the fuse. Below 200 mA use the UT139A mA range for 0.01 mA resolution.' },
  { id: 'meter-accuracy', k: ['غير دقيق', 'دقة', 'يختلف', 'فرق بسيط', 'يتغير الرقم', 'يرجف', 'الرقم الأخير', 'accuracy', 'flicker', 'not exact', 'slightly different'],
    ar: 'إذا كانت القراءة تختلف قليلًا عن الحساب أو يتغير رقمها الأخير، فغالبًا «واقعية القياس» مفعّلة (أعلى لوحة أجهزة القياس): تحاكي خطأ الجهاز الحقيقي ضمن دقة الصانع (مثل ±(0.5% + 2) لجهد Fluke 117 المستمر). أطفئها لقراءات دقيقة. وتذكّر أن الجهاز يعرض عددًا محدودًا من الخانات (6000 عدّة لـ Fluke و2000 لـ UT139A).',
    en: 'A reading slightly off the calculation, or a flickering last digit, usually means “Measurement realism” is on (top of the instruments panel): it imitates a real meter within the maker’s accuracy (e.g. ±(0.5 % + 2) on Fluke 117 DC volts). Switch it off for exact readings. Meters also show a limited number of digits (6000 counts Fluke, 2000 UT139A).' },
  // ---------- simulation ----------
  { id: 'sim-run', k: ['المحاكاة لا تعمل', 'لا تشتغل', 'ما تشتغل', 'زر التشغيل', 'تشغيل', 'المحاكاه', 'simulation', 'run', 'does not start', 'not running'],
    ar: 'اضغط زر التشغيل (▶) في الأعلى أو مفتاح المسافة؛ يتحول إلى «إيقاف» والسطر السفلي يكتب «المحاكاة تعمل». إن لم تبدأ: احفظ عملك وأعد تحميل الصفحة. إن ظهر «تعذّر حل الدائرة» فانظر حل عدم التقارب.',
    en: 'Press Run (▶) at the top or the space bar; it turns into Stop and the status line says the simulation runs. If it does not start: save and reload the page. If “circuit could not be solved” appears, see the convergence fix.' },
  { id: 'sim-converge', k: ['تعذر حل الدائرة', 'تقارب', 'عدم تقارب', 'converge', 'convergence', 'could not be solved', 'قصر', 'short circuit'],
    ar: '«تعذّر حل الدائرة» يعني غالبًا: قصر مباشر بين طرفي مصدر (سلك من + إلى الأرضي)، أو مصدرا جهد على التوازي، أو جزء من الدائرة بلا مسار إلى الأرضي. افتح «فحص الدائرة» (أيقونة ✓ في الأعلى): يحدد المشكلة ويقترح الإصلاح ويضيء العنصر المعني على البورد.',
    en: '“Circuit could not be solved” usually means a direct short across a source (wire from + to ground), two voltage sources in parallel, or part of the circuit with no path to ground. Open the Circuit doctor (✓ icon at the top): it names the problem, suggests the fix and highlights the part.' },
  { id: 'sim-slow', k: ['بطيء', 'بطيئة', 'يعلق', 'تعليق', 'ثقيل', 'slow', 'lag', 'freez', 'hang'],
    ar: 'إذا كان المعمل بطيئًا: أغلق التبويبات الأخرى، واستخدم متصفح Chrome أو Edge حديثًا، وقلّل الأجهزة الإضافية المفتوحة، وأوقف المحاكاة أثناء تركيب الدائرة. الدوائر الكبيرة جدًا (مئات العناصر) أبطأ بطبيعتها.',
    en: 'If the lab is slow: close other tabs, use a recent Chrome or Edge, close extra instruments, and stop the simulation while wiring. Very large circuits (hundreds of parts) are naturally slower.' },
  // ---------- parts and board ----------
  { id: 'led-dark', k: ['ليد', 'LED', 'الليد', 'لا يضيء', 'ما يضيء', 'ما ينور', 'لا ينير', 'not light', 'does not light', 'دايود ضوئي'],
    ar: 'الـ LED لا يضيء غالبًا لأحد الأسباب: 1) مقلوب: الطرف الطويل (الأنود +) يجب أن يتجه للمصدر. 2) لا توجد مقاومة أو المقاومة كبيرة جدًا: استخدم نحو 330Ω–1kΩ مع 5–12 V. 3) الدائرة غير مغلقة إلى الأرضي. 4) المحاكاة متوقفة. «فحص الدائرة» يكشف الانعكاس والتيار الزائد.',
    en: 'An LED stays dark usually because: 1) it is reversed — the long lead (anode +) goes toward the supply; 2) no resistor or one far too large — use about 330 Ω–1 kΩ at 5–12 V; 3) the circuit is not closed to ground; 4) the simulation is stopped. The Circuit doctor flags reversal and overcurrent.' },
  { id: 'part-burn', k: ['احترق', 'تحترق', 'يحترق', 'حرارة', 'قدرة', 'تلف', 'burn', 'burnt', 'overheat', 'overcurrent', 'تيار زائد'],
    ar: 'تحذير الاحتراق يعني أن العنصر يتجاوز حده: تيار أكبر من المسموح، أو قدرة أكبر من تحمّل المقاومة (0.25 W للعادية)، أو حرارة وصلة عالية. الحل: زد المقاومة المحددة للتيار، أو اختر مقاومة بقدرة أعلى (2W/5W)، أو خفّض جهد المصدر. «فحص الدائرة» يعرض القيمة والحد لكل عنصر.',
    en: 'A burn warning means the part exceeds its limit: too much current, more power than the resistor rating (0.25 W standard) or a hot junction. Fix: raise the current-limiting resistor, use a higher-power resistor (2 W/5 W), or lower the supply. The Circuit doctor shows the value and the limit for each part.' },
  { id: 'part-place', k: ['تركيب', 'وضع العنصر', 'لا يتركب', 'ما يركب', 'الثقوب', 'ثقب', 'place', 'placing', 'holes', 'cannot place', 'rotate', 'تدوير'],
    ar: 'لتركيب عنصر: اضغط عليه في «المكتبة» ثم اضغط ثقبًا لكل طرف بالترتيب (أو اسحبه إلى البورد). R يدوّر العنصر المحدد، وDelete يحذفه، وEsc يلغي الوضع الحالي. لا يُقبل الطرف إلا على ثقب حقيقي فارغ في البورد.',
    en: 'To place a part: click it in the Library, then click a hole for each lead in order (or drag it onto the board). R rotates the selected part, Delete removes it, Esc cancels. A lead is accepted only on a real free hole.' },
  { id: 'breadboard', k: ['بريدبورد', 'لوحة التجارب', 'الخطوط', 'خط التغذية', 'rails', 'breadboard', 'board 4', 'متصل', 'غير متصل', 'connected'],
    ar: 'في Board 4: كل عمود من 5 ثقوب (a–e أو f–j) متصل داخليًا، والنصفان العلوي والسفلي منفصلان بالقناة الوسطى. الخطوط الطويلة على الأطراف (+ و−) خطوط تغذية؛ صِلها بأطراف التغذية V+ وGND بأسلاك. عنصر طرفاه في العمود نفسه يكون مقصورًا.',
    en: 'On Board 4: each 5-hole column (a–e or f–j) is connected inside; top and bottom halves are separated by the centre channel. The long side rails (+ and −) carry power; wire them to the V+ and GND terminals. A part with both leads in the same column is shorted.' },
  { id: 'wires', k: ['سلك', 'الأسلاك', 'توصيل', 'wire', 'wires', 'jumper', 'لون السلك'],
    ar: 'لرسم سلك: اختر «الأسلاك» ثم اضغط الثقب الأول فالثاني. لون السلك للتنظيم فقط (أحمر للموجب وأسود للأرضي عادة). لحذف سلك: اضغط عليه ثم Delete. السلك بين ثقبين في العمود نفسه لا يضيف شيئًا.',
    en: 'To draw a wire: choose Wires, click the first hole then the second. The colour is only for order (red positive, black ground by habit). To delete: click it, then Delete. A wire inside one column adds nothing.' },
  { id: 'board-clear', k: ['تفريغ البورد', 'إعادة ضبط البورد', 'مسح', 'حذف كل', 'clear', 'reset board', 'undo', 'تراجع'],
    ar: '«تفريغ البورد بالكامل» يحذف العناصر والأسلاك ومجسات الأجهزة ويبقي الإعدادات، و«إعادة ضبط البورد» يعيد كل شيء للوضع الافتراضي. كلاهما يحفظ نسخة قبل التنفيذ: Ctrl+Z يتراجع، والنسخ السابقة في «ملف ← النسخ». كل بورد مستقل عن غيره.',
    en: '“Clear entire board” removes parts, wires and probe leads and keeps settings; “Reset board” returns everything to defaults. Both save a version first: Ctrl+Z undoes, earlier versions are in File → Versions. Each board is independent.' },
  // ---------- power and bench ----------
  { id: 'power-trip', k: ['OVP', 'OCP', 'الحماية', 'فصل المخرج', 'المصدر انطفأ', 'التغذية تفصل', 'protection', 'tripped', 'supply off', 'shut down'],
    ar: 'مصدر المنضدة فصل مخرجه بسبب الحماية: OVP إذا ضُبط الجهد فوق حد OVP، وOCP إذا بلغ التيار حدّه. الحل: صحّح السبب (قصر أو حمل كبير أو حد منخفض)، ثم أطفئ القناة وشغّلها مرة أخرى؛ التشغيل يمسح حالة الفصل. ارفع حد التيار فقط إذا كان الحمل يحتاجه فعلًا.',
    en: 'The bench supply shut its output: OVP if the voltage was set above the OVP limit, OCP if the current reached its limit. Fix the cause (short, heavy load or low limit), then switch the channel off and on — switching on clears the trip. Raise the current limit only if the load really needs it.' },
  { id: 'power-none', k: ['لا يوجد جهد', 'ما في جهد', 'التغذية', 'المصدر', 'مصدر', 'جهد صفر', 'no voltage', 'power supply', 'no power', 'MAINS'],
    ar: 'إذا لم يصل جهد إلى الدائرة: 1) شغّل قناة مصدر المنضدة واضبط جهدها. 2) صِل مخرج المصدر (+ و−) بأطراف التغذية للبورد بأسلاك. 3) في Board 1–3 شغّل مفتاح الشبكة MAINS. 4) تأكد أن الأرضي مشترك بين المصدر والدائرة وأجهزة القياس.',
    en: 'No voltage at the circuit: 1) switch the bench channel on and set its voltage; 2) wire the supply outputs (+ and −) to the board power terminals; 3) on Boards 1–3 switch MAINS on; 4) make sure ground is common to the supply, the circuit and the instruments.' },
  { id: 'generator', k: ['مولد الإشارات', 'مولد', 'إشارة', 'function generator', 'signal generator', 'sine', 'square'],
    ar: 'مولد الإشارات: شغّله (ON)، اختر شكل الموجة والتردد والسعة Vpp والإزاحة، ثم صِل OUT بالدائرة وCOM بالأرضي. مقاومة خرجه 50Ω، فالجهد على حمل صغير أقل من المضبوط.',
    en: 'Function generator: switch it ON, choose waveform, frequency, amplitude (Vpp) and offset, then wire OUT to the circuit and COM to ground. Its output resistance is 50 Ω, so a small load sees less than the setting.' },
  // ---------- oscilloscope ----------
  { id: 'scope-none', k: ['أوسيلسكوب', 'الأوسيلسكوب', 'راسم', 'سكوب', 'oscilloscope', 'scope', 'لا توجد إشارة', 'خط مستقيم', 'no signal', 'flat line', 'no waveform'],
    ar: 'إذا لم تظهر موجة: 1) صِل طرف المجس (tip) بالنقطة ومشبك الأرضي (clip) بالأرضي. 2) شغّل القناة (CH1/CH2). 3) شغّل المحاكاة. 4) اضغط AUTOSET لضبط VOLTS/DIV وSEC/DIV تلقائيًا. 5) إن كانت الموجة تتحرك فاضغط SET TO 50% لضبط مستوى القدح.',
    en: 'No waveform: 1) tip on the point, ground clip on ground; 2) channel (CH1/CH2) on; 3) simulation running; 4) press AUTOSET for VOLTS/DIV and SEC/DIV; 5) if it drifts, press SET TO 50% for the trigger level.' },
  { id: 'scope-ground', k: ['مشبك الأرضي', 'مشبكا', 'ground clip', 'clips', 'القناتين'],
    ar: 'مشبكا الأرضي للقناتين متصلان داخليًا بأرضي الجهاز. وضعهما على نقطتين مختلفتين يقصر ما بينهما. ضع المشبكين على النقطة نفسها (الأرضي)، واستخدم MATH (CH1 − CH2) لقياس جهد عنصر غير موصول بالأرضي.',
    en: 'The two ground clips are joined inside the scope. Putting them on different points shorts what lies between. Put both on the same point (ground) and use MATH (CH1 − CH2) for a part not tied to ground.' },
  // ---------- projects and files ----------
  { id: 'save-lost', k: ['ضاع', 'اختفى', 'المشروع', 'حفظ', 'الحفظ', 'saved', 'lost', 'project', 'disappeared', 'مشاريعي'],
    ar: 'كل بورد يُحفظ تلقائيًا في المتصفح، وعلى موقع المشروع يُحفظ أيضًا في حسابك فيظهر على أي جهاز. لاسترجاع عمل: «ملف ← فتح» لاختيار المشروع، و«ملف ← النسخ» لاستعادة نسخة سابقة. مسح بيانات المتصفح أو التصفح الخفي يحذف النسخة المحلية فقط.',
    en: 'Each board autosaves in the browser, and on the project website also to your account, so it appears on any device. To get work back: File → Open to choose the project, File → Versions for an earlier version. Clearing browser data or private browsing removes the local copy only.' },
  { id: 'import', k: ['استيراد', 'ملف المشروع', 'vlab.json', 'import', 'invalid file', 'ملف غير صالح'],
    ar: 'الاستيراد يقبل ملفات ‎.vlab.json‎ المصدّرة من المعمل فقط، ويرفض العناصر أو الثقوب غير الموجودة والقيم خارج الحدود الهندسية حماية للمعمل. صدّر المشروع من «ملف ← تصدير» ثم استورده على البورد نفسه.',
    en: 'Import accepts .vlab.json files exported by the lab; unknown parts, sockets and out-of-range values are refused to protect the lab. Export from File → Export, then import on the same board.' },
  { id: 'report', k: ['تقرير', 'التقرير', 'pdf', 'طباعة', 'report', 'print', 'تنزيل'],
    ar: 'التقرير من زر «تقرير» في الأعلى: اكتب اسم التجربة والاستنتاج مباشرة في الصفحة، ثم «تنزيل PDF» أو HTML أو «طباعة». النص في ملف PDF محفوظ كصورة، فلا يمكن تحديده؛ استخدم HTML إن احتجت نسخ النص. إن لم يبدأ التنزيل فاسمح بالتنزيلات في المتصفح.',
    en: 'Report button at the top: type the title and conclusion on the page, then Download PDF, HTML or Print. Text in the PDF is an image and cannot be selected; use HTML to copy text. If the download does not start, allow downloads in the browser.' },
  // ---------- experiments and tests ----------
  { id: 'exp-compare', k: ['قارن النتائج', 'النتائج لا تطابق', 'مقارنة', 'التجربة', 'compare results', 'does not match', 'experiment'],
    ar: '«قارن النتائج» يعمل بعد تشغيل المحاكاة على تجربة رُكّبت من المكتبة. القيم النظرية تُحسب من قيم العناصر الحالية، فإن غيّرت قيمة تتغير معها. إن ظهر ✖: تأكد أنك لم تحرك عنصرًا أو مجسًا، أو أعد «تركيب على Board 4». أثناء الاختبار العملي يكون هذا الزر مغلقًا.',
    en: '“Compare results” works after Run on an experiment built from the library. Theory uses the parts’ current values. If ✖ appears, check that no part or probe moved, or press “Build on Board 4” again. It is closed during a practical test.' },
  { id: 'test-rules', k: ['اختبار عملي', 'الاختبار', 'الدرجة', 'درجتي', 'تصحيح', 'practical test', 'score', 'grade', 'graded'],
    ar: 'الاختبار العملي: لكل كمية اكتب القيمة المحسوبة والقيمة التي يقرؤها الجهاز. الحساب صحيح ضمن ±2%، والقراءة ضمن ±3% مع الخانة الأخيرة للجهاز (ومع دقته المنشورة إن كانت واقعية القياس مفعّلة). اكتب الأرقام بالبادئات مثل 6.67m أو 4.7k. تغيير قيمة عنصر بعد البدء يلغي القراءات. «قارن النتائج» والمتدرب الآلي مغلقان حتى التسليم. للاعتراض على درجة اطلب مراجعة المشرف.',
    en: 'Practical test: for each quantity enter the calculated value and what the meter reads. Calculation ±2 %, reading ±3 % plus the meter’s last digit (and its published accuracy when realism is on). Use prefixes such as 6.67m or 4.7k. Changing a part after the start voids the readings. Compare results and the AI assistant are closed until you submit. To dispute a score, ask your supervisor.' },
  // ---------- AI assistant ----------
  { id: 'ai-off', k: ['المتدرب الآلي', 'المساعد', 'الذكاء', 'لا يرد', 'ما يرد', 'assistant', 'ai', 'not answering', 'غير مفعل'],
    ar: 'المتدرب الآلي يحتاج أن تفعّله الإدارة على الخادم. إن ظهر «غير مفعّل» فهو غير متاح حاليًا. إن ظهر «تجاوز حد الأسئلة» فانتظر ساعة (30 سؤالًا في الساعة). وهو مغلق أثناء الاختبار العملي. الأوامر المباشرة مثل «أفرغ البورد» و«احفظ المشروع» تعمل دائمًا.',
    en: 'The AI assistant must be enabled by the admins on the server. “Not configured” means it is unavailable now. “Rate limited” means wait an hour (30 questions per hour). It is closed during a practical test. Direct commands such as “clear the board” or “save the project” always work.' },
  // ---------- account and access ----------
  { id: 'login-fail', k: ['تسجيل الدخول', 'الدخول', 'لا أستطيع الدخول', 'ما اقدر ادخل', 'كلمة المرور غير صحيحة', 'login', 'sign in', 'cannot sign in', 'wrong password'],
    ar: 'الدخول باسم المستخدم الذي أعطتك الإدارة (حروف إنجليزية صغيرة)، أو ببريدك إن أضفته وأكّدته. بعد 5 محاولات خاطئة يُقفل الحساب 15 دقيقة. نسيت كلمة المرور؟ إن كان لك بريد مؤكَّد فاستخدم «نسيت كلمة المرور؟» (رابط صالح 30 دقيقة)، وإلا فاطلب من الإدارة كلمة مرور مؤقتة بتذكرة نوعها «مشكلة تقنية» وعنوانها «نسيت كلمة المرور».',
    en: 'Sign in with the user name the admins gave you (lowercase letters), or with your e-mail once added and confirmed. Five wrong attempts lock the account for 15 minutes. Forgot the password? With a confirmed e-mail use “Forgot password?” (30-minute link); otherwise the admins issue a temporary password.' },
  { id: 'temp-password', k: ['كلمة مؤقتة', 'كلمة مرور جديدة', 'نسيت كلمة', 'نسيت الباسورد', 'نسيت كلمة السر', 'temporary password', 'forgot password', 'reset password', 'no email'], admin: true,
    ar: 'إذا لم يكن لحسابك بريد مؤكَّد فلا يمكن الاستعادة الذاتية: الإدارة تصدر لك كلمة مرور مؤقتة، وتختار عند الدخول كلمة خاصة بك. حُوّل طلبك إلى الإدارة. بعدها أضف بريدك من «حسابي» لتستعيد كلمتك بنفسك مستقبلًا.',
    en: 'Without a confirmed e-mail there is no self-service recovery: the admins issue a temporary password and you choose your own at sign-in. Your request was sent to them. Afterwards add your e-mail in My account to recover it yourself next time.' },
  { id: 'suspended', k: ['موقوف', 'إيقاف حسابي', 'الحساب موقوف', 'suspended', 'account disabled', 'حذف حسابي', 'delete my account', 'تغيير اسم المستخدم', 'change user name'], admin: true,
    ar: 'إيقاف الحساب وإعادة تفعيله وحذفه وتغيير اسم المستخدم من صلاحيات الإدارة فقط. حُوّل طلبك إليها، وستصلك الحالة هنا.',
    en: 'Suspending, re-activating, deleting an account and changing a user name are done by the admins only. Your request was sent to them; you will see its status here.' },
  { id: 'lab-full', k: ['ممتلئ', 'المعمل ممتلئ', 'full', 'lab is full', '60', 'لا يسمح بالدخول'],
    ar: '«المعمل ممتلئ حاليًا» يعني أن عدد المتصلين بلغ الحد (60 افتراضيًا). يُحسب المتصل ما دامت صفحته مفتوحة خلال آخر 5 دقائق. حاول بعد دقائق؛ إغلاق أحدهم صفحته يفتح مكانًا. الإدارة وحدها تغيّر الحد.',
    en: '“The lab is full” means the simultaneous-user limit (60 by default) is reached; a user counts while their page was active in the last 5 minutes. Try again in a few minutes. Only the admins change the limit.' },
  { id: 'session-end', k: ['خرجني', 'انتهت الجلسة', 'يطلب الدخول', 'تسجيل خروج', 'session expired', 'logged out', 'signed out'],
    ar: 'تنتهي الجلسة تلقائيًا بعد مدة خمول (60 دقيقة افتراضيًا)، أو عند تغيير كلمة المرور، أو إذا أنهت الإدارة جلساتك. عملك محفوظ: ادخل مرة أخرى وستجده.',
    en: 'A session ends after inactivity (60 minutes by default), after a password change, or if the admins ended your sessions. Your work is saved: sign in again and it is there.' },
  { id: 'must-change', k: ['اختر كلمة مرورك', 'تغيير كلمة المرور', 'أول دخول', 'first sign-in', 'change password', 'الشروط'],
    ar: 'في أول دخول (أو بعد كلمة مؤقتة من الإدارة) يجب اختيار كلمة مرور خاصة: 10 أحرف على الأقل، فيها حروف وأرقام، ولا تحتوي اسم المستخدم، مع الموافقة على الشروط. بعدها يفتح المعمل. لتغييرها لاحقًا: «حسابي».',
    en: 'At first sign-in (or after a temporary password) choose your own password: at least 10 characters, letters and digits, not containing the user name, and accept the terms. Then the lab opens. To change it later: My account.' },
  { id: 'email', k: ['البريد', 'إيميل', 'ايميل', 'رابط التأكيد', 'تأكيد البريد', 'email', 'e-mail', 'confirmation link', 'verify'],
    ar: 'البريد اختياري: أضفه من «حسابي» فيصلك رابط تأكيد صالح 24 ساعة ولمرة واحدة. لم يصل؟ افحص مجلد الرسائل غير المرغوبة، ثم أعد الإضافة لإرسال رابط جديد. إن ظهر أن البريد غير مهيأ فالإرسال غير مفعّل على الخادم بعد.',
    en: 'E-mail is optional: add it in My account and a confirmation link (24 hours, single use) is sent. Not received? Check spam, then add it again for a new link. If e-mail is not configured, sending is not enabled on the server yet.' },
  { id: 'maintenance', k: ['صيانة', 'وضع الصيانة', 'maintenance', 'الموقع متوقف', 'site down', 'لا يفتح', 'not loading'],
    ar: 'إذا ظهرت صفحة الصيانة فالإدارة تعمل على الموقع؛ حاول لاحقًا. إذا لم يفتح الموقع أصلًا: حدّث الصفحة، وجرّب متصفحًا آخر حديثًا، وتأكد من اتصالك بالإنترنت.',
    en: 'A maintenance page means the admins are working on the site; try later. If the site does not open at all: reload, try another recent browser, and check your connection.' },
  // ---------- needs the admins ----------
  { id: 'wrong-model', k: ['خطأ في المحاكاة', 'نتيجة خاطئة', 'المحاكاة تعطي', 'غير منطقي', 'bug', 'wrong result', 'simulation error', 'خلل'], admin: true,
    ar: 'شكرًا؛ بلاغ عن نتيجة يُشك في صحتها يراجعه فريق المعمل. حُوّلت التذكرة إلى الإدارة مع رقم الإصدار والبورد. يساعدنا أن تصدّر المشروع (ملف ← تصدير) وتذكر القيمة المتوقعة وطريقة حسابها.',
    en: 'Thank you; a result that seems wrong is reviewed by the lab team. The ticket went to the admins with the build and board. It helps to export the project (File → Export) and state the expected value and how you computed it.' },
];
export const KB_DIRECT = ['اقتراح تطوير', 'شكوى عامة', 'Improvement suggestion', 'General complaint'];   // always for people

export function kbNorm(s) {
  return String(s || '').toLowerCase().replace(/[ً-ْـ]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/\s+/g, ' ');
}
const KB_N = KB.map(e => ({ e, k: e.k.map(w => {                // Latin words match whole words only ("ai" is not in "detail")
  const n = kbNorm(w); return /^[a-z0-9.+\-]+$/.test(n) ? new RegExp(`(^|[^a-z0-9])${n.replace(/[.+\-]/g, '\\$&')}($|[^a-z0-9])`) : n;
}) }));
export function kbMatch(text) {                          // → { e, score } for the best entry with two or more hits, or null
  const t = ' ' + kbNorm(text) + ' ';
  let best = null;
  for (const { e, k } of KB_N) {
    const score = k.reduce((a, w) => a + (typeof w === 'string' ? (t.includes(w) ? (w.includes(' ') ? 2 : 1) : 0) : (w.test(t) ? 1 : 0)), 0);
    if (score >= 2 && (!best || score > best.score)) best = { e, score };
  }
  return best;
}
export function kbText(lang = 'ar') {                    // the whole knowledge, for an AI model's instructions
  return KB.map(e => `[${e.id}${e.admin ? ' — admins only' : ''}] ${e[lang]}`).join('\n\n');
}
