/**
 * ChatProductCards.tsx - Hiển thị tối đa 4 thẻ sản phẩm thật do Backend Proxy đối chiếu từ PostgreSQL.
 * Click điều hướng trực tiếp qua useNavigate() tới route nội bộ /products/:id.
 */

import { useNavigate } from "react-router";
import type { ChatProductCardDto } from "../../services/api/chatbotApi";
import { fmt, resolveAssetUrl } from "../../utils/formatters";
import { MAX_PRODUCT_CARDS, resolveSafeProductPath } from "./chatbotCore";

export interface ChatProductCardsProps {
  products: readonly ChatProductCardDto[];
  onNavigateProduct?: () => void;
}

const FALLBACK_PRODUCT_IMG = "/images/categories/combo.jpg";

export function ChatProductCards({ products, onNavigateProduct }: ChatProductCardsProps) {
  const navigate = useNavigate();

  if (!products || products.length === 0) return null;
  const visible = products.slice(0, MAX_PRODUCT_CARDS);

  return (
    <div className="cw-products" role="list" aria-label="Sản phẩm gợi ý">
      {visible.map((card) => {
        const safeImg = resolveAssetUrl(card.hinhAnh) || FALLBACK_PRODUCT_IMG;
        const targetPath = resolveSafeProductPath(card);

        return (
          <button
            key={card.maSanPham}
            type="button"
            role="listitem"
            className="cw-product-card"
            onClick={() => {
              navigate(targetPath);
              onNavigateProduct?.();
            }}
            aria-label={`Xem chi tiết ${card.tenSanPham}`}
          >
            <img
              src={safeImg}
              alt={card.tenSanPham}
              className="cw-product-thumb"
              loading="lazy"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = "1";
                  img.src = FALLBACK_PRODUCT_IMG;
                }
              }}
            />
            <span className="cw-product-meta">
              <span className="cw-product-name">{card.tenSanPham}</span>
              <span className="cw-product-price">
                <strong>{fmt(card.giaThueNgay)}</strong>
                <span>/ngày</span>
              </span>
              <span className="cw-product-deposit">Cọc {fmt(card.tienCoc)}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
