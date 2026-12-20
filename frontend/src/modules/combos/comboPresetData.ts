import type { PresetCombo } from "./comboPresets";

/**
 * 4 bộ Combo mẫu cố định được biên tập theo nhu cầu thực tế,
 * khớp động với 7 danh mục PostgreSQL thông qua từ khóa không dấu.
 */
export const COMBO_PRESETS: readonly PresetCombo[] = [
  {
    id: "couple-weekend",
    name: "Cặp đôi cuối tuần",
    badge: "Phổ biến nhất",
    peopleLabel: "2 người",
    tripType: "Cắm trại hồ / đồi thông 2N1Đ",
    packScale: "Vừa cốp sedan · ~9 kg",
    summary: "Gọn nhẹ vừa cốp xe, đủ lều chống mưa, đèn ấm, bếp mini và túi ngủ đôi.",
    highlight: "Dựng trại trong 10 phút",
    recommendedDays: 2,
    slots: [
      { id: "tent", label: "Lều chống mưa", categoryKeywords: ["leu", "bat"], nameKeywords: ["4 nguoi", "leu"], defaultQty: 1 },
      { id: "lantern", label: "Đèn tạo không khí", categoryKeywords: ["den", "ban ghe"], nameKeywords: ["den", "led"], requireNameMatch: true, defaultQty: 1 },
      { id: "stove", label: "Bếp nấu gọn nhẹ", categoryKeywords: ["bep", "nau"], nameKeywords: ["bep"], defaultQty: 1 },
      { id: "sleeping", label: "Túi ngủ giữ nhiệt", categoryKeywords: ["tui ngu", "dem", "ngu"], nameKeywords: ["tui ngu"], defaultQty: 2 },
    ],
  },
  {
    id: "family-4",
    name: "Gia đình 4 người",
    badge: "Đủ tiện nghi",
    peopleLabel: "4–6 người",
    tripType: "Dã ngoại cuối tuần / Đà Lạt",
    packScale: "Gọn cốp SUV / 7 chỗ · ~18 kg",
    summary: "Không gian sinh hoạt rộng rãi cho cả nhà kèm ghế ngồi, bếp nấu ăn và trạm sạc dự phòng.",
    highlight: "Phù hợp có trẻ nhỏ",
    recommendedDays: 2,
    slots: [
      { id: "family-tent", label: "Lều rộng gia đình", categoryKeywords: ["leu", "bat"], nameKeywords: ["4 nguoi", "6 nguoi", "leu"], defaultQty: 1 },
      { id: "chairs", label: "Ghế xếp thư giãn", categoryKeywords: ["ban ghe", "den"], nameKeywords: ["ghe"], requireNameMatch: true, defaultQty: 2 },
      { id: "family-stove", label: "Bếp ga dã ngoại", categoryKeywords: ["bep", "nau"], nameKeywords: ["bep"], defaultQty: 1 },
      { id: "family-lantern", label: "Đèn bão LED", categoryKeywords: ["ban ghe", "den"], nameKeywords: ["den", "led"], requireNameMatch: true, defaultQty: 1 },
      { id: "power", label: "Trạm sạc ngoài trời", categoryKeywords: ["phu kien", "nang luong", "sac"], nameKeywords: ["sac", "ecoflow"], defaultQty: 1 },
    ],
  },
  {
    id: "trekking-light",
    name: "Trekking gọn nhẹ",
    badge: "Siêu nhẹ",
    peopleLabel: "1–2 người",
    tripType: "Leo núi / Băng rừng 2N1Đ",
    packScale: "Balo 45L · ~4.8 kg",
    summary: "Ưu tiên balo trợ lực, gậy carbon giảm lực gối, túi ngủ nén gọn và bếp mini đun nước.",
    highlight: "Tối ưu trọng lượng hành lý",
    recommendedDays: 2,
    slots: [
      { id: "backpack", label: "Balo trợ lực", categoryKeywords: ["balo", "trekking", "gay"], nameKeywords: ["balo"], requireNameMatch: true, defaultQty: 1 },
      { id: "poles", label: "Gậy leo núi carbon", categoryKeywords: ["balo", "trekking", "gay"], nameKeywords: ["gay"], requireNameMatch: true, defaultQty: 1 },
      { id: "trek-sleep", label: "Túi ngủ nén gọn", categoryKeywords: ["tui ngu", "dem", "ngu"], nameKeywords: ["tui ngu"], defaultQty: 1 },
      { id: "trek-stove", label: "Bếp ga gấp gọn", categoryKeywords: ["bep", "nau"], nameKeywords: ["bep"], defaultQty: 1 },
    ],
  },
  {
    id: "glamping-chill",
    name: "Glamping chill sang trọng",
    badge: "Trải nghiệm cao cấp",
    peopleLabel: "4–6 người",
    tripType: "Nghỉ dưỡng ngoài trời 2–3 ngày",
    packScale: "Gọn cốp SUV · ~24 kg",
    summary: "Lều Glamping dựng nhanh đứng thoải mái, ghế Kermit, đèn vintage vàng ấm và nguồn điện AC.",
    highlight: "Đẹp ảnh & đầy đủ điện",
    recommendedDays: 2,
    slots: [
      { id: "glamp-tent", label: "Lều Glamping rộng", categoryKeywords: ["leu", "bat"], nameKeywords: ["glamping", "6 nguoi", "village"], defaultQty: 1 },
      { id: "glamp-chairs", label: "Ghế Kermit gỗ", categoryKeywords: ["ban ghe", "den"], nameKeywords: ["ghe", "kermit"], requireNameMatch: true, defaultQty: 2 },
      { id: "glamp-lantern", label: "Đèn LED vintage", categoryKeywords: ["ban ghe", "den"], nameKeywords: ["den", "vintage", "barebones", "led"], requireNameMatch: true, defaultQty: 1 },
      { id: "glamp-power", label: "Trạm sạc EcoFlow", categoryKeywords: ["phu kien", "nang luong", "sac"], nameKeywords: ["sac", "ecoflow"], defaultQty: 1 },
      { id: "glamp-sleep", label: "Túi ngủ lông ngỗng", categoryKeywords: ["tui ngu", "dem", "ngu"], nameKeywords: ["tui ngu"], defaultQty: 2 },
    ],
  },
];
