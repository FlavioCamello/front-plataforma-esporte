import { EventStatus } from './event.model';

export interface AdminEventListItem {
  id: string;
  name: string;
  slug: string;
  sportType: string;
  startsAt?: string | null;
  endsAt?: string | null;
  timezone: string;
  status: EventStatus;
  venueName?: string | null;
  city?: string | null;
  state?: string | null;
  categoriesCount: number;
  updatedAtUtc?: string | null;
  organizerId: string;
  organizerName: string;
  organizerEmail?: string;
  organizerVerified?: boolean;
  submittedForReviewAtUtc?: string | null;
  platformFeePercent?: number;
}

export interface UpdateEventPlatformFeeResult {
  eventId: string;
  platformFeePercent: number;
}

export interface PagedAdminEventList {
  items: AdminEventListItem[];
  total: number;
  skip: number;
  take: number;
}

export interface PlatformFinanceEvent {
  eventId: string;
  eventName: string;
  organizerName: string;
  status: string;
  confirmedCount: number;
  receivedAmount: number;
  platformFeeAmount: number;
  organizerAmount: number;
  pendingAmount: number;
  withdrawalsRequestedAmount: number;
  withdrawalsPaidAmount: number;
}

export interface PlatformFinance {
  receivedAmount: number;
  platformFeeAmount: number;
  organizerAmount: number;
  pendingAmount: number;
  withdrawalsRequestedAmount: number;
  withdrawalsPaidAmount: number;
  events: PlatformFinanceEvent[];
}

export interface AdminWithdrawal {
  id: string;
  eventId: string;
  eventName: string;
  organizerName: string;
  organizerEmail: string;
  amount: number;
  status: string;
  requestedAtUtc: string;
  paidAtUtc?: string | null;
  hasReceipt: boolean;
  receiptFileName?: string | null;
}
