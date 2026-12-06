import { MapPinIcon, TrashIcon } from './Icons.jsx';

function formatTime(isoString) {
  try {
    return new Date(isoString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch {
    return '';
  }
}

export function IncidentList({
  incidents,
  selectedId,
  onSelectIncident,
  onDeleteIncident,
  searchQuery,
  onSearchChange,
  activeFilter,
  onFilterChange
}) {
  return (
    <aside className="panel list-panel" aria-labelledby="incidents-list-heading">
      <div className="panel-header list-panel-header">
        <div>
          <h2 id="incidents-list-heading" className="panel-title">
            Analysed Reports
          </h2>
          <p className="panel-subtitle">
            {incidents.length} {incidents.length === 1 ? 'report' : 'reports'} in view
          </p>
        </div>
      </div>

      <div className="list-controls">
        <label htmlFor="incident-search" className="sr-only">
          Filter analysed reports
        </label>
        <input
          id="incident-search"
          type="search"
          className="search-input"
          placeholder="Search incident type, location, or text..."
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
        />

        <div className="filter-pills" role="group" aria-label="Filter by urgency level">
          {[
            { id: 'all', label: 'All' },
            { id: 'critical', label: 'Critical' },
            { id: 'elevated', label: 'Elevated' },
            { id: 'routine', label: 'Routine' }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`filter-pill ${
                activeFilter === tab.id ? 'filter-pill--active' : ''
              }`}
              onClick={() => onFilterChange(tab.id)}
              aria-pressed={activeFilter === tab.id}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {incidents.length === 0 ? (
        <div className="empty-list-state">
          <p>No analysed reports match the current filter.</p>
        </div>
      ) : (
        <ul className="incident-list">
          {incidents.map((incident) => {
            const isSelected = incident.id === selectedId;
            const urgencyLevel = incident.urgency?.level || 'routine';
            const locationText = incident.analysis?.location?.supplied
              ? incident.analysis.location.value
              : 'Location not supplied';

            return (
              <li key={incident.id} className="incident-list-item">
                <div
                  className={`incident-card urgency-border--${urgencyLevel} ${
                    isSelected ? 'incident-card--selected' : ''
                  }`}
                >
                  <button
                    type="button"
                    className="incident-card-select"
                    onClick={() => onSelectIncident(incident.id)}
                    aria-current={isSelected ? 'true' : undefined}
                  >
                    <div className="incident-card-top">
                      <span className={`urgency-badge urgency-badge--${urgencyLevel}`}>
                        {incident.urgency?.label || 'Routine'}
                      </span>
                      <span className="incident-time">{formatTime(incident.createdAt)}</span>
                    </div>

                    <h3 className="incident-card-title">
                      {incident.analysis?.incidentType || 'Flood Incident'}
                    </h3>

                    <p className="incident-card-snippet">
                      {incident.userReported?.text || 'Photo-only report submitted'}
                    </p>

                    <div className="incident-card-footer">
                      <span
                        className={`location-chip ${
                          incident.analysis?.location?.supplied
                            ? ''
                            : 'location-chip--missing'
                        }`}
                      >
                        <MapPinIcon size={13} />
                        <span>{locationText}</span>
                      </span>

                      <span className="unverified-chip">Unverified</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    className="icon-delete-btn"
                    onClick={() => onDeleteIncident(incident.id)}
                    aria-label={`Remove ${incident.analysis?.incidentType || 'report'} from dashboard`}
                    title="Remove from session dashboard"
                  >
                    <TrashIcon size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
}
