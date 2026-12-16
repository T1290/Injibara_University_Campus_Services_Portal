import { useEffect, useId, useRef, useState } from 'react';
import { cn } from '../../utils/cn';

export default function Tabs({
  tabs,
  activeTab,
  onChange,
  children,
  ariaLabel = 'Content tabs',
  className,
}) {
  const buttonRefs = useRef({});
  const listRef = useRef(null);
  const panelId = `panel-${useId()}`;
  const [indicator, setIndicator] = useState({ left: 0, width: 0, visible: false });
  const enabledTabs = tabs.filter((tab) => !tab.disabled);

  useEffect(() => {
    const update = () => {
      const list = listRef.current;
      const activeButton = buttonRefs.current[activeTab];
      if (!list || !activeButton) {
        setIndicator((current) => ({ ...current, visible: false }));
        return;
      }
      const listRect = list.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      const left = buttonRect.left - listRect.left + list.scrollLeft + 10;
      const width = Math.max(24, buttonRect.width - 20);
      setIndicator({ left, width, visible: true });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [activeTab, tabs]);

  const activateIndex = (index) => {
    const tab = enabledTabs[index];
    if (!tab) return;
    onChange(tab.id);
    buttonRefs.current[tab.id]?.focus();
  };

  const handleKeyDown = (event, tabIndex) => {
    let nextIndex = tabIndex;
    if (event.key === 'ArrowRight') nextIndex = (tabIndex + 1) % enabledTabs.length;
    else if (event.key === 'ArrowLeft') nextIndex = (tabIndex - 1 + enabledTabs.length) % enabledTabs.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = enabledTabs.length - 1;
    else return;
    event.preventDefault();
    activateIndex(nextIndex);
  };

  return (
    <div className={cn('min-w-0', className)}>
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_2px_8px_rgba(15,35,50,0.05)]">
        <div
          ref={listRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex min-w-max gap-1 p-1.5 sm:min-w-0"
        >
          {tabs.map((tab) => {
            const active = tab.id === activeTab;
            const enabledIndex = enabledTabs.findIndex((entry) => entry.id === tab.id);
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                ref={(element) => {
                  buttonRefs.current[tab.id] = element;
                }}
                type="button"
                role="tab"
                id={`tab-${tab.id}`}
                aria-controls={panelId}
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                disabled={tab.disabled}
                onClick={() => onChange(tab.id)}
                onKeyDown={(event) => handleKeyDown(event, enabledIndex)}
                className={cn(
                  'relative inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-semibold transition-colors duration-200 ease-out',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#087A55] focus-visible:ring-offset-2',
                  'disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none',
                  active
                    ? 'bg-[#EAF5EF] text-[#064E3B]'
                    : 'text-[#64748B] hover:bg-[#F4F7F6] hover:text-[#10233F]'
                )}
              >
                {Icon ? <Icon className="h-4 w-4" aria-hidden="true" /> : null}
                <span className="whitespace-nowrap">{tab.label}</span>
                {tab.badge !== undefined ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none',
                      active ? 'bg-white text-[#064E3B] ring-1 ring-[#CFE5D9]' : 'bg-slate-100 text-slate-600'
                    )}
                  >
                    {tab.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute bottom-1.5 h-0.5 rounded-full bg-[#087A55] transition-[transform,width,opacity] duration-300 ease-out motion-reduce:transition-none',
              indicator.visible ? 'opacity-100' : 'opacity-0'
            )}
            style={{
              width: indicator.width,
              transform: `translateX(${indicator.left}px)`,
            }}
          />
        </div>
      </div>
      <div
        role="tabpanel"
        id={panelId}
        aria-labelledby={`tab-${activeTab}`}
        key={activeTab}
        className="mt-5 animate-fade-in motion-reduce:animate-none"
      >
        {children}
      </div>
    </div>
  );
}
