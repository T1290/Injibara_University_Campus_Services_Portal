import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import Card, { CardBody, CardHeader } from '@/components/ui/Card';

const ACTION_TILE_CLASS =
  'group flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition-[border-color,background-color,box-shadow] duration-200 ease-out hover:border-inu-200 hover:bg-inu-50/40 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inu-500/30 motion-reduce:transition-none';

function ActionTileContent({ label, description, icon: Icon }) {
  return (
    <>
      {Icon ? (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-inu-50 text-inu-700">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : null}
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-sm font-bold text-slate-900">{label}</span>
        {description ? (
          <span className="mt-0.5 block text-xs leading-5 text-slate-500">{description}</span>
        ) : null}
      </span>
      <ArrowRight
        className="h-4 w-4 shrink-0 text-slate-300 transition-[color,transform] duration-200 ease-out group-hover:translate-x-0.5 group-hover:text-inu-700 motion-reduce:transform-none motion-reduce:transition-none"
        aria-hidden="true"
      />
    </>
  );
}

export default function QuickActions({ actions = [] }) {
  return (
    <Card>
      <CardHeader title="Quick actions" description="Frequently used workspace tasks." />
      <CardBody className={actions.length ? 'grid gap-2 sm:grid-cols-2' : ''}>
        {actions.length === 0 ? (
          <p className="text-xs text-slate-500">No quick actions available for this workspace.</p>
        ) : (
          actions.map(({ label, description, to, icon, onClick }) =>
            to ? (
              <Link key={label} to={to} className={ACTION_TILE_CLASS}>
                <ActionTileContent label={label} description={description} icon={icon} />
              </Link>
            ) : (
              <button key={label} type="button" onClick={onClick} className={ACTION_TILE_CLASS}>
                <ActionTileContent label={label} description={description} icon={icon} />
              </button>
            ),
          )
        )}
      </CardBody>
    </Card>
  );
}
