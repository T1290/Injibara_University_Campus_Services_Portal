export default function PageHeader({ eyebrow, title, description, actions, children }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#087A55]">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-extrabold tracking-tight text-[#10233F] sm:text-[1.75rem]">{title}</h1>
        {title ? <span className="mt-2 block h-1 w-14 rounded-full bg-[#EAB308]" aria-hidden="true" /> : null}
        {description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-[#64748B]">{description}</p> : null}
        {children}
      </div>
      {actions ? <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">{actions}</div> : null}
    </div>
  );
}
