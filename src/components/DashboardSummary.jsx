export function DashboardSummary({ incidents, activeFilter, onSelectFilter }) {
  const counts = incidents.reduce(
    (acc, item) => {
      acc.total += 1;
      if (item.urgency?.level === 'critical') acc.critical += 1;
      else if (item.urgency?.level === 'elevated') acc.elevated += 1;
      else acc.routine += 1;

      if (!item.independentlyVerified?.verified) acc.unverified += 1;
      return acc;
    },
    { total: 0, critical: 0, elevated: 0, routine: 0, unverified: 0 }
  );

  const cards = [
    {
      key: 'all',
      label: 'Total Analysed',
      count: counts.total,
      tone: 'navy',
      subtext: `${counts.unverified} unverified`
    },
    {
      key: 'critical',
      label: 'Critical (Red)',
      count: counts.critical,
      tone: 'red',
      subtext: 'Life-safety / entrapment'
    },
    {
      key: 'elevated',
      label: 'Elevated (Orange)',
      count: counts.elevated,
      tone: 'orange',
      subtext: 'Special assistance / access'
    },
    {
      key: 'routine',
      label: 'Routine (Green)',
      count: counts.routine,
      tone: 'green',
      subtext: 'Monitor / non-acute'
    }
  ];

  return (
    <section className="summary-grid" aria-label="Incident urgency overview">
      {cards.map((card) => {
        const isActive = activeFilter === card.key;
        return (
          <button
            key={card.key}
            type="button"
            onClick={() => onSelectFilter(card.key)}
            className={`summary-card summary-card--${card.tone} ${
              isActive ? 'summary-card--active' : ''
            }`}
            aria-pressed={isActive}
          >
            <span className="summary-card-label">{card.label}</span>
            <strong className="summary-card-count">{card.count}</strong>
            <span className="summary-card-sub">{card.subtext}</span>
          </button>
        );
      })}
    </section>
  );
}
