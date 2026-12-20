// ─── Status Colors Mapping — Snow Peak Editorial (Tương phản cao WCAG 2.2 AA) ─

export const statusColors: Record<string, { bg: string; text: string }> = {
  "Chờ thanh toán": { bg: "#FBF5EB", text: "#8A5308" },
  "Đã xác nhận": { bg: "#EEF4F9", text: "#1D4E78" },
  "Đang chuẩn bị": { bg: "#FBF5EB", text: "#8A5308" },
  "Sẵn sàng nhận": { bg: "#EFF7F2", text: "#1D5C3F" },
  "Đang thuê": { bg: "#EEF4F9", text: "#143959" },
  "Đã nhận trả": { bg: "#EFF7F2", text: "#1D5C3F" },
  "Chờ đối soát": { bg: "#F6F6F3", text: "#575753" },
  "Hoàn tất": { bg: "#EFF7F2", text: "#1D5C3F" },
  "Hết hạn": { bg: "#FCF1F1", text: "#9B2C2C" },
  "Khách hủy": { bg: "#F6F6F3", text: "#6C6C67" },
  "Cửa hàng hủy": { bg: "#FCF1F1", text: "#9B2C2C" },
  "Trả một phần": { bg: "#FBF5EB", text: "#8A5308" },
};

/**
 * Bảng màu chuẩn hóa cho trạng thái cá thể thiết bị dùng chung các modal/tab kho
 */
export const equipmentStatusColors: Record<string, { bg: string; text: string; border: string }> = {
  "Sẵn sàng": { bg: "#EFF7F2", text: "#1D5C3F", border: "#CEE3D7" },
  "Đang thuê": { bg: "#EEF4F9", text: "#1D4E78", border: "#C2D4E3" },
  "Đang bảo trì": { bg: "#FBF5EB", text: "#8A5308", border: "#EBD7BA" },
  "Thất lạc": { bg: "#FCF1F1", text: "#9B2C2C", border: "#EBCACA" },
  "Ngừng sử dụng": { bg: "#F6F6F3", text: "#6C6C67", border: "#E4E4DE" },
};

export const getEquipmentStatusStyle = (status: string) =>
  equipmentStatusColors[status] || { bg: "#F6F6F3", text: "#575753", border: "#E4E4DE" };
