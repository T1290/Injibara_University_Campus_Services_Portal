import { cn } from '../../utils/cn';

const ALLOWED_HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6']);

export default function Card({
  as: Tag = 'section',
  interactive = false,
  className,
  children,
  ...props
}) {
  return (
    <Tag
      className={cn(
        'min-w-0 overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_2px_8px_rgba(15,35,50,0.05)] motion-reduce:transition-none',
        interactive
          ? 'transition-[box-shadow,border-color] duration-200 hover:border-[#CBD5E1] hover:shadow-[0_10px_24px_rgba(15,35,50,0.08)]'
          : 'transition-colors duration-200',
        className
      )}
      {...props}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  actions,
  icon: Icon,
  headingAs = 'h2',
  className,
}) {
  const Heading = ALLOWED_HEADINGS.has(headingAs) ? headingAs : 'h2';

  return (
    <div
      className={cn(
        'flex flex-wrap items-start justify-between gap-3 border-b border-[#EAF0EE] px-5 py-4 sm:px-6',
        className
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {Icon ? (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EAF5EF] text-[#064E3B] ring-1 ring-[#D7EAE1]">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
        <div className="min-w-0">
          {title ? (
            <Heading className="text-base font-bold tracking-tight text-[#10233F]">
              {title}
            </Heading>
          ) : null}
          {description ? (
            <p className={cn('text-sm leading-6 text-[#64748B]', title && 'mt-1')}>
              {description}
            </p>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </div>
  );
}

export function CardBody({ className, children, ...props }) {
  return (
    <div className={cn('px-5 py-5 sm:px-6', className)} {...props}>
      {children}
    </div>
  );
}