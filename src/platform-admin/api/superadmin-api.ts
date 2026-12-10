import { platformRequest, type PlatformApproval } from './platform-admin-api';

export type Paged<T> = {
  data: T[];
  pagination: { page: number; limit: number; total: number; pages: number };
};

export type AdminUser = {
  _id: string;
  fullName: string;
  email: string;
  role: string;
  status: string;
  isActive: boolean;
  phone?: string;
  createdAt?: string;
};

export type UserDetail = {
  user: AdminUser;
  memberships: {
    _id: string;
    role: string;
    isActive: boolean;
    businessId?: { _id: string; name: string; status: string } | string;
    outletId?: { _id: string; name: string } | string;
  }[];
  activeSessions: number;
  customerLinks: number;
};

export type CustomerRow = {
  id: string;
  userId: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  businessId: string;
  businessName: string | null;
  isActive: boolean;
  totalSpent: number;
  outstanding: number;
};

export type CustomerDetail = Omit<CustomerRow, 'userId'> & {
  joinedAt: string | null;
  tags: string[];
  receivables: {
    _id: string;
    originalAmount: number;
    outstandingAmount: number;
    dueDate?: string;
    status: string;
  }[];
};

export type TenantOverview = {
  business: { id: string; name: string; status: string; currency: string; createdAt: string };
  subscription: {
    plan: { id: string; name: string; price: number } | null;
    start: string | null;
    end: string | null;
    daysRemaining: number | null;
    expired: boolean;
  };
  counts: { outlets: number; products: number; customers: number; staffByRole: Record<string, number> };
  sales: { last30Days: { count: number; total: number }; lastSaleAt: string | null };
  receivables: { openCount: number; outstanding: number };
};

export type AuditEntry = {
  _id: string;
  action: string;
  createdAt: string;
  metadata?: Record<string, unknown>;
  actorUserId?: { fullName?: string; email?: string } | string;
  targetBusinessId?: { name?: string } | string;
  targetUserId?: { fullName?: string; email?: string } | string;
};

export type HealthReport = {
  status: 'ok' | 'degraded';
  checkedAt: string;
  uptimeSeconds: number;
  nodeEnv: string;
  dependencies: {
    mongo: { state: string; ok: boolean };
    redis: { ok: boolean; ms: number; error?: string };
  };
  featureFlags: Record<string, boolean>;
  syncWorkerEnabled: boolean;
  approvals: { awaitingDecision: number };
  lastPlatformAction: { createdAt: string; action: string } | null;
};

function query(params: Record<string, string | number | undefined>) {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') q.set(key, String(value));
  });
  const qs = q.toString();
  return qs ? `?${qs}` : '';
}

export const superadminApi = {
  // Approvals
  listApprovals: (params: { status?: string; page?: number } = {}) =>
    platformRequest<Paged<PlatformApproval>>(`/approvals${query(params)}`),
  approve: (id: string, note?: string) =>
    platformRequest<PlatformApproval>(`/approvals/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
  rejectApproval: (id: string, reason: string) =>
    platformRequest<PlatformApproval>(`/approvals/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Users
  listUsers: (params: { search?: string; status?: string; role?: string; page?: number } = {}) =>
    platformRequest<Paged<AdminUser>>(`/users${query(params)}`),
  getUser: (id: string) => platformRequest<UserDetail>(`/users/${id}`),
  suspendUser: (id: string, reason: string) =>
    platformRequest<UserDetail>(`/users/${id}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  reactivateUser: (id: string, reason: string) =>
    platformRequest<UserDetail>(`/users/${id}/reactivate`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  revokeUserSessions: (id: string, reason: string) =>
    platformRequest<{ sessionsRevoked: number }>(`/users/${id}/revoke-sessions`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  sendUserPasswordReset: (id: string, reason: string) =>
    platformRequest<{ message: string }>(`/users/${id}/password-reset`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Customers of businesses
  listCustomers: (params: { search?: string; businessId?: string; page?: number } = {}) =>
    platformRequest<Paged<CustomerRow>>(`/customers${query(params)}`),
  getCustomer: (id: string) => platformRequest<CustomerDetail>(`/customers/${id}`),
  revealCustomer: (id: string, reason: string) =>
    platformRequest<{ name: string | null; email: string | null; phone: string | null }>(
      `/customers/${id}/reveal`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    ),

  // Tenant workspace
  tenantOverview: (id: string) => platformRequest<TenantOverview>(`/businesses/${id}/overview`),
  tenantMemberships: (id: string) =>
    platformRequest<UserDetail['memberships']>(`/businesses/${id}/memberships`),
  tenantActivity: (id: string) =>
    platformRequest<{ _id: string; action: string; description: string; createdAt: string }[]>(
      `/businesses/${id}/activity`
    ),

  // Audit and health
  listAudit: (params: {
    action?: string;
    businessId?: string;
    userId?: string;
    from?: string;
    to?: string;
    page?: number;
  } = {}) => platformRequest<Paged<AuditEntry>>(`/audit${query(params)}`),
  health: () => platformRequest<HealthReport>('/health'),
};
