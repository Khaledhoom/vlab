# تشغيل الموقع كاملًا على سيرفر Ubuntu (Oracle Cloud المجاني) — للتجربة

الموقع نفسه بكل خصائصه: الحسابات، ولوحة المالكين، والتذاكر، ونتائج الاختبارات، والفيديوهات المحمية.
الكود هو نفسه الذي يعمل على Cloudflare، ويشغّله `worker/node/server.mjs` على Node.js، وقاعدة البيانات ملف SQLite على السيرفر.
مختبر آليًا في `e2e/selfhost.py` ضمن فحوص المشروع.

## المتطلبات

- سيرفر Ubuntu 22.04 أو 24.04 (يعمل على ARM مثل Ampere A1 المجاني، وعلى x86)، فيه 1 GB ذاكرة على الأقل.
- العنوان: نطاق خاص يشير إلى عنوان السيرفر، أو العنوان المجاني الذي يقترحه السكربت تلقائيًا: `<IP بشرطات>.sslip.io`، ويعمل بـ HTTPS دون أي تسجيل.

## الخطوات

### 1) افتح المنفذين 80 و443 في Oracle Cloud
**Networking ← Virtual Cloud Networks ←** شبكة السيرفر **← Security Lists ←** القائمة الافتراضية **← Add Ingress Rules**:
- Source CIDR: `0.0.0.0/0`، IP Protocol: TCP، Destination Port: `80`
- قاعدة ثانية مثلها للمنفذ `443`

الجدار الناري داخل السيرفر يفتحه السكربت نفسه.

### 2) ارفع المشروع إلى السيرفر
من جهازك (أو Cloud Shell):
```bash
scp -i <مفتاح-SSH> vlab-release-source.zip ubuntu@<IP-السيرفر>:~
ssh -i <مفتاح-SSH> ubuntu@<IP-السيرفر>
```

### 3) شغّل التثبيت
على السيرفر:
```bash
sudo apt-get install -y unzip && unzip -o vlab-release-source.zip && cd vlab
sudo ./tools/oracle/install.sh
```
السكربت يسأل عن العنوان (Enter للعنوان المجاني)، ثم عن كلمتي مرور أوليتين للمالكَين `rakan` و`ali`، ويفحصهما بقواعد الموقع نفسها.
**لا تستخدم كلمات المرور المكتوبة في وثيقة المتطلبات RAT 2026، فقد أصبحت مكشوفة.**
في النهاية يطبع رابط الموقع.

### 4) بعد أول دخول
1. ادخل بـ`rakan` أو `ali`، وفعّل «التحقق بخطوتين» من «لوحة المالكين ← أماني».
2. احذف كلمة المرور الأولية من الإعدادات: `sudo nano /etc/vlab/vlab.env`، واحذف سطر `ADMIN_SEED_B64`، ثم `sudo systemctl restart vlab`.
3. أنشئ حسابات المديرين والمتدربين من «لوحة المالكين ← المستخدمون ← إضافة مستخدم».

## التشغيل اليومي

| المطلوب | الأمر |
| --- | --- |
| حالة الموقع | `systemctl status vlab caddy` |
| سجل الموقع | `journalctl -u vlab -n 100` |
| إعادة التشغيل | `sudo systemctl restart vlab` |
| نسخة احتياطية الآن | `sudo systemctl kill -s USR2 vlab` |
| النسخ الاحتياطية | `/var/lib/vlab/backups` (يومية، آخر 14 يومًا) |
| قاعدة البيانات | `/var/lib/vlab/vlab.db` |
| الإعدادات | `/etc/vlab/vlab.env` (بعد التعديل: `sudo systemctl restart vlab`) |
| تحديث الموقع | `cd ~/vlab && git pull && sudo ./tools/oracle/install.sh` (أو ارفع النسخة الجديدة وفكّها ثم شغّل السكربت). يأخذ نسخة احتياطية أولًا، ويحتفظ بالبيانات والإعدادات، وEnter عند سؤال العنوان يُبقيه كما هو |

البريد (Resend) والمتدرب الآلي اختياريان: أزل علامة `#` من أسطرهما في `/etc/vlab/vlab.env`، وأضف المفاتيح، ثم أعد التشغيل.
البريد يحتاج نطاقًا خاصًا يُضاف ويُوثَّق في Resend، ولا يعمل مع عنوان `sslip.io`. دونه يعيد المدير ضبط كلمات المرور من لوحة المالكين.

## الفرق عن Cloudflare

| | هذا السيرفر | Cloudflare (Workers Paid) |
| --- | --- | --- |
| التكلفة | مجاني على Oracle Free Tier | نحو 225 ريالًا في السنة |
| تحديثات النظام والأمان | على مسؤول السيرفر: `sudo apt upgrade` شهريًا على الأقل | تتولاها Cloudflare |
| ضغط الدخول المتزامن | معالج واحد: الدخول الستون في اللحظة نفسها ينتظر بضع ثوانٍ | يتوزع تلقائيًا |
| النسخ الاحتياطية | يومية على السيرفر نفسه؛ انسخها خارجه دوريًا | تتولاها Cloudflare |

عند الانتقال إلى Cloudflare (`docs/DEPLOY_AR.md`) يبدأ الموقع هناك بقاعدة بيانات جديدة، فبيانات التجربة لا تنتقل.

## المساعد الذكي مجانًا عبر FreeLLMAPI (اختياري)
المساعد الذكي ومكتب التذاكر يعملان بمفتاح Anthropic إن وُجد، وإلا بأي بوابة متوافقة مع OpenAI مثل FreeLLMAPI (تجمع الطبقات المجانية لعدة مزوّدين). النماذج المجانية أضعف وحدودها متغيرة، لكنها بلا تكلفة.

على السيرفر (عبر ssh):
```
sudo apt-get install -y docker.io docker-compose-v2 && sudo usermod -aG docker $USER && newgrp docker
curl -fsSL https://freellmapi.co/install.sh | bash        # الطريقة الرسمية؛ تبقى على 127.0.0.1:3001 ولا تُفتح للإنترنت
```
افتح لوحتها من جهازك بنفق ssh (لا تفتح المنفذ 3001 في أوراكل):
```
ssh -L 3001:127.0.0.1:3001 ubuntu@<عنوان السيرفر>      ثم افتح http://localhost:3001
```
أنشئ حساب اللوحة، أضف مفاتيح المزوّدين المجانية من صفحة Keys، وانسخ «المفتاح الموحّد». ثم على السيرفر:
```
sudo tee -a /etc/vlab/vlab.env >/dev/null <<'X'
LLM_BASE_URL=http://127.0.0.1:3001/v1
LLM_API_KEY=ضع-المفتاح-الموحّد-هنا
LLM_MODEL=auto
X
sudo systemctl restart vlab
```
إذا وُضع ANTHROPIC_API_KEY أيضًا فهو المستخدَم. المفتاح يبقى في السيرفر ولا يصل إلى المتصفح.

## صوت المعلّق السعودي للدروس (ElevenLabs)
يعيد صوت فيديوهات الدروس الـ38 بصوت معلّق سعودي طبيعي، من التسجيلات الأصلية، ويضبط الترجمة على الصوت الجديد. النص كله نحو 20 ألف حرف، فيكفيه اشتراك ElevenLabs الأرخص (Starter) لشهر واحد. المفتاح يبقى في السيرفر.

مرة واحدة: `sudo apt-get install -y ffmpeg python3-numpy python3-num2words`

ثم على السيرفر (عبر ssh):
```
cd ~/vlab && git pull
export ELEVEN_API_KEY='مفتاحك من ElevenLabs → Profile → API Keys'
python3 tools/video/revoice.py --sample      # درس قانون أوم فقط (نحو 600 حرف) — اسمعه: site/videos_voice/ohmlaw.mp4
python3 tools/video/revoice.py --all         # كل الدروس
sudo ./tools/oracle/install.sh               # Enter عند سؤال العنوان
```
الصوت: صوت Orion الرجالي الذي اختاره المالكان، يُستنسخ مرة واحدة من tools/video/voice_sample.mp3 (ميزة Instant Voice Cloning ضمن اشتراك Starter) ويُحفظ في حسابك باسم «معلّق المعمل». لصوت آخر: `export ELEVEN_VOICE_ID=...`.
الملفات الناتجة في site/videos_voice/ خارج git، فلا يتعارض `git pull` معها، والبناء يستخدمها بدل الأصلية.
لسماع العينة على جهازك: `scp ubuntu@<عنوان السيرفر>:vlab/site/videos_voice/ohmlaw.mp4 .`
