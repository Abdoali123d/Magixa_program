// ─────────────────────────────────────────────
// MAGIXA AI — Core Type Definitions
// ─────────────────────────────────────────────

export type UserRole = 'owner' | 'admin' | 'member'

export type AgentStatus = 'active' | 'disabled' | 'error'

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'expired' | 'changes_requested'

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical'

export type LeadStatus =
  | 'NEW'
  | 'RESEARCHED'
  | 'QUALIFIED'
  | 'CONTACTED'
  | 'REPLIED'
  | 'INTERESTED'
  | 'MEETING_REQUESTED'
  | 'PROPOSAL_SENT'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'
  | 'NOT_INTERESTED'
  | 'FOLLOW_UP_LATER'

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled'

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'cancelled'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export type ContentStatus = 'draft' | 'review' | 'approved' | 'scheduled' | 'published' | 'archived'

export type IntegrationStatus = 'not_connected' | 'connected' | 'requires_auth' | 'error' | 'disabled'

// ── Organization ──────────────────────────────
export interface Organization {
  id: string
  name: string
  slug: string
  logo_url?: string
  website?: string
  industry?: string
  timezone: string
  default_language: 'ar' | 'en'
  created_at: string
  updated_at: string
}

// ── User ──────────────────────────────────────
export interface Profile {
  id: string
  full_name: string
  avatar_url?: string
  email: string
  phone?: string
  created_at: string
  updated_at: string
}

export interface OrganizationMember {
  id: string
  organization_id: string
  user_id: string
  role: UserRole
  invited_by?: string
  joined_at: string
  profile?: Profile
}

// ── Agent ─────────────────────────────────────
export interface Agent {
  id: string
  organization_id: string
  name: string
  slug: string
  description: string
  status: AgentStatus
  system_prompt: string
  allowed_tools: string[]
  permission_level: UserRole
  last_active_at?: string
  created_at: string
  updated_at: string
}

export interface AgentExecution {
  id: string
  organization_id: string
  agent_id: string
  initiated_by: string
  status: 'running' | 'completed' | 'failed' | 'cancelled'
  input: Record<string, unknown>
  output?: Record<string, unknown>
  error?: string
  tokens_used?: number
  started_at: string
  completed_at?: string
}

// ── Approval ──────────────────────────────────
export interface ApprovalRequest {
  id: string
  organization_id: string
  agent_id: string
  initiated_by: string
  action_type: string
  action_description: string
  parameters: Record<string, unknown>
  risk_level: RiskLevel
  reason: string
  expected_outcome: string
  external_service?: string
  status: ApprovalStatus
  expires_at?: string
  created_at: string
  updated_at: string
  decisions?: ApprovalDecision[]
}

export interface ApprovalDecision {
  id: string
  approval_request_id: string
  decided_by: string
  decision: 'approved' | 'rejected' | 'changes_requested'
  notes?: string
  decided_at: string
}

// ── CRM ───────────────────────────────────────
export interface Lead {
  id: string
  organization_id: string
  business_name: string
  business_category?: string
  location?: string
  website?: string
  phone?: string
  email?: string
  contact_name?: string
  source_url?: string
  potential_problem?: string
  suggested_service?: string
  status: LeadStatus
  confidence_score?: number
  score?: number
  researched_at?: string
  last_contacted_at?: string
  notes?: string
  is_blocked: boolean
  assigned_to?: string
  created_at: string
  updated_at: string
}

export interface Customer {
  id: string
  organization_id: string
  company_name: string
  industry?: string
  website?: string
  address?: string
  notes?: string
  created_at: string
  updated_at: string
}

export interface Contact {
  id: string
  organization_id: string
  customer_id?: string
  lead_id?: string
  full_name: string
  title?: string
  email?: string
  phone?: string
  whatsapp?: string
  linkedin_url?: string
  is_primary: boolean
  created_at: string
  updated_at: string
}

export interface SalesOpportunity {
  id: string
  organization_id: string
  lead_id?: string
  customer_id?: string
  title: string
  description?: string
  value_egp?: number
  probability?: number
  status: LeadStatus
  expected_close_date?: string
  assigned_to?: string
  created_at: string
  updated_at: string
}

// ── Project ───────────────────────────────────
export interface Project {
  id: string
  organization_id: string
  customer_id?: string
  name: string
  description?: string
  scope?: string
  status: ProjectStatus
  priority: TaskPriority
  start_date?: string
  deadline?: string
  budget_egp?: number
  actual_cost_egp?: number
  created_at: string
  updated_at: string
}

export interface Task {
  id: string
  organization_id: string
  project_id?: string
  parent_task_id?: string
  title: string
  description?: string
  status: TaskStatus
  priority: TaskPriority
  assigned_to?: string
  due_date?: string
  created_at: string
  updated_at: string
}

// ── Content ───────────────────────────────────
export interface ContentItem {
  id: string
  organization_id: string
  platform: 'facebook' | 'instagram' | 'linkedin' | 'tiktok' | 'threads'
  objective?: string
  target_audience?: string
  hook?: string
  body: string
  caption?: string
  cta?: string
  visual_direction?: string
  hashtags?: string[]
  language: 'ar' | 'en'
  status: ContentStatus
  scheduled_at?: string
  published_at?: string
  created_by: string
  created_at: string
  updated_at: string
}

// ── Finance ───────────────────────────────────
export interface FinancialTransaction {
  id: string
  organization_id: string
  type: 'income' | 'expense'
  amount_egp: number
  category: string
  description: string
  project_id?: string
  reference?: string
  transaction_date: string
  recorded_by: string
  created_at: string
  updated_at: string
}

// ── Notification ──────────────────────────────
export interface Notification {
  id: string
  organization_id: string
  user_id: string
  type: string
  title: string
  body: string
  link?: string
  is_read: boolean
  created_at: string
}

// ── Audit ─────────────────────────────────────
export interface AuditLog {
  id: string
  organization_id: string
  actor_id: string
  agent_id?: string
  action: string
  resource_type: string
  resource_id?: string
  metadata?: Record<string, unknown>
  ip_address?: string
  created_at: string
}

// ── Dashboard Stats ───────────────────────────
export interface DashboardStats {
  total_leads: number
  qualified_leads: number
  active_customers: number
  open_opportunities: number
  pending_approvals: number
  active_projects: number
  overdue_tasks: number
  upcoming_deadlines: number
  recorded_revenue_egp: number | null
  recorded_expenses_egp: number | null
  finance_access: boolean
}
