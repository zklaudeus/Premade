"use client";

import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

const PAGE_SIZE = 30;

interface TablePaginationProps {
  total: number;
  page: number;
  onPageChange: (page: number) => void;
}

export function TablePagination({ total, page, onPageChange }: TablePaginationProps) {
  if (total === 0) return null;

  const start = page * PAGE_SIZE + 1;
  const end = Math.min((page + 1) * PAGE_SIZE, total);
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const hasPrev = page > 0;
  const hasNext = page < totalPages - 1;

  return (
    <div className="flex items-center justify-end gap-2 mt-2">
      <span className="text-xs font-semibold text-gray-500">
        {start}–{end} de {total}
      </span>
      <button
        type="button"
        disabled={!hasPrev}
        onClick={() => onPageChange(page - 1)}
        className="p-1 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default hover:bg-gray-100"
        aria-label="Página anterior"
      >
        <IconChevronLeft className="size-4 text-gray-600" />
      </button>
      <button
        type="button"
        disabled={!hasNext}
        onClick={() => onPageChange(page + 1)}
        className="p-1 rounded-md transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-default hover:bg-gray-100"
        aria-label="Página siguiente"
      >
        <IconChevronRight className="size-4 text-gray-600" />
      </button>
    </div>
  );
}

export { PAGE_SIZE };
