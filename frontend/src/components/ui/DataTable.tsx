import React, { useState } from "react";
import EmptyState from "./EmptyState";

export interface Column<T> {
  key: string;
  header: string;
  render?: (item: T) => React.ReactNode;
  align?: "left" | "center" | "right";
  width?: string;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T, index?: number) => string;
  emptyMessage?: string;
  pageSize?: number;
}

export default function DataTable<T>({
  columns,
  data,
  keyExtractor,
  emptyMessage = "Không có dữ liệu trong danh sách.",
  pageSize = 10
}: DataTableProps<T>) {
  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.ceil(data.length / pageSize) || 1;
  const currentData = data.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  if (data.length === 0) {
    return <EmptyState message={emptyMessage} />;
  }

  return (
    <div className="bg-white rounded-[var(--radius-panel)] border border-[var(--line-hair)] overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="bg-[var(--bg-stone)] border-b border-[var(--line-hair)] text-[var(--ink-secondary)] font-semibold text-xs">
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width, textAlign: col.align || "left" }}
                  className="px-4 py-3 whitespace-nowrap"
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line-hair)]">
            {currentData.map((item, index) => (
              <tr key={keyExtractor(item, index)} className="hover:bg-[var(--bg-stone)] transition-colors">
                {columns.map((col) => (
                  <td
                    key={col.key}
                    style={{ textAlign: col.align || "left" }}
                    className="px-4 py-3"
                  >
                    {col.render ? col.render(item) : (item as any)[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-[var(--line-hair)] bg-[var(--bg-stone)] text-xs text-[var(--ink-secondary)]">
          <div>
            Hiển thị {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, data.length)} trên tổng {data.length} dòng
          </div>
          <div className="flex items-center gap-1">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => p - 1)}
              className="px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-white disabled:opacity-40 cursor-pointer hover:border-[var(--ink-primary)]"
            >
              Trước
            </button>
            <span className="px-2 font-mono-num font-medium text-[var(--ink-primary)]">
              {currentPage} / {totalPages}
            </span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => p + 1)}
              className="px-2.5 py-1 rounded-[var(--radius-control)] border border-[var(--line-strong)] bg-white disabled:opacity-40 cursor-pointer hover:border-[var(--ink-primary)]"
            >
              Sau
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
