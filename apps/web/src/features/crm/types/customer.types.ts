export type CustomerType = "INDIVIDUAL" | "BUSINESS";

export type CustomerStatus = "LEAD" | "PROSPECT" | "CUSTOMER" | "INACTIVE";

export type CustomerSource =
  | "WEBSITE"
  | "SOCIAL_MEDIA"
  | "MARKETPLACE"
  | "REFERRAL"
  | "WALK_IN"
  | "OTHER";

export type CustomerActivityType =
  | "CREATED"
  | "UPDATED"
  | "STATUS_CHANGED"
  | "NOTE_ADDED"
  | "EMAIL"
  | "CALL"
  | "MEETING"
  | "OTHER";

export interface CrmUserSummary {
  id: string;
  name: string;
  email?: string;
  avatarUrl?: string | null;
}

export interface Tag {
  id: string;
  organizationId: string;
  name: string;
  color: string | null;
  createdAt: string;
  updatedAt: string;
  _count?: {
    customerTags: number;
  };
}

export interface CustomerTagRelation {
  organizationId: string;
  customerId: string;
  tagId: string;
  tag: {
    id: string;
    name: string;
    color: string | null;
  };
}

export interface CustomerNote {
  id: string;
  organizationId: string;
  customerId: string;
  userId: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  user: CrmUserSummary;
}

export interface CustomerActivity {
  id: string;
  organizationId: string;
  customerId: string;
  userId: string | null;
  type: CustomerActivityType;
  title: string;
  description: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
  user: CrmUserSummary | null;
}

export interface Customer {
  id: string;
  organizationId: string;
  customerType: CustomerType;
  name: string;
  companyName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  country: string;
  source: CustomerSource | null;
  sourceDetail: string | null;
  status: CustomerStatus;
  assignedToId: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  assignedTo?: CrmUserSummary | null;
  customerTags: CustomerTagRelation[];
}

export interface CustomerDetail extends Customer {
  notes: CustomerNote[];
  activities: CustomerActivity[];
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface CustomerListResponse {
  items: Customer[];
  pagination: PaginationMeta;
}

export interface CrmOverview {
  totalCustomers: number;
  newLeads: number;
  prospects: number;
  activeCustomers: number;
  inactiveCustomers: number;
}

export interface DuplicateCandidate {
  id: string;
  name: string;
  matchedFields: Array<"email" | "phone">;
}

export interface DuplicateMeta {
  duplicateWarning: boolean;
  possibleDuplicates: DuplicateCandidate[];
}

export interface CustomerMutationResult {
  customer: Customer;
  duplicateMeta: DuplicateMeta;
}

export interface CustomerQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: CustomerStatus | "";
  type?: CustomerType | "";
  source?: CustomerSource | "";
  tag?: string;
  sort?: "createdAt" | "updatedAt" | "name" | "status";
  order?: "asc" | "desc";
}

export interface CreateCustomerPayload {
  customerType: CustomerType;
  name: string;
  companyName?: string;
  email?: string;
  phone?: string;
  address?: string;
  city?: string;
  country?: string;
  source?: CustomerSource;
  sourceDetail?: string;
  status?: CustomerStatus;
  tagIds?: string[];
}

export interface UpdateCustomerPayload {
  customerType?: CustomerType;
  name?: string;
  companyName?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  city?: string | null;
  country?: string;
  source?: CustomerSource | null;
  sourceDetail?: string | null;
  status?: CustomerStatus;
  tagIds?: string[];
}

export const CUSTOMER_STATUS_LABELS: Record<CustomerStatus, string> = {
  LEAD: "Lead",
  PROSPECT: "Prospect",
  CUSTOMER: "Customer",
  INACTIVE: "Inactive",
};

export const CUSTOMER_TYPE_LABELS: Record<CustomerType, string> = {
  INDIVIDUAL: "Individual",
  BUSINESS: "Business",
};

export const CUSTOMER_SOURCE_LABELS: Record<CustomerSource, string> = {
  WEBSITE: "Website",
  SOCIAL_MEDIA: "Social Media",
  MARKETPLACE: "Marketplace",
  REFERRAL: "Referral",
  WALK_IN: "Walk-in",
  OTHER: "Other",
};
