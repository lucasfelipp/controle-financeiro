export interface User {
  id: number;
  name: string;
  username: string;
  email: string | null;
  is_active: boolean;
  is_admin: boolean;
  created_at: string;
}

export interface Account {
  id: number;
  name: string;
  initial_balance: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: number;
  name: string;
  type: "income" | "expense";
  parent_id: number | null;
  color: string | null;
  icon: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Transaction {
  id: number;
  account_id: number;
  category_id: number | null;
  card_id: number | null;
  type: "income" | "expense";
  description: string;
  amount: string;
  paid_amount: string;
  transaction_date: string;
  competence_date: string;
  due_date: string | null;
  payment_date: string | null;
  status: "pending" | "paid" | "received" | "overdue" | "cancelled";
  notes: string | null;
  shares_count: number;
  attachments_count: number;
  is_invoice_payment: boolean;
  created_at: string;
}

export interface Card {
  id: number;
  name: string;
  institution: string | null;
  total_limit: string;
  used_limit: string;
  available_limit: string;
  current_invoice_amount: string;
  closing_day: number;
  due_day: number;
  color: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Recurrence {
  id: number;
  description: string;
  amount: string;
  type: "income" | "expense";
  account_id: number;
  category_id: number | null;
  due_day: number;
  start_date: string;
  end_date: string | null;
  is_active: boolean;
  shares_count: number;
  created_at: string;
}

export interface RecurrenceShareOut {
  id: number;
  recurrence_id: number;
  user_id: number;
  share_type: string;
  share_amount: string;
}

export interface Budget {
  id: number;
  category_id: number;
  category_name: string;
  amount: string;
  spent_amount: string;
  remaining_amount: string;
  percentage: number;
}

export interface Goal {
  id: number;
  name: string;
  target_amount: string;
  current_amount: string;
  deadline: string | null;
  percentage: number;
}

export interface DashboardIndicators {
  current_balance: string;
  income_received: string;
  expenses_paid: string;
  expenses_pending: string;
  expenses_overdue: string;
  projected_balance: string;
  savings: string;
  income_committed_percentage: number;
}

export interface CategoryTotal {
  category_id: number | null;
  category_name: string;
  total: string;
}

export interface MonthlyEvolution {
  month: string;
  label: string;
  income: string;
  expense: string;
}

export interface FixedVsVariable {
  fixed: string;
  variable: string;
}

export interface CardSummary {
  card_id: number;
  name: string;
  color: string | null;
  total_limit: string;
  used_limit: string;
  current_invoice: string;
}

export interface UpcomingBill {
  id: number;
  description: string;
  amount: string;
  remaining: string;
  due_date: string;
  status: string;
}

export interface RecentTransaction {
  id: number;
  description: string;
  amount: string;
  type: string;
  date: string;
  status: string;
}

export interface BudgetAlert {
  category_name: string;
  amount: string;
  spent: string;
  percentage: number;
}

export interface SharedReceivedItem {
  transaction_id: number;
  description: string;
  total_amount: string;
  my_share: string;
  owner_id: number;
  owner_name: string;
  owner_username: string;
  transaction_date: string;
  transaction_status: string;
}

export interface SharedSentItem {
  transaction_id: number;
  description: string;
  total_amount: string;
  my_portion: string;
  others_share: string;
  shares_count: number;
  transaction_date: string;
}

export interface SharedReceivedSummary {
  count: number;
  total: string;
  items: SharedReceivedItem[];
}

export interface SharedSentSummary {
  count: number;
  total_full: string;
  total_my_portion: string;
  total_others_share: string;
  items: SharedSentItem[];
}

export interface DashboardData {
  reference_month: string;
  indicators: DashboardIndicators;
  expenses_by_category: CategoryTotal[];
  monthly_evolution: MonthlyEvolution[];
  fixed_vs_variable: FixedVsVariable;
  cards_summary: CardSummary[];
  upcoming_bills: UpcomingBill[];
  recent_transactions: RecentTransaction[];
  budget_alerts: BudgetAlert[];
  shared_received: SharedReceivedSummary;
  shared_sent: SharedSentSummary;
}

export interface InvoiceTransaction {
  id: number;
  description: string;
  amount: string;
  date: string;
}

export interface InvoiceSummary {
  card_id: number;
  month_year: string;
  total_amount: string;
  pending_amount: string;
  status: "open" | "paid";
  transactions: InvoiceTransaction[];
}

export interface ShareableUser {
  id: number;
  name: string;
  username: string;
}

export interface ShareOut {
  id: number;
  transaction_id: number;
  user_id: number;
  share_type: string;
  share_amount: string;
}

export interface PairBalance {
  from_user_id: number;
  from_user_name: string;
  to_user_id: number;
  to_user_name: string;
  amount: string;
}

export interface SharedExpenseShare {
  user_id: number;
  name: string;
  username: string;
  share_amount: string;
}

export interface SharedExpenseItem {
  transaction_id: number;
  description: string;
  total_amount: string;
  transaction_date: string;
  transaction_status: string;
  paid_by_user_id: number;
  paid_by_user_name: string;
  paid_by_username: string;
  my_share: string;
  others_share: string;
  shares: SharedExpenseShare[];
}

export interface PerUserSharedSummary {
  user_id: number;
  name: string;
  username: string;
  paid_amount: string;
  share_amount: string;
  net_balance: string;
}

export interface SharedDashboard {
  group_user_ids: number[];
  shared_expenses_count: number;
  shared_expenses_total: string;
  my_total_share: string;
  others_total_share: string;
  my_paid_amount: string;
  my_net_balance: string;
  per_user: PerUserSharedSummary[];
}

export interface TransactionSuggestion {
  description: string;
  category_id: number | null;
  category_name: string | null;
  account_id: number;
  type: "income" | "expense";
  amount: string;
}

export interface Attachment {
  id: number;
  transaction_id: number;
  original_filename: string;
  content_type: string;
  size_bytes: number;
  created_at: string;
}