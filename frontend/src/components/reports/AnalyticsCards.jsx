import { useState } from 'react';
import { BarChart3, CalendarRange, ChevronDown, ChevronUp, FolderKanban } from 'lucide-react';
import Card from '@/components/ui/Card';
import Alert from '@/components/ui/Alert';
import { displayStatusLabel, displayStatusTone } from '@/utils/constants';
import { formatCount, maxTrendValue } from '@/utils/reportHelpers';
import { cn } from '@/utils/cn';

/** Bar colors keyed by the design-system tones used for request statuses. */
const TONE_COLORS = {
  green: '#064E3B',
  emerald: '#087A55',
  sky: '#0E7490',
  blue: '#2563EB',
  indigo: '#4F46E5',
  violet: '#7C3AED',
  amber: '#EAB308',
  orange: '#D97706',
  gold: '#EAB308',
  red: '#DC2626',
  rose: '#BE123C',
  slate: '#64748B',
  gray: '#64748B',
};

const barColor = (tone) => TONE_COLORS[tone] || '#087A55';

/** One compact card shell shared by all three analytics sections. */
export function AnalyticsCard({
  title,
  description,
  icon: Icon,
  actions,
  className,
  bodyClassName,
  children,
}) {
  return (
    <Card className={cn('min-w-0 overflow-hidden', className)}>
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EAF0EE] px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-start gap-2.5">
          {Icon ? (
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EAF5EF] text-[#064E3B] ring-1 ring-[#D7EAE1]">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          ) : null}
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-tight text-[#10233F]">{title}</h3>
            {description ? (
              <p className="mt-0.5 text-[11px] leading-4 text-[#64748B]">{description}</p>
            ) : null}
          </div>
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
      </div>
      <div className={cn('min-w-0 px-4 py-3 sm:px-5', bodyClassName)}>{children}</div>
    </Card>
  );
}

function LoadingBars() {
  return (
    <div className="space-y-2.5 py-1" aria-busy="true" aria-label="Loading chart data">
      {[70, 48, 90, 60].map((width, index) => (
        <div key={width} className="space-y-1">
          <div
            className="h-2.5 animate-pulse rounded bg-[#EEF3F1] motion-reduce:animate-none"
            style={{ width: `${width}%` }}
          />
          <div className="h-1.5 rounded-full bg-[#F4F8F6]" />
          <span className="sr-only">Loading series {index + 1}</span>
        </div>
      ))}
    </div>
  );
}

function EmptyChart({ message }) {
  return (
    <p className="rounded-xl bg-[#F8FBF9] px-3 py-7 text-center text-xs text-[#64748B]">
      {message}
    </p>
  );
}

/** Compact horizontal bars used by both distribution cards. */
function DistributionBars({ items, emptyMessage, totalCount, scaleMax }) {
  if (!items.length) return <EmptyChart message={emptyMessage} />;
  const total = totalCount ?? items.reduce((sum, item) => sum + item.count, 0);
  const max = scaleMax ?? Math.max(1, ...items.map((item) => item.count));

  return (
    <ul className="space-y-2.5">
      {items.map((item) => {
        const percent = total > 0 ? Math.round((item.count / total) * 100) : 0;
        const width = Math.max(item.count > 0 ? 3 : 0, Math.round((item.count / max) * 100));
        return (
          <li key={item.key} className="min-w-0">
            <div className="flex items-baseline justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-xs font-semibold text-[#10233F]">
                <span
                  className="h-2 w-2 shrink-0 rounded-full"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="truncate" title={item.label}>
                  {item.label}
                </span>
              </span>
              <span className="flex shrink-0 items-baseline gap-1.5 tabular-nums">
                {item.secondary ? (
                  <span className="text-[10px] text-[#64748B]">{item.secondary}</span>
                ) : null}
                <strong className="text-xs font-bold text-[#10233F]">
                  {formatCount(item.count)}
                </strong>
                <span className="w-7 text-right text-[10px] text-[#94A3B8]">{percent}%</span>
              </span>
            </div>
            <div
              className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#EEF3F1]"
              aria-hidden="true"
            >
              <div
                className="h-full rounded-full transition-[width] duration-300 ease-out motion-reduce:transition-none"
                style={{ width: `${width}%`, backgroundColor: item.color }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Requests by status — compact distribution with readable status labels and counts. */
export function StatusDistributionCard({
  entries = [],
  loading = false,
  emptyMessage = 'No status data for this period.',
}) {
  const items = entries
    .map((entry) => ({
      key: String(entry.status ?? 'UNKNOWN'),
      label: displayStatusLabel(entry.status),
      count: Number(entry.count) || 0,
      color: barColor(displayStatusTone(entry.status)),
    }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));

  return (
    <AnalyticsCard
      title="Requests by Status"
      description="Current lifecycle distribution."
      icon={BarChart3}
    >
      {loading ? <LoadingBars /> : <DistributionBars items={items} emptyMessage={emptyMessage} />}
    </AnalyticsCard>
  );
}

/** Requests by category — compact bars with graceful long-name handling and a view-more control. */
export function CategoryDistributionCard({
  entries = [],
  loading = false,
  initialLimit = 5,
  emptyMessage = 'No category data for this period.',
}) {
  const [expanded, setExpanded] = useState(false);
  const items = entries
    .map((entry) => ({
      key: String(entry.id ?? entry.name ?? 'unknown'),
      label: entry.name || 'Unknown category',
      count: Number(entry.count ?? entry.total) || 0,
      secondary: entry.secondary,
      color: '#087A55',
    }))
    .sort((left, right) => right.count - left.count || left.label.localeCompare(right.label));
  const visible = expanded ? items : items.slice(0, initialLimit);
  const canToggle = items.length > initialLimit;

  return (
    <AnalyticsCard
      title="Requests by Category"
      description="Service areas with the most requests."
      icon={FolderKanban}
    >
      {loading ? (
        <LoadingBars />
      ) : (
        <>
          <DistributionBars items={visible} emptyMessage={emptyMessage} />
          {canToggle ? (
            <button
              type="button"
              onClick={() => setExpanded((current) => !current)}
              aria-expanded={expanded}
              className="mt-3 inline-flex items-center gap-1 rounded-lg px-1 py-0.5 text-[11px] font-bold text-[#064E3B] transition-colors hover:bg-[#EAF5EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] motion-reduce:transition-none"
            >
              {expanded ? 'Show fewer' : `View all ${items.length} categories`}
              {expanded ? (
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
          ) : null}
        </>
      )}
    </AnalyticsCard>
  );
}

/** Monthly trends — responsive submitted/resolved chart with a compact legend and tooltips. */
export function MonthlyTrendsCard({
  trends = [],
  loading = false,
  emptyMessage = 'No trend data for this period.',
}) {
  const width = 760;
  const height = 150;
  const top = 14;
  const bottom = 108;
  const left = 32;
  const right = 744;
  const max = maxTrendValue(trends);
  const step = trends.length > 1 ? (right - left) / (trends.length - 1) : 0;
  const submitted = trends.map((entry, index) => ({
    x: trends.length === 1 ? (left + right) / 2 : left + index * step,
    y: bottom - ((Number(entry.submitted) || 0) / max) * (bottom - top),
  }));
  const resolved = trends.map((entry, index) => ({
    x: trends.length === 1 ? (left + right) / 2 : left + index * step,
    y: bottom - ((Number(entry.resolved) || 0) / max) * (bottom - top),
  }));
  const submittedLine = submitted.map((point) => `${point.x},${point.y}`).join(' ');
  const resolvedLine = resolved.map((point) => `${point.x},${point.y}`).join(' ');
  const areaPath =
    submitted.length > 1
      ? `M ${submitted[0].x} ${bottom} L ${submitted.map((point) => `${point.x} ${point.y}`).join(' L ')} L ${submitted.at(-1).x} ${bottom} Z`
      : '';

  const legend = (
    <div className="flex items-center gap-3 text-[10px] font-semibold text-[#64748B]">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-0.5 w-4 rounded-full bg-[#064E3B]" aria-hidden="true" />
        Submitted
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className="h-0.5 w-4 rounded-full border-t-2 border-dashed border-[#087A55]"
          aria-hidden="true"
        />
        Resolved
      </span>
    </div>
  );

  return (
    <AnalyticsCard
      title="Monthly Trends"
      description="Submitted versus resolved requests by month."
      icon={CalendarRange}
      actions={legend}
    >
      {loading ? (
        <LoadingBars />
      ) : trends.length === 0 ? (
        <EmptyChart message={emptyMessage} />
      ) : (
        <div
          className="overflow-x-auto"
          role="img"
          aria-label="Monthly submitted and resolved request counts"
        >
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-auto w-full min-w-[520px] max-w-[880px]"
            aria-hidden="true"
          >
            {[0, 1, 2, 3].map((line) => {
              const y = top + ((bottom - top) / 3) * line;
              return (
                <line
                  key={line}
                  x1={left}
                  x2={right}
                  y1={y}
                  y2={y}
                  stroke="#EAF0EE"
                  strokeWidth="1"
                />
              );
            })}
            {areaPath ? <path d={areaPath} fill="#087A55" fillOpacity="0.1" /> : null}
            {submitted.length > 1 ? (
              <polyline
                points={submittedLine}
                fill="none"
                stroke="#064E3B"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {resolved.length > 1 ? (
              <polyline
                points={resolvedLine}
                fill="none"
                stroke="#087A55"
                strokeWidth="2"
                strokeDasharray="6 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
            {trends.map((entry, index) => {
              const label = entry.label || entry.month;
              return (
                <g key={entry.month ?? index}>
                  <circle cx={submitted[index].x} cy={submitted[index].y} r="3.5" fill="#064E3B">
                    <title>{`${label}: ${formatCount(entry.submitted)} submitted`}</title>
                  </circle>
                  <circle
                    cx={resolved[index].x}
                    cy={resolved[index].y}
                    r="3"
                    fill="#FFFFFF"
                    stroke="#087A55"
                    strokeWidth="2"
                  >
                    <title>{`${label}: ${formatCount(entry.resolved)} resolved`}</title>
                  </circle>
                  <text
                    x={submitted[index].x}
                    y={128}
                    textAnchor="middle"
                    fontSize="11"
                    fontWeight="600"
                    fill="#475569"
                  >
                    {label}
                  </text>
                  <text
                    x={submitted[index].x}
                    y={144}
                    textAnchor="middle"
                    fontSize="9"
                    fill="#94A3B8"
                  >
                    {formatCount(entry.submitted)}/{formatCount(entry.resolved)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </AnalyticsCard>
  );
}

/** Shared layout: status + category side by side, monthly trends full width below. */
export function AnalyticsSummary({
  byStatus = [],
  byCategory = [],
  trends = [],
  loading = false,
  error,
}) {
  return (
    <div className="min-w-0 space-y-4">
      {error ? (
        <Alert type="error" title="Analytics unavailable">
          {error}
        </Alert>
      ) : null}
      <div className="grid min-w-0 gap-4 md:grid-cols-2">
        <StatusDistributionCard entries={byStatus} loading={loading} />
        <CategoryDistributionCard entries={byCategory} loading={loading} />
      </div>
      <MonthlyTrendsCard trends={trends} loading={loading} />
    </div>
  );
}

export default AnalyticsSummary;
