# MAGIXA AI — نظام التشغيل الذكي

نظام إدارة الشركة المدعوم بالذكاء الاصطناعي لشركة MAGIXA للبرمجيات، الإسكندرية.

## التقنيات المستخدمة

| الطبقة | التقنية |
|--------|---------|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Backend | Next.js API Routes, TypeScript |
| Database | Supabase (PostgreSQL) |
| Auth | Supabase Auth |
| AI | Vercel AI SDK, OpenAI GPT-4o |
| Deployment | Vercel |

## الإعداد السريع

### 1. المتطلبات
- Node.js 20+
- حساب Supabase
- مفتاح OpenAI API

### 2. تثبيت المكتبات
```bash
npm install
```

### 3. إعداد المتغيرات البيئية
```bash
cp .env.example .env.local
```
افتح `.env.local` وأضف:
- `NEXT_PUBLIC_SUPABASE_URL` — رابط مشروع Supabase
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — المفتاح العام
- `SUPABASE_SERVICE_ROLE_KEY` — مفتاح الخدمة (سري)
- `OPENAI_API_KEY` — مفتاح OpenAI

### 4. تطبيق قاعدة البيانات
في Supabase SQL Editor، شغّل:
```
supabase/migrations/001_initial_schema.sql
```

### 5. تشغيل المشروع
```bash
npm run dev
```
افتح http://localhost:3000

## هيكل المشروع

```
magixa-ai/
├── src/
│   ├── app/
│   │   ├── (auth)/          # صفحات تسجيل الدخول
│   │   ├── (dashboard)/     # جميع صفحات النظام
│   │   └── api/             # API Routes
│   ├── components/
│   │   ├── ui/              # مكونات UI الأساسية
│   │   ├── layout/          # Sidebar, Header
│   │   ├── dashboard/       # لوحة التحكم
│   │   ├── agents/          # الوكلاء الذكيون
│   │   ├── crm/             # إدارة العملاء
│   │   └── approvals/       # مركز الموافقات
│   ├── lib/
│   │   ├── supabase/        # اتصال Supabase
│   │   └── utils.ts         # أدوات مساعدة
│   └── types/               # TypeScript types
├── supabase/
│   └── migrations/          # ملفات SQL
└── docs/                    # التوثيق
```

## المراحل

| المرحلة | الوصف | الحالة |
|---------|-------|--------|
| Phase 1 | Foundation (Auth, Layout, DB Schema) | ✅ مكتمل |
| Phase 2 | Dashboard + CRM + AI Command | ✅ مكتمل |
| Phase 3 | Projects + Tasks + Finance | 🔄 جزئي |
| Phase 4 | Approval Engine | 🔄 جزئي |
| Phase 5 | Full Agent Integration | ⏳ متوقف على API Keys |
| Phase 6 | Marketing + Content | ⏳ مخطط |
| Phase 7 | Integrations | ⏳ مخطط |

## الأمان

- المصادقة عبر Supabase Auth
- Row-Level Security على كل جداول البيانات
- الوكلاء لا ينفذون إجراءات خارجية بدون موافقة
- لا توجد بيانات حقيقية مخزنة في الكود
- تشفير credentials الخدمات الخارجية

## المتطلبات المفتوحة

- [ ] تفعيل OPENAI_API_KEY لتشغيل الوكلاء
- [ ] ربط Supabase وتطبيق migration
- [ ] إنشاء حساب المستخدم الأول في Supabase
- [ ] إعداد organization في قاعدة البيانات
