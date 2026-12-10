# MAGIXA AI — نظام التشغيل الذكي

نظام إدارة شركة MAGIXA المدعوم بالذكاء الاصطناعي.

---

## 🚀 بدء التشغيل الآن

```bash
npm run dev
# → http://localhost:3000
```

**حساب الدخول:** أنشئ حسابًا خاصًا بك باستخدام `npm run setup`. لا توجد بيانات دخول افتراضية أو كلمات مرور مشتركة داخل المستودع.

---

## ✅ حالة المشروع

| الوحدة | الحالة | ملاحظة |
|--------|--------|--------|
| Login / Auth | ✅ يعمل | Supabase Auth متصل |
| Dashboard | ✅ يعمل | إحصاء حقيقي من DB |
| CRM — Leads | ✅ يعمل | CRUD + كشف تكرار |
| CRM — Customers | ✅ يعمل | CRUD كامل |
| Leads Research | ✅ يعمل | يتطلب OpenAI API |
| Sales Pipeline | ✅ يعمل | Kanban + قيم |
| Sales Messages | ✅ يعمل | توليد AI + demo fallback |
| Marketing | ✅ يعمل | استراتيجية + حملات |
| Content Calendar | ✅ يعمل | CRUD + نشر محمي |
| Projects | ✅ يعمل | CRUD + progress |
| Tasks Kanban | ✅ يعمل | Drag & drop |
| Finance | ✅ يعمل | CRUD + CSV export |
| Knowledge Base | ✅ يعمل | بحث + سرية |
| Approvals Center | ✅ يعمل | Hash integrity check |
| Team | ✅ يعمل | Roles + invitations |
| AI Command Center | ✅ يعمل | يتطلب OpenAI API |
| Agents Registry | ✅ يعمل | 15 وكيل مسجل |
| Reports | ✅ يعمل | بيانات حقيقية |
| Integrations | ✅ يعمل | حالة حقيقية |
| Settings | ✅ يعمل | Org + AI + Security |
| Development / QA | ✅ يعمل | مساعد كود + فحوصات أمان حقيقية عبر API |

---

## 🗄️ قاعدة البيانات

**Supabase Project:** `hvtbzxfwgecjqpsokvwg`

المخططات مرتبة ويجب تطبيقها على قاعدة اختبار أولًا:

1. `supabase/migrations/001_initial_schema.sql` — الجداول الأساسية.
2. `supabase/migrations/002_security_hardening.sql` — سياسات RLS وتحسينات الأمان.
3. `supabase/migrations/003_tenant_integrity_and_notification_grants.sql` — منع ربط سجلات بين مؤسسات مختلفة وتقييد تحديث الإشعارات.
4. `supabase/migrations/004_application_table_policies.sql` — سياسات وصول محددة لبيانات CRM والمشروعات والمهام والمحتوى والمالية.
5. `supabase/migrations/005_lock_approval_writes_to_rpc.sql` — منع تعديل الموافقات مباشرة وإجبار القرارات على المرور عبر RPC ذري يتحقق من الصلاحيات والهاش والانتهاء.\n6. `supabase/migrations/006_restrict_agent_prompt_visibility.sql` — قصر قراءة تعليمات الوكلاء وأدواتهم على المالك والمدير.

**تنبيه:** لا تطبّق migrations على قاعدة الإنتاج قبل أخذ نسخة احتياطية واجتياز `docs/SECURITY_TEST_PLAN.md` على مشروع Supabase تجريبي. وجود ملفات migration في المستودع لا يعني أنها طُبّقت على قاعدة البيانات.

---

## ⚙️ الإعداد

### متغيرات البيئة (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SECRET_SERVICE_ROLE_KEY
GROQ_API_KEY=
OPENAI_API_KEY=
```

### لإنشاء مستخدم جديد

```bash
npm run setup
```

---

## 🏗️ هيكل المشروع

```
src/
├── app/
│   ├── (auth)/login          # Login page
│   ├── (dashboard)/          # جميع صفحات النظام (19 صفحة)
│   └── api/                  # REST APIs
│       ├── ai/               # Chat, Research, Messages
│       ├── approvals/        # Approval engine
│       ├── content/          # Content items
│       ├── crm/              # Leads + Customers
│       ├── dashboard/        # Stats
│       ├── finance/          # Transactions
│       ├── integrations/     # Integrations status
│       ├── knowledge/        # Knowledge docs
│       ├── projects/         # Projects CRUD
│       ├── reports/          # Analytics
│       ├── sales/            # Opportunities
│       ├── settings/         # Org settings
│       ├── tasks/            # Tasks CRUD
│       └── team/             # Members + Invitations
├── components/
│   ├── ui/                   # Button, Card, Badge, Input...
│   ├── layout/               # Sidebar, Header
│   ├── dashboard/            # Dashboard content
│   ├── agents/               # AI Command + Registry
│   ├── approvals/            # Approvals center
│   ├── content/              # Content calendar
│   ├── crm/                  # CRM views
│   ├── finance/              # Finance views
│   ├── integrations/         # Integrations view
│   ├── knowledge/            # Knowledge base
│   ├── marketing/            # Marketing view
│   ├── projects/             # Projects views
│   ├── reports/              # Reports view
│   ├── sales/                # Sales view
│   ├── settings/             # Settings view
│   ├── tasks/                # Tasks Kanban
│   └── team/                 # Team view
├── lib/
│   ├── db/                   # Database access layer
│   ├── supabase/             # Client + Server + Middleware
│   └── utils.ts              # Helpers
└── types/index.ts            # TypeScript types
```

---

## 🔐 الأمان

- Supabase Auth + Row-Level Security على كل جدول
- Approval Engine مع SHA-256 parameter integrity
- Finance محمية بـ admin role
- لا secrets في الكود — `.env.local` فقط
- Soft delete لـ leads, projects, tasks, customers, knowledge docs
- Migration 003 تضيف تحققًا من انتماء العلاقات والمستخدمين للمؤسسة نفسها، وتمنح المستخدم المصادق صلاحية تحديث `notifications.is_read` فقط
- Migration 004 تضيف سياسات وصول صريحة للجداول الأساسية؛ المحتوى يظل في حالتي المسودة/المراجعة حتى ربط مسار موافقة موثوق.
- Migration 005 تمنع تحديث حالة الموافقة أو إنشاء قرار مباشرة من العميل؛ التغيير يمر عبر `decide_approval_request` فقط.\n- Migration 006 تمنع أعضاء المؤسسة العاديين من قراءة `system_prompt` و`allowed_tools` الخاصة بالوكلاء؛ الإدارة فقط لها وصول مباشر.

---

## 📋 المرحلة القادمة

- [ ] Development Agent (GitHub integration)
- [x] QA Agent (فحوصات أمان تلقائية + اختبارات Vitest)
- [ ] WhatsApp integration (via Meta Business API)
- [ ] Email notifications (SMTP/Resend)
- [ ] Advanced reports with charts
