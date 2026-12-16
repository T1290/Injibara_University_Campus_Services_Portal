import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', description, action, className }) {
  return (
    <div className={`flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D7E5DE] bg-white px-6 py-12 text-center ${className || ''}`}>
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EAF5EF] text-[#064E3B] ring-1 ring-[#D7EAE1]">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-base font-bold text-[#10233F]">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm leading-6 text-[#64748B]">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
