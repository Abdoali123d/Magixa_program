# MAGIXA AI — نظام التشغيل الذكي

نظام إدارة شركة MAGIXA المدعوم بالذكاء الاصطناعي.

---

## 🚀 بدء التشغيل الآن

```bash
npm run dev
# → http://localhost:3000
```

**البيانات الافتراضية:**
```
البريد:    admin@magixa.tech
كلمة المرور: Magixa2024!
```

> ⚠️ هذه بيانات افتراضية للتجربة المحلية فقط — غيّر كلمة المرور فورًا بعد أول تسجيل دخول ولا تشاركها.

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

Schema: `supabase/migrations/001_initial_schema.sql`

---

## ⚙️ الإعداد

### متغيرات البيئة (`.env.local`)

```env
NEXT_PUBLIC_SUPABASE_URL=https://hvtbzxfwgecjqpsokvwg.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
GROQ_API_KEY=gsk_...  # المزود الافتراضي (مجاني)
OPENAI_API_KEY=sk-...  # اختياري — يُفضَّل على Groq عند توفره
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

---

## 📋 المرحلة القادمة

- [ ] Development Agent (GitHub integration)
- [x] QA Agent (فحوصات أمان تلقائية + اختبارات Vitest)
- [ ] WhatsApp integration (via Meta Business API)
- [ ] Email notifications (SMTP/Resend)
- [ ] Advanced reports with charts
