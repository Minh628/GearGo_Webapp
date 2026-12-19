import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { NavigateFunction } from "react-router";
import type {
  AppNotification,
  AuditLogEntry,
  CartItem,
  Category,
  CustomerAccount,
  Equipment,
  FinancialAdjustment,
  ImportReceipt,
  MaintenanceReceipt,
  Order,
  PolicyVersion,
  Product,
  Promotion,
  RentalPolicyConfig,
  Review,
  Role,
  StaffAccount,
  StockAdjustmentReceipt,
  Supplier,
} from "../../store";

export interface UseBootstrapDataParams {
  role: Role;
  // [BOOT-02]/[BOOT-03]: fingerprint quyền và kiểm permission trước khi gọi API quản trị.
  currentUser: { id?: string; name: string; permissions?: string[] } | null;
  pathnameRef: MutableRefObject<string>;
  categoriesRef: MutableRefObject<Category[]>;
  setRole: Dispatch<SetStateAction<Role>>;
  navigate: NavigateFunction;
  setCurrentUser: Dispatch<
    SetStateAction<{
      id?: string;
      username?: string;
      name: string;
      email: string;
      phone: string;
      role: Role;
      permissions?: string[];
      address?: string;
      avatarUrl?: string;
    } | null>
  >;
  setAuthLoading: Dispatch<SetStateAction<boolean>>;
  setPermissionNotice: Dispatch<SetStateAction<string | null>>;
  setCategories: Dispatch<SetStateAction<Category[]>>;
  setProducts: Dispatch<SetStateAction<Product[]>>;
  setCart: Dispatch<SetStateAction<CartItem[]>>;
  setAppliedPromoCode: Dispatch<SetStateAction<string>>;
  setPickupDate: Dispatch<SetStateAction<string>>;
  setReturnDate: Dispatch<SetStateAction<string>>;
  setOrders: Dispatch<SetStateAction<Order[]>>;
  setEquipment: Dispatch<SetStateAction<Equipment[]>>;
  setMaintenanceReceipts: Dispatch<SetStateAction<MaintenanceReceipt[]>>;
  setStockAdjustments: Dispatch<SetStateAction<StockAdjustmentReceipt[]>>;
  setSuppliers: Dispatch<SetStateAction<Supplier[]>>;
  setImportReceipts: Dispatch<SetStateAction<ImportReceipt[]>>;
  setPromotions: Dispatch<SetStateAction<Promotion[]>>;
  setPolicyVersions: Dispatch<SetStateAction<PolicyVersion[]>>;
  setPolicies: Dispatch<SetStateAction<RentalPolicyConfig>>;
  setReviews: Dispatch<SetStateAction<Review[]>>;
  setNotifications: Dispatch<SetStateAction<AppNotification[]>>;
  setUnreadNotificationCount: Dispatch<SetStateAction<number>>;
  setAuditLogs: Dispatch<SetStateAction<AuditLogEntry[]>>;
  setStaffAccounts: Dispatch<SetStateAction<StaffAccount[]>>;
  setCustomers: Dispatch<SetStateAction<CustomerAccount[]>>;
  setFinancialAdjustments: Dispatch<SetStateAction<FinancialAdjustment[]>>;
}
