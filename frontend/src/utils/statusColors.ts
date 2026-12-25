// ─── Status Colors Mapping — Retro Camp Pop (Tương phản cao WCAG 2.2 AA) ────

export const statusColors: Record<string, { bg: string; text: string }> = {
  "Chờ thanh toán": { bg: "#FFF4D6", text: "#92400E" },
  "Đã xác nhận": { bg: "#E0F2FE", text: "#075985" },
  "Đang chuẩn bị": { bg: "#FFEDD5", text: "#9A3412" },
  "Sẵn sàng nhận": { bg: "#DCFCE7", text: "#166534" },
  "Đang thuê": { bg: "#CCFBF1", text: "#115E59" },
  "Đã nhận trả": { bg: "#DCFCE7", text: "#166534" },
  "Chờ đối soát": { bg: "#FEF3C7", text: "#92400E" },
  "Hoàn tất": { bg: "#DCFCE7", text: "#14532D" },
  "Hết hạn": { bg: "#FEE2E2", text: "#991B1B" },
  "Khách hủy": { bg: "#F3EFE4", text: "#57534E" },
  "Cửa hàng hủy": { bg: "#FEE2E2", text: "#991B1B" },
  "Trả một phần": { bg: "#FFEDD5", text: "#C2410C" },
};

/**
 * Bảng màu chuẩn hóa cho trạng thái cá thể thiết bị dùng chung các modal/tab kho
 */
export const equipmentStatusColors: Record<string, { bg: string; text: string; border: string }> = {
  "Sẵn sàng": { bg: "#DCFCE7", text: "#166534", border: "#86EFAC" },
  "Đang thuê": { bg: "#E0F2FE", text: "#075985", border: "#7DD3FC" },
  "Đang bảo trì": { bg: "#FFEDD5", text: "#9A3412", border: "#FDBA74" },
  "Thất lạc": { bg: "#FEE2E2", text: "#991B1B", border: "#FCA5A5" },
  "Ngừng sử dụng": { bg: "#F3EFE4", text: "#57534E", border: "#DDD4C2" },
};

export const getEquipmentStatusStyle = (status: string) =>
  equipmentStatusColors[status] || { bg: "#F3EFE4", text: "#4E584B", border: "#DDD4C2" };
