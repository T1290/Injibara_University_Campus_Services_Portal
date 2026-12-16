import { initials } from '../../utils/format';

const SIZES = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-14 w-14 text-lg',
};

export default function Avatar({ name, size = 'md', className }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-inu-700 font-bold text-white ring-2 ring-white ${
        SIZES[size] || SIZES.md
      } ${className || ''}`}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}
