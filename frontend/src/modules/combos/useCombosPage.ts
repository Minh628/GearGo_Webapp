import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "../../context/AppContext";
import type { Product } from "../../types";
import { ApiError, getAuthToken } from "../../services/apiClient";
import { rentalCartApi, type XuLyXungDotLich } from "../../services/api/rentalCartApi";
import { normalizeRentalSchedule, toIsoDateTime } from "../orders/customerUtils";
import {
  COMBO_PRESETS,
  calculateComboTotals,
  isComboStoreProduct,
  matchProductsForPreset,
  type ComboDraftItem,
  type PresetCombo,
} from "./comboPresets";

export type ComboPageStatus =
  | "browsing"
  | "customizing"
  | "submitting"
  | "conflict"
  | "added"
  | "error";

/**
 * Adapter/Hook quản lý màn hình /combos (Khối 1: Combo kho thật, Khối 2: Preset tùy chỉnh & thêm nguyên tử).
 */
export function useCombosPage() {
  const app = useApp();
  const [status, setStatus] = useState<ComboPageStatus>("browsing");
  const [selectedPresetId, setSelectedPresetId] = useState<string>(COMBO_PRESETS[0].id);
  const [draftItems, setDraftItems] = useState<ComboDraftItem[]>([]);
  const [hasCustomized, setHasCustomized] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [conflictMessage, setConflictMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [storeActionError, setStoreActionError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(() => Boolean(app.realApi && app.products.length === 0));
  const [catalogError, setCatalogError] = useState("");

  const datesSelected = app.hasValidRentalPeriod();
  const rentalDays = Math.max(1, app.getDays());
  const refreshCatalogRef = useRef(app.refreshCatalog);
  refreshCatalogRef.current = app.refreshCatalog;
  const getAvailableRef = useRef(app.getAvailable);
  getAvailableRef.current = app.getAvailable;

  const selectedPreset: PresetCombo = useMemo(
    () => COMBO_PRESETS.find((p) => p.id === selectedPresetId) ?? COMBO_PRESETS[0],
    [selectedPresetId]
  );

  const reloadCatalog = useCallback(async () => {
    if (!app.realApi || !refreshCatalogRef.current) return;
    setCatalogError("");
    setCatalogLoading(true);
    try {
      const range = datesSelected
        ? {
            gioNhan: toIsoDateTime(app.pickupDate, app.pickupHour || "09:00"),
            gioTra: toIsoDateTime(app.returnDate, app.returnHour || "09:00"),
          }
        : undefined;
      await refreshCatalogRef.current(range);
    } catch (err) {
      setCatalogError(err instanceof Error ? err.message : "Không thể tải danh sách thiết bị từ máy chủ.");
    } finally {
      setCatalogLoading(false);
    }
  }, [app.realApi, datesSelected, app.pickupDate, app.pickupHour, app.returnDate, app.returnHour]);

  useEffect(() => {
    if (!app.realApi) {
      setCatalogLoading(false);
      return;
    }
    const timer = window.setTimeout(() => { void reloadCatalog(); }, 200);
    return () => window.clearTimeout(timer);
  }, [app.realApi, reloadCatalog]);

  const storeCombos = useMemo(() => app.products.filter(isComboStoreProduct), [app.products]);
  const resolveAvail = useCallback(
    (product: Product) => {
      const direct = getAvailableRef.current(product.id);
      if (direct > 0 || app.realApi || datesSelected) return direct;
      // Ở chế độ demo khi khách chưa chọn lịch, getAvailable trả 0 theo hợp đồng kiểm tra trùng lịch;
      // ước lượng theo số thiết bị vật lý khả dụng để Khối 2 vẫn dựng đủ bộ mẫu thay vì hiển thị 0/4.
      const usableDemoUnits = app.equipment.filter(
        (e) =>
          e.productId === product.id &&
          !["Đang bảo trì", "Thất lạc", "Ngừng sử dụng"].includes(e.equipmentStatus)
      ).length;
      return usableDemoUnits > 0 ? usableDemoUnits : Math.max(0, product.availableCount ?? 0);
    },
    [app.realApi, datesSelected, app.equipment]
  );

  useEffect(() => {
    if (app.products.length === 0) return;
    if (!hasCustomized) {
      setDraftItems(matchProductsForPreset(selectedPreset, app.products, resolveAvail));
      return;
    }
    // Khi người dùng đã tùy chỉnh mà tồn kho đổi theo ngày, cập nhật lại trần maxAvailable
    setDraftItems((prev) =>
      prev.map((item) => {
        const latest = app.products.find((p) => p.id === item.product.id) ?? item.product;
        const avail = Math.min(99, Math.max(0, resolveAvail(latest)));
        return { ...item, product: latest, maxAvailable: avail, qty: avail > 0 ? Math.min(item.qty, avail) : item.qty };
      })
    );
  }, [app.products, selectedPreset, hasCustomized, resolveAvail]);

  const selectPreset = useCallback(
    (presetId: string) => {
      const target = COMBO_PRESETS.find((p) => p.id === presetId) ?? COMBO_PRESETS[0];
      setSelectedPresetId(target.id);
      setHasCustomized(false);
      setDraftItems(matchProductsForPreset(target, app.products, resolveAvail));
      setErrorMessage("");
      setConflictMessage("");
      setStatus("customizing");
    },
    [app.products, resolveAvail]
  );

  const resetCurrentPreset = useCallback(() => {
    setHasCustomized(false);
    setDraftItems(matchProductsForPreset(selectedPreset, app.products, resolveAvail));
    setErrorMessage("");
    setConflictMessage("");
    setStatus("customizing");
  }, [selectedPreset, app.products, resolveAvail]);

  const updateItemQty = useCallback((productId: string, delta: number) => {
    setHasCustomized(true);
    setErrorMessage("");
    setStatus("customizing");
    setDraftItems((prev) =>
      prev.map((item) => {
        if (item.product.id !== productId) return item;
        const cap = Math.max(1, Math.min(99, item.maxAvailable || 99));
        return { ...item, qty: Math.max(1, Math.min(cap, item.qty + delta)) };
      })
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setHasCustomized(true);
    setErrorMessage("");
    setStatus("customizing");
    setDraftItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const addProductToDraft = useCallback(
    (productId: string) => {
      const product = app.products.find((p) => p.id === productId);
      if (!product || product.status !== "active") return;
      const avail = Math.min(99, Math.max(0, resolveAvail(product)));
      if (avail <= 0) return;
      setHasCustomized(true);
      setErrorMessage("");
      setStatus("customizing");
      setDraftItems((prev) =>
        prev.some((i) => i.product.id === productId)
          ? prev
          : [...prev, { product, qty: 1, maxAvailable: avail, slotLabel: "Thêm theo nhu cầu" }]
      );
    },
    [app.products, resolveAvail]
  );

  const availableExtraProducts = useMemo(() => {
    const inDraft = new Set(draftItems.map((d) => d.product.id));
    return app.products.filter(
      (p) => p.status === "active" && !isComboStoreProduct(p) && !inDraft.has(p.id) && resolveAvail(p) > 0
    );
  }, [app.products, draftItems, resolveAvail]);

  const totals = useMemo(() => calculateComboTotals(draftItems, rentalDays), [draftItems, rentalDays]);

  const handleScheduleChange = useCallback(
    (nextPickup: string, nextReturn: string, changed: "pickup" | "return") => {
      const normalized = normalizeRentalSchedule(nextPickup, nextReturn, changed);
      app.setPickupDate(normalized.pickupDate);
      if (normalized.returnDate !== app.returnDate) app.setReturnDate(normalized.returnDate);
      setErrorMessage("");
      if (status === "added" || status === "error") setStatus("customizing");
    },
    [app, status]
  );

  const addStoreComboToCart = useCallback(
    async (productId: string) => {
      setStoreActionError("");
      app.addToCart(productId, 1);
      if (app.realApi && app.currentUser && getAuthToken() && /^\d+$/.test(productId)) {
        try {
          if (datesSelected) {
            await rentalCartApi.datThoiGian(
              toIsoDateTime(app.pickupDate, app.pickupHour || "09:00"),
              toIsoDateTime(app.returnDate, app.returnHour || "09:00")
            );
          }
          await rentalCartApi.themVaoGio(Number(productId), 1);
          await app.refreshCart?.();
        } catch (err) {
          setStoreActionError(err instanceof Error ? err.message : "Không thể đồng bộ gói Combo vào giỏ thuê.");
        }
      }
    },
    [app, datesSelected]
  );

  // Thêm toàn bộ bộ đồ tùy chỉnh nguyên tử qua POST /api/gio-thue/them-bo-do
  const submitComboToCart = useCallback(
    async (xuLyXungDotLich?: XuLyXungDotLich) => {
      if (status === "submitting") return;
      if (draftItems.length === 0) {
        setErrorMessage("Bộ combo đang trống. Hãy chọn ít nhất 1 thiết bị trước khi thêm vào giỏ.");
        setStatus("error");
        return;
      }
      // Chặn khách vãng lai gọi API ghi giỏ — mở modal hướng dẫn đăng nhập
      if (!app.currentUser) {
        setAuthPromptOpen(true);
        return;
      }
      if (!datesSelected) {
        setErrorMessage("Vui lòng chọn ngày nhận và ngày trả hợp lệ (ngày trả sau ngày nhận).");
        setStatus("error");
        return;
      }

      setErrorMessage("");
      setConflictMessage("");
      setStatus("submitting");

      if (!app.realApi || !getAuthToken()) {
        for (const item of draftItems) app.addToCart(item.product.id, item.qty);
        setStatus("added");
        return;
      }

      try {
        const cacDong = draftItems.map((item) => ({ maSanPham: Number(item.product.id), soLuong: item.qty }));
        if (cacDong.some((d) => !Number.isFinite(d.maSanPham) || d.maSanPham <= 0)) {
          setErrorMessage("Một số sản phẩm không có mã hợp lệ để đồng bộ máy chủ.");
          setStatus("error");
          return;
        }
        await rentalCartApi.themBoDoVaoGio({
          cacDong,
          gioNhan: toIsoDateTime(app.pickupDate, app.pickupHour || "09:00"),
          gioTra: toIsoDateTime(app.returnDate, app.returnHour || "09:00"),
          ...(xuLyXungDotLich ? { xuLyXungDotLich } : {}),
        });
        await app.refreshCart?.();
        setStatus("added");
      } catch (err) {
        if (err instanceof ApiError && err.status === 409) {
          if (err.code === "NGAY_GIO_KHAC_GIO_HIEN_TAI") {
            setConflictMessage(err.message || "Thời gian thuê của bộ combo khác với lịch đang có trong giỏ hàng.");
            setStatus("conflict");
            return;
          }
          if (err.code === "BO_DO_KHONG_CON_PHU_HOP") {
            setErrorMessage(err.message || "Một số thiết bị không còn đủ khả dụng cho lịch đã chọn. Giỏ cũ được giữ nguyên.");
            setStatus("error");
            void reloadCatalog();
            return;
          }
        }
        setErrorMessage(err instanceof Error ? err.message : "Không thể thêm bộ combo vào giỏ thuê.");
        setStatus("error");
      }
    },
    [status, draftItems, app, datesSelected, reloadCatalog]
  );

  return {
    app, presets: COMBO_PRESETS, selectedPreset, storeCombos, draftItems, availableExtraProducts,
    totals, status, datesSelected, rentalDays, catalogLoading, catalogError, storeActionError,
    errorMessage, conflictMessage, authPromptOpen,
    reloadCatalog, selectPreset, resetCurrentPreset, updateItemQty, removeItem,
    addProductToDraft, handleScheduleChange, addStoreComboToCart, submitComboToCart,
    dismissConflict: useCallback(() => { setConflictMessage(""); setStatus("customizing"); }, []),
    dismissAuthPrompt: useCallback(() => setAuthPromptOpen(false), []),
  };
}
