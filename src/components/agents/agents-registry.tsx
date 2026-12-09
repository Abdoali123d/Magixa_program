'use client'

import { Bot, Shield, AlertTriangle, CheckCircle2, XCircle, Wrench, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

const AGENTS = [
  {
    id: 'ceo', name: 'CEO / Executive Agent', nameAr: 'المدير التنفيذي',
    description: 'يفهم الوضع العام للشركة ويحدد الأولويات ويحلل المخاطر',
    tools: ['company_data_read', 'reports_read', 'tasks_read'],
    permissionLevel: 'admin',
    status: 'needs_api',
    category: 'strategy',
  },
  {
    id: 'strategy', name: 'Business Strategy Agent', nameAr: 'وكيل الاستراتيجية',
    description: 'يبحث فرص الأعمال ويحلل السوق ويقيّم الأفكار الجديدة',
    tools: ['web_search', 'market_research', 'reports_read'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'strategy',
  },
  {
    id: 'lead-research', name: 'Lead Research Agent', nameAr: 'وكيل بحث العملاء',
    description: 'يبحث عملاء محتملين في الإسكندرية والسوق المصري عبر مصادر معتمدة',
    tools: ['web_search', 'leads_write', 'leads_read'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'sales',
  },
  {
    id: 'crm', name: 'CRM & Sales Agent', nameAr: 'وكيل CRM والمبيعات',
    description: 'يدير العملاء المحتملين ويتابع فرص المبيعات ويكتشف التكرار',
    tools: ['leads_read', 'leads_write', 'customers_read', 'opportunities_write'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'sales',
  },
  {
    id: 'sales-msg', name: 'Sales Message Agent', nameAr: 'وكيل الرسائل التسويقية',
    description: 'يكتب رسائل واتساب طبيعية بالعربية المصرية — مسودة فقط، لا يرسل',
    tools: ['leads_read', 'customers_read', 'messages_draft'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'sales',
  },
  {
    id: 'marketing', name: 'Marketing Strategy Agent', nameAr: 'وكيل التسويق',
    description: 'يخطط استراتيجيات التسويق العضوي والحملات منخفضة التكلفة',
    tools: ['web_search', 'content_read', 'campaigns_write'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'marketing',
  },
  {
    id: 'content', name: 'Content Creation Agent', nameAr: 'وكيل إنشاء المحتوى',
    description: 'ينشئ محتوى مخصصاً لكل منصة — فيسبوك، إنستغرام، لينكدإن، تيك توك',
    tools: ['content_write', 'brand_guidelines_read'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'marketing',
  },
  {
    id: 'linkedin', name: 'LinkedIn Agent', nameAr: 'وكيل لينكدإن',
    description: 'يحلل الصفحة ويجهز المنشورات — النشر يتطلب موافقة صريحة',
    tools: ['linkedin_read', 'content_draft'],
    permissionLevel: 'admin',
    status: 'needs_integration',
    category: 'marketing',
  },
  {
    id: 'support', name: 'Customer Support Agent', nameAr: 'وكيل دعم العملاء',
    description: 'ينظم الاستفسارات ويصنف الطلبات ويجهز الردود',
    tools: ['tickets_read', 'tickets_write', 'customers_read'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'operations',
  },
  {
    id: 'pm', name: 'Project Manager Agent', nameAr: 'وكيل إدارة المشاريع',
    description: 'يخطط المشاريع ويتابع المهام ويكتشف التأخير والعوائق',
    tools: ['projects_read', 'tasks_read', 'tasks_write', 'milestones_read'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'operations',
  },
  {
    id: 'architect', name: 'Software Architect Agent', nameAr: 'وكيل المعمار البرمجي',
    description: 'يحلل المتطلبات ويصمم الأنظمة ويوثق القرارات التقنية',
    tools: ['knowledge_read', 'projects_read', 'docs_write'],
    permissionLevel: 'admin',
    status: 'needs_api',
    category: 'technical',
  },
  {
    id: 'developer', name: 'Developer Agent', nameAr: 'وكيل التطوير',
    description: 'يساعد في الكود ويراجع التغييرات — لا وصول مباشر لقواعد الإنتاج',
    tools: ['code_read', 'code_draft', 'github_read'],
    permissionLevel: 'admin',
    status: 'needs_api',
    category: 'technical',
  },
  {
    id: 'qa', name: 'QA & Security Agent', nameAr: 'وكيل الجودة والأمان',
    description: 'يراجع الجودة ويكتشف الثغرات الأمنية ويجهز تقارير الإصدار',
    tools: ['code_read', 'tests_read', 'security_scan'],
    permissionLevel: 'admin',
    status: 'needs_api',
    category: 'technical',
  },
  {
    id: 'finance', name: 'Finance Agent', nameAr: 'وكيل المالية',
    description: 'يتابع الإيرادات والمصروفات ويعد التقارير المالية',
    tools: ['finance_read'],
    permissionLevel: 'admin',
    status: 'needs_api',
    category: 'finance',
  },
  {
    id: 'research', name: 'Research Agent', nameAr: 'وكيل البحث',
    description: 'يبحث التوثيق التقني ويقارن الأدوات ويلخص المصادر',
    tools: ['web_search', 'knowledge_write'],
    permissionLevel: 'member',
    status: 'needs_api',
    category: 'research',
  },
]

const CATEGORY_LABELS: Record<string, string> = {
  strategy: 'الاستراتيجية',
  sales: 'المبيعات',
  marketing: 'التسويق',
  operations: 'العمليات',
  technical: 'التقني',
  finance: 'المالية',
  research: 'البحث',
}

const categories = [...new Set(AGENTS.map(a => a.category))]

function StatusBadge({ status }: { status: string }) {
  if (status === 'active') return <Badge variant="green" className="text-[10px]"><CheckCircle2 className="h-3 w-3" /> نشط</Badge>
  if (status === 'needs_api') return <Badge variant="yellow" className="text-[10px]"><AlertTriangle className="h-3 w-3" /> يحتاج API</Badge>
  if (status === 'needs_integration') return <Badge variant="orange" className="text-[10px]"><Wrench className="h-3 w-3" /> يحتاج تكامل</Badge>
  return <Badge className="text-[10px]"><XCircle className="h-3 w-3" /> معطّل</Badge>
}

export function AgentsRegistry() {
  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">سجل الوكلاء الذكيين</h2>
          <p className="text-sm text-slate-500 mt-0.5">{AGENTS.length} وكيل متخصص</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <span className="text-xs text-cyan-300">
            للتفعيل المجاني: أضف <code className="font-mono bg-cyan-500/10 px-1 rounded">GROQ_API_KEY</code> في .env.local — سجّل على{' '}
            <a href="https://console.groq.com" target="_blank" rel="noopener noreferrer" className="underline">console.groq.com</a>
          </span>
        </div>
      </div>

      {categories.map(category => (
        <div key={category}>
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            {CATEGORY_LABELS[category]}
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {AGENTS.filter(a => a.category === category).map(agent => (
              <Card key={agent.id} className="hover:border-slate-700 transition-colors">
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <div className="h-8 w-8 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center">
                        <Bot className="h-4 w-4 text-cyan-400" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-slate-200">{agent.nameAr}</p>
                        <p className="text-[10px] text-slate-600">{agent.name}</p>
                      </div>
                    </div>
                    <StatusBadge status={agent.status} />
                  </div>
                  <p className="text-xs text-slate-400 mb-3 leading-relaxed">{agent.description}</p>
                  <div className="flex flex-wrap gap-1">
                    {agent.tools.slice(0, 3).map(tool => (
                      <span key={tool} className="text-[10px] rounded px-1.5 py-0.5 bg-slate-800 border border-slate-700 text-slate-500 font-mono">
                        {tool}
                      </span>
                    ))}
                    {agent.tools.length > 3 && (
                      <span className="text-[10px] rounded px-1.5 py-0.5 bg-slate-800 border border-slate-700 text-slate-600">
                        +{agent.tools.length - 3}
                      </span>
                    )}
                  </div>
                  <div className="mt-3 flex items-center gap-1.5">
                    <Shield className="h-3 w-3 text-slate-600" />
                    <span className="text-[10px] text-slate-600">
                      صلاحية: {agent.permissionLevel === 'admin' ? 'مدير' : 'عضو'}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
