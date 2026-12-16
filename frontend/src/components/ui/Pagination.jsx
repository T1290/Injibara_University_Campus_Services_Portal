import { ChevronLeft, ChevronRight } from 'lucide-react';
import Button from './Button';

export default function Pagination({ meta, page, onPageChange, itemLabel = 'items' }) {
  if (!meta) return null;
  const { total = 0, totalPages = 0, limit = 10 } = meta;
  if (total === 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);
  const pages = [];
  const windowStart = Math.max(1, page - 1);
  const windowEnd = Math.min(totalPages, windowStart + 2);
  for (let index = Math.max(1, windowEnd - 2); index <= windowEnd; index += 1) {
    pages.push(index);
  }

  return (
    <div className="flex flex-col gap-3 border-t border-[#EAF0EE] px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5">
      <p className="text-xs text-[#64748B]">
        Showing <span className="font-semibold text-[#10233F]">{start}</span>–
        <span className="font-semibold text-[#10233F]">{end}</span> of{' '}
        <span className="font-semibold text-[#10233F]">{total}</span> {itemLabel}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
          <span className="sr-only sm:not-sr-only">Previous</span>
        </Button>
        {pages.map((pageNumber) => (
          <button
            key={pageNumber}
            type="button"
            onClick={() => onPageChange(pageNumber)}
            className={`h-9 min-w-9 rounded-lg px-2 text-xs font-semibold transition-colors motion-reduce:transition-none ${
              pageNumber === page
                ? 'bg-[#064E3B] text-white shadow-sm'
                : 'text-[#475569] hover:bg-[#F4F7F6] hover:text-[#10233F]'
            }`}
            aria-current={pageNumber === page ? 'page' : undefined}
          >
            {pageNumber}
          </button>
        ))}
        <Button
          size="sm"
          variant="secondary"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <span className="sr-only sm:not-sr-only">Next</span>
          <ChevronRight className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
