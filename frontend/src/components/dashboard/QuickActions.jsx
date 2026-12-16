import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';

export default function QuickActions({ actions = [] }) {
  return (
    <Card>
      <CardHeader title="Quick actions" description="Frequently used workspace tasks." />
      <CardBody className="grid gap-2 sm:grid-cols-2">
        {actions.map(({ label, description, to, icon: Icon, onClick }) => {
          const content = (
            <>
              {Icon ? (
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-inu-50 text-inu-700">
                  <Icon className="h-4 w-4" />
                </span>
              ) : null}
              <span className="min-w-0 flex-1 text-left">
                <span className="block text-sm font-bold text-slate-900">{label}</span>
                {description ? <span className="mt-0.5 block text-xs leading-5 text-slate-500">{description}</span> : null}
              </span>
              <ArrowRight className="h-4 w-4 shrink-0 text-slate-300" />
            </>
          );
          const className = 'flex items-center gap-3 rounded-xl border border-slate-200 p-3 transition hover:border-inu-200 hover:bg-inu-50/40';
          return to ? (
            <Link key={label} to={to} className={className}>{content}</Link>
          ) : (
            <button key={label} type="button" onClick={onClick} className={className}>{content}</button>
          );
        })}
      </CardBody>
    </Card>
  );
}
