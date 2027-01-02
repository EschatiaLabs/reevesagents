# دليل ReevesAgents للمستخدمين

[English](GUIDE.md) · [Deutsch](GUIDE.de.md) · [Français](GUIDE.fr.md) · [Español](GUIDE.es.md) · [Português](GUIDE.pt.md) · [Italiano](GUIDE.it.md) · [Türkçe](GUIDE.tr.md) · [Русский](GUIDE.ru.md) · [简体中文](GUIDE.zh-Hans.md) · **العربية**

يأخذك هذا الدليل من التثبيت الأول إلى اللحظة التي يتولى فيها وكيل واحد تشغيل الباقي نيابة عنك. أما حين تريد كل أمر وكل خيار، فذلك كله في [الدليل على الموقع](https://reevesagents.com/ar/docs/).

## ما هو ReevesAgents

- مساحة عمل محلية مجانية يعمل فيها وكلاء البرمجة لديك (Claude Code وCodex وHermes وOh My Hermes وDeepSeek وKimi وGemini CLI وAntigravity CLI وCline CLI وCrush وGoose وKilo Code وLetta Code وMistral Vibe وGrok Build وKiro CLI وFactory Droid وQoder CLI وWarp وJunie CLI وGitHub Copilot CLI وCursor CLI وRovo CLI وAmp وAuggie CLI وغيرها) جنبًا إلى جنب على جهازك.
- يمكن لوكيل واحد إنشاء الآخرين وقيادتهم عبر MCP. على سبيل المثال، تستطيع جلسة Claude Code تشغيل وكلاء Codex وClaude Code على مهام منفصلة.
- ويمكنك استخدام ReevesAgents أيضًا كمساحة عمل عادية: أنشئ الوكلاء الذين تريدهم وواصِل إضافة المزيد بـ `reevesagents add`. يعملون جنبًا إلى جنب، ولا يتحكم أحد في أحد حتى تختار تفعيل الـ MCP.
- وهو يقوم فوق أدوات CLI الموجودة لديك أصلًا، فيبقى كل تسجيل دخول في مكانه المعهود. لا يحمل ReevesAgents مفتاح API أبدًا، ولا يمسّ حركة النماذج لديك.
- وحالته كلها قدر يسير من JSON تحت `~/.reeves`، فلا قاعدة بيانات تديرها، ولا Docker تسحبه، ولا شيء يقبع في الخلفية.

## قبل أن تبدأ

- macOS أو Linux أو Windows 10 1809+ (نظام Windows الأصلي يعمل عبر بيئة winmux (ConPTY) المدمجة؛ ويعمل WSL أيضًا).
- Node.js 22.12 أو أحدث.
- tmux 3.0 أو أحدث (غير مطلوب على Windows الأصلي؛ يأتي winmux مرفقًا مع reevesagents).
- أداة CLI واحدة على الأقل من مزوّد، مثبّتة وموثّقة: Claude Code أو Codex أو OpenCode أو Hermes أو Oh My Hermes أو Kimi أو DeepSeek أو Pi أو Qwen أو Aider أو Gemini CLI أو Antigravity CLI أو Cline CLI أو Crush أو Goose أو Kilo Code أو Letta Code أو Mistral Vibe أو Grok Build أو Kiro CLI أو Factory Droid أو Qoder CLI أو Warp أو Junie CLI أو GitHub Copilot CLI أو Cursor CLI أو Rovo CLI أو Amp أو Auggie CLI.

## الأدوات

- تعمل خمس أدوات إلى جانب أدوات CLI للبرمجة: Perplexity CLI (بحث الويب) وGoogle Colab CLI (بيئات CPU وGPU وTPU) وFirebase CLI (استضافة تطبيقات الويب) وHugging Face CLI (النماذج ومجموعات البيانات على Hub) وOllama (نماذج محلية وسحابية). يشغّلها الوكلاء من سطر الأوامر الخاص بهم.
- يعرض `reevesagents tools` أيها مثبّت وهل سجّلت الدخول (وفي Ollama: هل يستجيب الخادم)، مع غرض كل أداة وأمر نموذجي لها. أضف `--json` للسكربتات.
- الوكيل الذي رُبط به MCP يستدعي `list_tools` ليحصل على القائمة نفسها.
- إعداد Firebase مرة واحدة: `npm install -g firebase-tools` ثم `firebase login` ثم `firebase init hosting` في مجلد المشروع. بعدها يمكنك أن تطلب من أي وكيل نشر التطبيق، فيعطيك رابط معاينة من Firebase Hosting. الرابط عام وتنتهي صلاحيته بعد 7 أيام مع الأمر النموذجي.

## التثبيت والتحقق

- ثبّته عبر Homebrew: `brew install mertkayacs/reevesagents/reevesagents`، أو تثبيتًا عامًا بمدير حزم Node مثل pnpm: `pnpm add -g reevesagents`
- افحص جهازك: `reevesagents doctor` (يتحقق من Node وtmux ومجلد الحالة وأدوات CLI للمزوّدين التي يراها).
- شغّله: `reevesagents`
- أتفضّل npm أو Yarn أو Bun أو npx؟ انظر [التثبيت](https://reevesagents.com/ar/docs/#install) في الدليل على الموقع.

## تشغيلتك الأولى

أسرع تشغيلة يمكنك تكرارها تبدأ من سطر الأوامر. لكل تشغيلة وكيل قائد واحد وأي عدد من العاملين، ويُكتب كل وكيل بالصيغة `provider[:nickname[:model]]`:

```sh
reevesagents spawn claude-code:lead codex:worker \
  --name "first run" \
  --prompt "Say hello and list the files in this folder."
```

- `claude-code:lead` هو القائد، و`codex:worker` عامل. وإن لم يُسمَّ أي وكيل، شُغّل أول مزوّد مثبّت بحسب ترتيب السجل، وهو الترتيب الذي يعرضه `reevesagents providers`، وتفشل العملية إن لم يكن أي مزوّد مثبّتًا.
- يسمّي `--name` التشغيلة، ويحدّد `--cwd` مجلد العمل (الافتراضي مكانك الحالي)، ويُلصق `--prompt` في كل وكيل.

أتفضّل بداية مرئية؟ شغّل `reevesagents` لواجهة TUI أو `reevesagents web` لواجهة Web UI المحلية وأنشئ التشغيلة من هناك.

ألا تريد التخطيط للفريق كله سلفًا؟ أنشئ وكيلًا واحدًا ووسّع مساحة العمل تدريجيًا. ينضم `add` إلى أحدث تشغيلة لديك، فلا يوجد معرّف تشغيلة تنسخه:

```sh
reevesagents spawn claude-code:lead
reevesagents add codex:worker
```

## الطرق الخمس لاستخدامه

تصل إلى التشغيلات نفسها عبر خمس واجهات. اختر منها ما يناسب اللحظة:

- **TUI** (`reevesagents`): تطبيق الطرفية الذي يقضي فيه معظم المستخدمين وقتهم. كل شيء فيه قائمة ظاهرة، فمفاتيح الأسهم كل ما تحتاج إليه.
- **Web UI** (`reevesagents web`): التشغيلات نفسها على صفحة متصفح واحدة، مع إطلالة حية على أي وكيل. وهي لا تجيب إلا على loopback.
- **CLI** (`reevesagents spawn` و`runs` و`peek` و`open` و`stop`): للبرامج النصية، ولأيام تفضّل فيها أن تكتب الأمر بدل أن تتصفح.
- **tmux**: هنا يعيش الوكلاء فعلًا. ولأن كل واحد منهم CLI حقيقي في لوحته الخاصة، فإن إغلاق TUI أو Web UI لا يقاطع أحدًا.
- **Agent control** (`reevesagents attach <cli>`): آلية MCP الاختيارية التي تدع وكيلًا واحدًا يقود الباقي. ويتناولها القسم التالي خطوة خطوة.

## دع وكيلًا واحدًا يقود الباقي

هذه هي الميزة الأساسية، وتبقى معطّلة حتى تفعّلها.

- فعّلها لأداتك بالأمر `reevesagents attach cc`، أو شغّل `reevesagents attach` وحده ليوصل كل CLI مثبّت يستطيع استضافتها. وتؤدي شاشة **Agent control** في TUI وWeb UI الدور نفسه.
- ويريك `reevesagents hosts` أين تقف: كل أدوات CLI على الجهاز، وأيّها متصل.
- ثم أعد تشغيل تلك الأداة مرة واحدة، لأن الأدوات لا تُلتقط إلا عند بدء الجلسة (هذا MCP عادي، وهو الطريقة القياسية التي تعرض بها أداةُ وكيلٍ أوامرَها لأداة أخرى).
- ومن تلك اللحظة يستطيع وكيلك أن يضع وكيلًا جديدًا على مهمة، ويكتب إليه، ويقرأ ما يفعله، ويوافق على ما يطلبه أو يرفضه.

مثال عملي: اربط Claude Code وأعد تشغيله، ومن داخل جلسة Claude Code واحدة يمكنك إنشاء وكيل Codex على مشكلة ووكيل Claude Code ثانٍ على أخرى، ثم مراقبة الاثنين وتوجيههما.

- أدوات CLI القادرة على استضافة هذا اليوم: cc وcodex وkimi وqwen وopencode وhermes وagy وgrok. يُربط OpenCode بالطريقة نفسها، باستخدام `reevesagents attach opencode` أو `reevesagents attach` وحده.
- لا يحصل العاملون على هذه الأدوات افتراضيًا، فلا يستطيع عامل إنشاء وكلاء إضافيين. ولكي تدع عاملًا يقود وكلاءه الفرعيين، اربط الـ MCP بأداة CLI ذلك العامل أيضًا.
- لقطع الاتصال لاحقًا: `reevesagents detach cc`.

## المهام اليومية

- اعرف ما يعمل الآن: `reevesagents runs` (أضف `--json` للبرامج النصية).
- راقب وكيلًا واحدًا دون مغادرة صدفتك: `reevesagents peek <agent> -n 40`.
- انتظر حتى ينتهي الوكيل بدلًا من الاستعلام عن حالته مرارًا: `reevesagents wait <agent> --timeout 300`
  ينتظر حتى تصبح اللوحة خاملة، ثم يعرض الأسطر الأخيرة مرةً واحدة. رموز الخروج:
  0 اللوحة خاملة، 1 انتهت المهلة، 2 لا توجد إشارة نشاط موثوقة من المزوّد،
  3 الوكيل أو لوحته لم يعد متاحًا.
- اقفز إلى لوحة tmux الخاصة بوكيل: `reevesagents open <agent>`.
- أوقف تشغيلة كاملة: `reevesagents stop <run> --yes`.
- أوقف وكيلًا واحدًا: `reevesagents kill <agent> --yes`.
- اعرف ما يطلبه الوكلاء: `reevesagents approvals`، ثم `approve <id>` أو `deny <id>`.
- ينهي `stop` و`kill` العمل، وتزيل أوامر `delete` السجلات المنتهية. وكلها ترفض العمل بدون `--yes`.

## تشغيل تدفّق dev -> review -> fix (flow)

يربط التدفّق حلقة dev -> review -> fix بتشغيلة واحدة ويحفظ حالته في `~/.reeves/flows/<run-id>.json`. يعرض صف التشغيلة في TUI وبطاقتها في Web UI شارة (مثل `flow: review (2/6)` أو `flow: escalated`)؛ ويُبرَز التدفّق الذي يحتاج تدخلًا بشريًا بلون التحذير نفسه المستخدم للتشغيلة القديمة.

- `reevesagents flow start --run <run> --dev <agent> --review <agent>` — يربط تدفّقًا بتشغيلة موجودة. يجب أن ينتمي الوكيلان إلى التشغيلة نفسها، ويشير `--repo` افتراضيًا إلى مجلد عملها. أضف `--spec <file…>` لوضع الكتل التالية في الطابور بعد أول ACCEPT. لا يستبدل `--replace` إلا تدفّقًا مغلقًا (`escalated` أو `done`).
- `reevesagents flow status --run <run>` — الحالة وميزانية الجولات والـ commit قيد المراجعة وآخر حكم وآخر قرار وسبب الانتظار الحالي (`hold`) والحوادث المفتوحة. أضف `--json` للسكربتات.
- `reevesagents flow tick --run <run> --dry-run` — يعرض ما سيفعله المحرّك تاليًا دون إرسال أو كتابة أي شيء. وعند إزالة `--dry-run` يتحقق المحرّك من خمول اللوحة قبل اللصق.
- `reevesagents flow add-spec --run <run> --file <spec.json…>` — يضيف عملًا جديدًا بعد البدء. تشترط الكتلة المهيكلة وجود `requirements` و`checks`؛ أما `--markdown <file…>` فيضيف موجزًا غير مهيكل مع تحذير.
- `reevesagents flow drop-spec --run <run> --id <spec> --yes` — يحذف كتلة لم تُرسَل بعد (ويُدوَّن `--reason <text>`). لا يمكن حذف كتلة أُرسلت بالفعل. ومع وجود خطة مستوردة استخدم `flow plan set --item <id> --status skipped`.
- `reevesagents flow pause --run <run>` / `reevesagents flow resume --run <run>` — يوقف التدفّق مؤقتًا ثم يستأنفه. لا يُنفَّذ أي tick ولا يُرسَل شيء أثناء الإيقاف؛ ومع التدفّق المصعَّد يمنح `resume` ميزانية جولات جديدة.
- `reevesagents flow stop --run <run> --yes` — يغلق التدفّق نهائيًا. يبقى الملف للرجوع إليه عبر `flow status` و`flow logs`؛ ويرفض الأمر العمل بدون `--yes`.
- `reevesagents flow notes --run <run> [--head <sha>] [-r <N>] [--json]` — يقرأ ملاحظات المراجعة من `~/.reeves/flows/<run-id>/notes/<head>-r<N>.md`. تُزال الأسرار والمسارات المطلقة تلقائيًا.
- `reevesagents flow logs --run <run> [-n 20] [--json]` — سجل التدفّق (الانتقالات والإرسالات والأحكام والرفض والتصعيد)، دون تضمين نص الموجِّه أبدًا.
- `reevesagents flow incidents list --run <run>` — يعرض الحوادث المفتوحة مع المالك والخطورة والعمر والعدد والأدلة. تُدار عبر `claim` و`ack` (إقرار بالمسؤولية دون حلّ) و`resolve --note <what changed>`. تُوجَّه التحذيرات إلى المنسِّق؛ أما العوائق فتمنحه عشر دقائق للإقرار ثم تنشئ موافقة بشرية.
- **حين يطرح وكيل سؤالًا:** يطبع `flow status` السطر `agent question <agent>: <text>`. أجب في لوحة الوكيل؛ لا يضغط التدفّق أي مفاتيح نيابة عنك. وبعد 20 دقيقة دون رد يُصعَّد السؤال مرة واحدة كـ `question_unanswered`.
- **عند انقطاع الإرسال:** يوثّق `submit_retry` و`dispatch_retry_enter` محاولات إعادة ضغط Enter دون إعادة لصق الموجِّه نفسه. وإذا تعذّر تأكيد Enter يظهر `dispatch_unconfirmed`؛ أما التسليم الغامض فيصبح `dispatch_unresolved`.
- **مشغِّل خارجي:** لا ينفّذ المنتج tick تلقائيًا. يشغّل مؤقّت (`reeves-flow-tick.timer`) أو مهمة cron الأمر `reevesagents flow tick --all` ويرسل موجِّهًا واحدًا على الأكثر في كل مرور. كما يدفع `flow tick --run <id>` اليدوي أو أداة MCP `flow_step` التدفّق أيضًا.
- **أسباب التوقف الشائعة في `flow logs`:** `review_unsubstantiated` (مراجعة بلا ملاحظات)، و`composer_dirty` (نص غريب في مربع الإدخال)، و`target_not_ready` (اللوحة غير جاهزة بعد)، و`dispatch_unconfirmed` (لُصق الموجِّه دون تأكيد البدء). التدفّق الذي انتهت تشغيلته يُركن بحالة `orphaned`.

### ما تراه في Web UI

يفتح زر **Logs** في الترويسة سجل الإشعارات مع مرشِّحات للتشغيلة والنوع والخطورة و«غير المقروءة فقط» وخيار *تحديد الكل كمقروء*. تفتح أيقونة الخطة على البطاقة الخطة (`done/total` والعناصر المنتظرة والتفاصيل). تنبض البطاقة التي لديها إشعارات غير مقروءة مدة `agent_pulse_ms` (`0` يوقف النبض).

### سجل الإشعارات

يُضاف كل حدث إلى `~/.reeves/notifications.jsonl` (`0600`، ويُدوَّر عند 2000 حدث أو 2 MiB):

- `reevesagents notifications list [--run <id>] [--unread] [--kind <kind>] [--severity <level>] [--limit N] [--before <seq>] [--json]`
- `reevesagents notifications read [--seq N] [--json]`

قيمة `severity` هي `error` أو `warn` أو `info`؛ ويحدّد `kind` الحدث (`flow.escalated` و`flow.review_timeout` و`plan.item_done` و`plan.item_blocked` وغيرها). أنواع flow وplan حصرية للمنتج؛ أما الأحداث المُدخَلة خارجيًا فتأخذ دائمًا `source: external`. ويمكن القراءة أيضًا عبر `GET /api/notifications` و`GET /api/state`.

### عند تصعيد التدفّق (`escalated`)

لا يكون التصعيد صامتًا أبدًا: ينشئ الـ tick **موافقة واحدة** (`flow escalated: <reason>`) تظهر في Approvals في TUI وWeb UI.

- **Approve** يعيد العنصر إلى `queued` ويصفّر عدّاد الجولات ويعيد التدفّق إلى `idle`.
- **Deny** يغلق التدفّق بحالة `done` (مع `close_reason` وملاحظتك) ويعلّم العنصر `skipped`.

كل تصعيد ينشئ موافقة واحدة فقط؛ ولا تظهر موافقة جديدة إلا بعد `flow resume` وتصعيد آخر.

### الرموز الآلية لا تُترجم

تُكتب الموجِّهات بالإنجليزية. الرموز الآلية — `VERDICT: ACCEPT|CHANGES_REQUESTED` و`BLOCKER|MAJOR|MINOR` و`file:line` و`no findings` — جزء من العقد ولا تُترجم في أي لغة. وما زال المحلّل يقبل الصيغة الأقدم `ВЕРДИКТ:`.

### الحالة والاستعادة

تُحفظ حالة التدفّق تحت `<registry>/flows/<run-id>.json`، والخطة والملاحظات تحت `<registry>/flows/<run-id>/`. القيمة الافتراضية لـ `<registry>` هي `~/.reeves`؛ ويحدّد `REEVES_REGISTRY` مجلدًا آخر. أوقف المجدول الخارجي والخطوات اليدوية قبل الترقية أو الاستعادة، ثم خذ نسخة احتياطية للسجل والمستودع. يُبلَّغ عن JSON غير الصالح كخطأ بدل إعادة التعيين بصمت. افحص أولًا `flow status` و`flow logs` و`flow incidents list`.

### سير عمل الخطة والتنفيذ المجدول

يعكس `reevesagents flow plan …` قائمة `docs/implementation-plan.md` إلى `~/.reeves/flows/<run-id>/plan.json`. يحدّد المستند العناصر الموجودة، وتعكس المرآة حالتها. ولا يعتمد إلا **الاستيراد الأول** علامات `[x]` الموجودة مسبقًا كـ `done`؛ وبعد ذلك تُسجَّل الاختلافات كتعارض.

- `reevesagents flow plan import --run <run> --file docs/implementation-plan.md [--dry-run]` — يستورد الخطة أو يعيد استيرادها (يجب أن يكون المسار داخل المستودع؛ رمز الخروج 3 يعني وجود تعارضات).
- `reevesagents flow plan --run <run> [--json]` — التقدّم (`done/total`) والقوائم المنتظرة (`needs_brief` و`blocked_owner` و`missing` والتعارضات) والعنصر التالي.
- `reevesagents flow plan attach --run <run> --item P1.7.1 --spec docs/briefs/P1.7.1.json [--queue]` — يرفق موجزًا مُتحقَّقًا منه كلقطة (المكان الموصى به: `docs/briefs/`).
- `reevesagents flow plan status --item P1.7.1 [--run <run>] [--json]` — حالة العنصر والـ commit والجولات والملاحظات والموجز.
- `reevesagents flow plan next --run <run> [--json]` — يقرأ العنصر التالي فقط؛ ويرسله الـ tick القادم.
- `reevesagents flow plan set --run <run> --item P1.7.1 --status <status> [--yes] [--note <text>]` — يحدّث عنصرًا يدويًا (يتطلب `done` و`skipped` تمرير `--yes`).

ثلاثة افتراضات عن مستودعك: يجب أن يكون مستودع git يحتوي على commit واحد على الأقل، وأي commit يُعامل كعمل (لذا التزم بالخطة والموجزات قبل `flow start` أو أثناء الإيقاف المؤقت)، ويجب أن تقيم الموجزات داخل المستودع. تنتظر الخطة عند نقص موجز أو حظر عنصر، وتصعّد عند `review_timeout` أو `rounds_exhausted` أو `total_rounds_exhausted` أو `review_unsubstantiated`. يحدّ `--max-rounds` جولات العنصر الواحد، ويحدّ `--max-total-rounds` التدفّق كله.

### حين يعلق عنصر في `in_work`

إذا لم يُراجَع commit أبدًا، تحرّر خمسة أوامر الجولة المفقودة:

```bash
reevesagents flow pause --run <id>
reevesagents flow plan --run <id>
reevesagents flow release-round --run <id> --reason "the commit was never reviewed"
reevesagents flow resume --run <id>
reevesagents flow tick --run <id>
```

لا يعمل `flow release-round` إلا في حالة `paused` دون مراجعة جارية، ويعيد العنصر إلى `queued` مع تدوين ذلك في السجل.

### قراءة شارات الخطة على بطاقة التشغيلة

الشريحة نفسها غير قابلة للنقر؛ وتفتح أيقونة **Plan** الصغيرة بجانبها الخطة.

- **`flow: plan 1/3`** (كهرماني): التدفّق يسير على خطته.
- **`flow: done 3/3`** (أخضر): اكتملت الخطة.
- **`flow: needs attention`** (أحمر): هناك ما ينتظرك (تصعيد أو `review_timeout` أو موجز ناقص أو عنصر محظور أو إرسال غير مؤكَّد).
- **`flow: paused (1/3)`** و**`flow: closed`** (محايد): متوقف مؤقتًا أو مغلق.

## معاينة إعداد مسبق محفوظ (preset)

قبل تشغيل فريق محفوظ، عاين الإعدادات التي سيتلقاها كل وكيل:

```sh
reevesagents show-preset my-team
reevesagents show-preset my-team --json
```

يعرض الخرج النصي الوصف ثم القائد والعاملين مع اللقب والمزوّد والنموذج ومستوى الجهد ونمط المصادقة والصلاحيات ومجلد العمل؛ ويعيد `--json` كائن الـ preset المحفوظ مع موجِّهاته.

## الحفاظ على الكلفة منخفضة

- ضع نموذجًا رخيصًا أو مجانيًا في المقدمة موزِّعًا للعمل، ولا تدعه يوقظ النموذج الغالي إلا حين تستحق المهمة ذلك فعلًا.
- فالكود الروتيني والاختبارات هي بالضبط ما وُجدت النماذج الأرخص من أجله. وفّر النموذج الكبير للتخطيط والتصميم بدل أن تدفع له ليكتب الكود المتكرر.
- ومهما كلّفك هذا، فهو الفوترة الاعتيادية نفسها عند مزوّديك، وReevesAgents نفسه لا يضيف شيئًا فوقها.

## حين يبدو شيء غير صحيح

- ابدأ بـ `reevesagents doctor`، فهو يسمّي لك المشكلة بنفسه في الغالب: يفحص Node وtmux ومجلد الحالة وكل أداة CLI من المزوّدين لديك.
- **tmux مفقود:** ثبّته (`brew install tmux` أو `apt install tmux`) ودع doctor يؤكد لك النتيجة.
- **مزوّد لم يُكتشف:** تأكّد من تثبيت أداة سطر الأوامر الخاصة به ومن وجود ملفها التنفيذي على `PATH`، ثم شغّل `reevesagents doctor` مجددًا.
- **مزوّد اكتُشف لكنه توقف بعد التشغيل:** شغّل `reevesagents peek <agent-id>` لمعرفة ما إذا كان ينتظر في شاشة تسجيل الدخول. إذا كان كذلك، فسجّل الدخول عبر أداة سطر الأوامر الخاصة به.
- **تبلّغ Web UI عن حزم مفقودة:** جرى تخطي الوحدتين الاختياريتين `ws` و`@lydell/node-pty` وقت التثبيت، وإعادة التثبيت على نحو اعتيادي تعيدهما في العادة.
- **المنفذ مستخدم بالفعل:** لا خطب هنا، إذ يأخذ `reevesagents web` ببساطة المنفذ الحر التالي ويطبع الرابط. مرّر `--port <n>` إن كنت تريد منفذًا بعينه.
- مزيد من التفاصيل في [استكشاف الأخطاء](https://reevesagents.com/ar/docs/#troubleshooting).

## أين تذهب بعد ذلك

- [الصفحة الرئيسية للوثائق](README.md): فهرس التوثيق الكامل.
- [الأوامر](https://reevesagents.com/ar/docs/#commands): كل أمر فرعي وكل علم.
- [Agent control](https://reevesagents.com/ar/docs/#agent-control): نموذج التفعيل الاختياري كاملًا.
- [الإعدادات](https://reevesagents.com/ar/docs/#configuration): ما يقيم تحت `~/.reeves`.
- [docs/mcp.md](mcp.md): تصميم Agent control وقائمة الأدوات.
