import type {
  Role,
  OrderStatus,
  ShippingType,
  ServiceType,
  DocumentType,
  RiskLevel,
} from '@prisma/client';

export type { Role, OrderStatus, ShippingType, ServiceType, DocumentType, RiskLevel };

/** Standard API envelope returned by every route. */
export interface ApiResponse<T> {
  data: T | null;
  error: string | null;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface ShipmentDTO {
  id: string;
  cargoName: string;
  hsCode: string | null;
  quantity: number;
  netWeight: number;
  grossWeight: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  cbm: number;
  isDangerous: boolean;
  riskLevel: RiskLevel;
}

export interface DocumentDTO {
  id: string;
  fileType: DocumentType;
  filePath: string;
  extractedJson: unknown;
  createdAt: string;
}

export interface ApprovalDTO {
  id: string;
  expertId: string;
  approvedPriceUsd: number;
  notes: string | null;
  approvedAt: string;
}

export interface OrderDTO {
  id: string;
  userId: string;
  originCity: string;
  destinationCity: string;
  shippingType: ShippingType;
  serviceType: ServiceType;
  status: OrderStatus;
  totalPriceUsd: number;
  totalPriceIrr: number;
  depositAmount: number;
  finalAmount: number;
  createdAt: string;
  user?: { id: string; name: string; email: string };
  shipments?: ShipmentDTO[];
  documents?: DocumentDTO[];
  approval?: ApprovalDTO | null;
}

export interface PricingRuleDTO {
  id: string;
  originCity: string;
  serviceType: ServiceType;
  shippingType: ShippingType;
  baseRatePerCbm: number;
  minCharge: number;
  cargoFactor: number;
  dangerFactor: number;
}

export interface DashboardStats {
  totalOrders: number;
  pendingApprovals: number;
  totalRevenueUsd: number;
  statusBreakdown: Record<OrderStatus, number>;
  recentOrders: OrderDTO[];
}

export const ORIGIN_CITIES = ["Xi'an", 'Shenzhen'] as const;

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  'DRAFT',
  'PENDING_REVIEW',
  'APPROVED',
  'PAID',
  'SHIPPED',
  'DELIVERED',
];
