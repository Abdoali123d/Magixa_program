# MAGIXA AI — نظام التشغيل الداخلي

لوحة تشغيل داخلية لفريق MAGIXA تجمع بيانات العملاء والمشروعات والمهام والمحتوى والمالية، مع مركز أوامر يوجّه الطلبات إلى وكلاء متخصصين ويستخدم سياق المؤسسة المصرح به ويسجل التنفيذ. حالة الوحدات أدناه مبنية على مراجعة الكود الحالي؛ التشغيل الفعلي يتطلب ضبط البيئة وتطبيق migrations واجتياز اختبارات قاعدة البيانات.

## بدء التشغيل

```bash
npm ci
npm run dev
# http://localhost:3000
```

أنشئ حسابًا ومؤسسة باستخدام `npm run setup` بعد ضبط متغيرات Supabase. لا توجد بيانات دخول افتراضية داخل المستودع.

## حالة التنفيذ الحالية

| الوحدة | الموجود في الكود | ما لا ينبغي اعتباره جاهزًا |
|---|---|---|
| المصادقة | Supabase Auth مع جلسة خادمية وحماية صفحات لوحة التحكم | تحتاج إعداد Supabase وحسابًا فعليًا |
| Dashboard | مؤشرات CRM والمشروعات والمهام والموافقات، والمالية للمالك/المدير | لا توجد نتيجة اختبار على قاعدة إنتاج ضمن هذا الفرع |
| CRM — Leads | عرض وإضافة وتعديل وحذف ناعم، مع كشف تكرار عند الإضافة | لا يوجد تحقق خارجي تلقائي من بيانات العميل |
| CRM — Customers | عرض وإضافة العملاء | لا توجد حاليًا واجهات API لتعديل العميل أو حذفه |
| Sales Pipeline | عرض وإضافة فرص البيع وعرضها في Kanban | لا توجد حاليًا واجهات API لتعديل الفرصة أو حذفها |
| Lead Research | اقتراح أنواع قطاعات وأنشطة عبر AI | ليس بحث ويب؛ لا يعثر على منشآت فعلية ولا يتحقق من أرقام أو مواقع |
| Sales Messages | توليد مسودة رسالة واتساب، مع fallback توضيحي عند غياب مفتاح AI | لا يرسل رسائل ولا يتصل بواتساب |
| Marketing | استراتيجية ثابتة + حفظ الحملات وعرضها؛ المنشئ أو المدير/المالك يستطيع التعديل والحذف | تتطلب الحملات تطبيق migration 007؛ لا توجد إدارة إعلانات أو نشر تلقائي |
| Content Calendar | عرض وإنشاء محتوى في حالتي draft/review | الموافقة والنشر والجدولة الآلية غير مفعّلة |
| Projects | عرض وإنشاء وتعديل وحذف ناعم | يحتاج اختبار RLS على قاعدة اختبار |
| Tasks | عرض وإنشاء وتعديل وحذف ناعم | يحتاج اختبار RLS على قاعدة اختبار |
| Finance | عرض وإضافة وحذف معاملات يدوية؛ للمالك/المدير فقط | لا يوجد ربط بنكي أو بوابة دفع أو محاسبة تلقائية |
| Knowledge Base | عرض وإضافة وتعديل وحذف مستندات؛ المستندات السرية محمية | لا يوجد تكامل RAG أو استرجاع معرفي داخل الوكيل حتى الآن |
| Approvals | عرض وإنشاء طلبات، والقرار عبر RPC ذري | يتطلب migrations 002 و005 واختبار صلاحيات/تزامن فعلي |
| Team | عرض الأعضاء وإدارة الحد الحالي للفريق (4 مقاعد)، وإنشاء رابط دعوة فريد مقيد ببريد المدعو وقابل للنسخ والمشاركة يدويًا | لا يوجد إرسال بريد تلقائي؛ قبول الدعوة يحتاج نشر Migration 012 واختبارها |
| AI Command Center | يوجّه الطلب إلى وكيل متخصص، ويقرأ عينات بيانات المؤسسة، ويسجل التنفيذ؛ وكيل إدارة المشاريع يستطيع إنشاء طلب موافقة معلّق لمهمة داخلية عند طلب المستخدم صراحة | إنشاء المهمة نفسها لا يحدث إلا بعد موافقة مالك/مدير؛ لا توجد أدوات إرسال أو نشر أو مدفوعات أو إجراءات خارجية |
| Agents Registry | سجل 15 تخصصًا يُجهّز في قاعدة البيانات لكل مؤسسة عبر migration 009 وسكربت الإعداد | حالة التشغيل تتطلب تطبيق migrations وضبط مزود AI؛ لا توجد أدوات خارجية أو تنفيذ خلفي مجدول |
| Reports | تجميع مؤشرات من بيانات المؤسسة مع إخفاء المالية عن الأعضاء | النتائج تعتمد على اكتمال البيانات وصلاحيات قاعدة البيانات |
| Integrations | كتالوج الخدمات وعرض بيانات الحالة المخزنة | لا يربط OAuth أو يختبر بيانات الاعتماد تلقائيًا؛ حالة Supabase المعروضة ثابتة في الواجهة |
| Settings | قراءة وتعديل بيانات المؤسسة للمالك/المدير | لا يوجد حاليًا إعداد نشط لتبديل المؤسسة |
| Development | مساعد نصي لشرح الكود واقتراح تحسينات | لا يقرأ المستودع تلقائيًا ولا يعدّل الكود أو ينفذ GitHub Actions |
| QA | فحص جلسة المستخدم، وإمكانية الوصول للجداول، ووجود RLS وسياسات | ليس بديلًا عن اختبار العزل بين مؤسستين وأدوار مختلفة |



**AI task proposals:** The Project Manager agent exposes one narrowly scoped tool only when the latest user message explicitly requests task creation. It validates the task payload and any project against the caller's organization, assigns the requester, hashes the exact parameters, and inserts a pending `approval_requests` row through the authenticated user's RLS-protected client. It never inserts a task directly. An owner/admin must approve the unchanged request; the server-side allow-listed RPC creates the internal task and uses an idempotency record so a retry cannot create a second task. This has been exercised transactionally on the isolated test project; the live Production environment has not been migrated and must not be used for this flow yet.

## قاعدة البيانات وملفات migrations

**Supabase Project:** `hvtbzxfwgecjqpsokvwg`

يجب تطبيق الملفات بالترتيب التالي على مشروع Supabase تجريبي أولًا:

1. `supabase/migrations/20261208215956_initial_schema.sql` — الجداول الأساسية.
2. `supabase/migrations/20261211000002_security_hardening.sql` — سياسات RLS ودوال الأمان.
3. `supabase/migrations/20261211000003_tenant_integrity_and_notification_grants.sql` — منع العلاقات والإسنادات بين المؤسسات، وتقييد تحديث الإشعارات إلى `is_read`.
4. `supabase/migrations/20261211000004_application_table_policies.sql` — سياسات CRM والمشروعات والمهام والمحتوى والمالية.
5. `supabase/migrations/20261211000005_lock_approval_writes_to_rpc.sql` — حصر قرارات الموافقة في RPC ذري.
6. `supabase/migrations/20261211000006_restrict_agent_prompt_visibility.sql` — منع الأعضاء العاديين من قراءة تعليمات الوكلاء وأدواتهم.
7. `supabase/migrations/20261211000007_marketing_campaigns.sql` — جدول الحملات وسياسات العزل وصلاحيات الأعمدة.
8. `supabase/migrations/20261211000008_ai_usage_quotas.sql` — حصص استخدام AI ذرّية لكل عضو ومؤسسة (30 طلبًا لكل نافذة ثابتة مدتها 10 دقائق).
9. `supabase/migrations/20261211000009_seed_specialist_agents.sql` — تجهيز 15 وكيلًا متخصصًا لكل مؤسسة دون استبدال إعدادات الوكلاء الموجودة.
10. `supabase/migrations/20261211000010_agent_history_privacy_and_helper_grants.sql` — عزل سجل تشغيل ومحادثات الوكلاء عن بقية الأعضاء، ومنع الكتابة المباشرة من المتصفح، وتقوية صلاحيات دوال الأمان.
11. `supabase/migrations/20261211000011_automation_engine_and_approved_task_execution.sql` — سجل الأتمتة والأحداث، ومقترحات متابعة العملاء، وتنفيذ إنشاء المهام بعد موافقة بشرية مع منع التكرار.
12. `supabase/migrations/20261211000012_team_invitation_acceptance.sql` — قبول الدعوة ذريًا لمرة واحدة بعد التحقق من المستخدم والبريد المدعو، مع منع إعادة استخدامها.
13. `supabase/migrations/20261211000013_atomic_team_seat_reservations.sql` — حجز مقاعد الفريق ذريًا، ومنع تجاوز أربعة مقاعد مع الطلبات المتزامنة، وقصر كتابة الدعوات على RPC محمي.
14. `supabase/migrations/20261211000014_single_org_account_model.sql` — فرض نموذج حساب واحد لكل مؤسسة، مع إيقاف آمن إذا وُجدت عضويات متعددة.
15. `supabase/migrations/20261211000015_knowledge_document_policies.sql` — تفعيل صلاحيات مستندات المعرفة مع حصر المستندات السرية على المالك/المدير.
16. `supabase/migrations/20261211000016_complete_application_access_policies.sql` — استكمال سياسات الوصول لملفات الفريق والملفات الشخصية وCRM والموافقات والإشعارات والتكاملات والإعدادات، ثم تسجيل علامة جاهزية خاصة بالخادم لا يقرأها إلا service role.
17. `supabase/migrations/20261211000017_seed_agents_for_new_organizations.sql` — تجهيز الوكلاء المتخصصين تلقائيًا لكل مؤسسة جديدة، مع عدم تكرار الوكلاء الموجودين.
18. `supabase/migrations/20261211000018_restrict_security_health_rpc.sql` — منع المستخدم المجهول من استدعاء تقرير حالة الأمان.
19. `supabase/migrations/20261211000019_hash_invitation_tokens_at_rest.sql` — تخزين بصمة SHA-256 لدعوات الفريق بدل التوكن الخام، مع إرجاع الرابط الخام مرة واحدة والتحقق من البريد عند القبول.

وجود ملف migration في المستودع لا يعني أنه طُبّق على قاعدة البيانات. لا تطبّق التغييرات على الإنتاج قبل النسخ الاحتياطي واجتياز `docs/SECURITY_TEST_PLAN.md` على قاعدة اختبار منفصلة.

لو المشروع موجود بالفعل وفيه بيانات وسجل migrations فارغ، اقرأ `docs/EXISTING_SUPABASE_ADOPTION.md` أولًا. لا تُعد تشغيل migration 001 قبل مقارنة المخطط الحالي بالكامل وتسجيل الـ baseline بطريقة صحيحة.

### الأتمتة المجدولة

يحتوي التطبيق على مهمة Vercel Schedules تعمل كل ساعة بتوقيت `Africa/Cairo` على بيئة Production فقط. تراجع العملاء غير المحظورين الذين لم تُسجل لهم متابعة منذ 72 ساعة، وتسجل حدثًا فريدًا وتقترح مهمة داخلية في مركز الموافقات. بعد موافقة مالك أو مدير، ينشئ محرك التنفيذ المهمة من خلال RPC يتحقق من المؤسسة والعضو والـ parameters hash، ويحفظ أثرًا فريدًا يمنع تكرار المهمة. التشغيل المجدول لا يرسل رسائل ولا ينشر محتوى ولا ينفذ مدفوعات. لا تُفعّل هذه الميزة حتى تطبيق migration 011 ونشر هذا الإصدار؛ وجود الكود والجدولة في Git وحده لا يعني أن التشغيل بدأ.


**Email and invitation delivery:** Team invitations can be created by an owner/admin and shared using the generated one-time acceptance URL. Automatic email delivery is not connected. Acceptance requires migration 012 and an authenticated account whose email exactly matches the invitation.

## متغيرات البيئة

انسخ `.env.example` إلى `.env.local` وأضف القيم من لوحات الخدمات:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SECRET_SERVICE_ROLE_KEY
GROQ_API_KEY=
OPENAI_API_KEY=
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

لا تضع المفاتيح الحقيقية في Git أو في رسائل عامة. مفاتيح Service Role وAI يجب أن تظل على الخادم فقط.

سكريبت npm run setup يرفض إنشاء أي حساب أو مؤسسة قبل وجود جداول المزايا الأساسية وعلامة الجاهزية الخاصة التي تنشئها migration 016. هذه العلامة تثبت اكتمال سلسلة الملفات حتى 016، لكنها لا تثبت وحدها صحة الصلاحيات التشغيلية على الإنتاج.

لإنشاء مستخدم المؤسسة الأولى:

```bash
npm run setup
```

## فحوصات المشروع

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

GitHub Actions يشغّل هذه الفحوصات تلقائيًا عند push وPull Request. نجاح CI يثبت نجاح الفحوصات البرمجية، لكنه لا يثبت تطبيق migrations أو صحة RLS على قاعدة بيانات حقيقية.

## الأمان والقيود المعروفة

- كل API route يتحقق من جلسة المستخدم. مسارات بيانات المؤسسة تحل عضوية المستخدم قبل الوصول إلى السجلات.
- واجهات AI تشترط عضوية مؤسسة وتستهلك حصة مشتركة محفوظة في PostgreSQL قبل استدعاء المزود: 30 طلبًا لكل عضو في نافذة ثابتة مدتها 10 دقائق تبدأ مع أول طلب. ما زالت مراقبة التكلفة على أساس عدد tokens والإنفاق الفعلي مطلوبة.
- المالية محمية على مستوى API وRLS للمالك/المدير.
- تحديث الإشعارات محدود بعمود `is_read`.
- المحتوى يظل في حالتي المسودة والمراجعة؛ لا يوجد مسار معتمد للموافقة والنشر.
- قرارات الموافقة تمر عبر `decide_approval_request` بعد تطبيق migration 005.
- تعليمات الوكلاء `system_prompt` و`allowed_tools` غير متاحة للعضو العادي.
- مركز الأوامر يختار وكيلًا متخصصًا، ويفحص دوره وحالة الوكيل، ويقرأ فقط الجداول المصرح بها عبر جلسة المستخدم، ثم يسجل التشغيل والرسائل والنتيجة في agent_executions وagent_messages باستخدام صلاحية خادمية بعد التحقق من العضوية.
- سجل تشغيل الوكلاء ورسائلهم خاص بصاحب التشغيل؛ المالك/المدير يستطيع مراجعة سجل المؤسسة. الكتابة إلى هذه الجداول محصورة في مسار الخادم الموثّق.
- سياق الوكيل يقتصر على عينة تصل إلى 12 سجلًا من كل جدول حسب التخصص؛ لا يجوز اعتبار العينة إجمالي عدد السجلات.
- تشغيل المحادثة والوكلاء ما زال متزامنًا عند طلب المستخدم. بجانبه يوجد محرك أتمتة داخلي مجدول كل ساعة لرصد المتابعات المتأخرة واقتراح مهام، وتنفيذ `create_task` بعد موافقة بشرية فقط. لا يوجد بحث ويب مباشر داخل الوكلاء أو GitHub/Shell أو إرسال WhatsApp/Email أو نشر اجتماعي. أي توسعة لهذه الأدوات تحتاج موفرًا رسميًا وحدود صلاحيات وموافقة مستقلة.
- حل المؤسسة الحالي يختار أقدم عضوية للمستخدم؛ تبديل المؤسسة النشطة غير منفذ. يجب حسم نموذج الحساب أحادي المؤسسة أو بناء سياق مؤسسة نشطة موثوق قبل الإنتاج.
- تم الإبلاغ سابقًا عن مفاتيح حساسة في Git history/chat؛ يلزم تدويرها وإلغاء القديمة وتحديث متغيرات Vercel. إزالة قيمة من الملفات لا تلغي المفتاح القديم. لم يتم تدوير المفاتيح بواسطة هذه التغييرات.

راجع `docs/SECURITY_TEST_PLAN.md` لمصفوفة الاختبارات المطلوبة قبل أي إصدار إنتاجي.
