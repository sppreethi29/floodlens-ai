import { AlertTriangleIcon, FloodLensLogo } from './Icons.jsx';

export function Header({ healthState }) {
  let statusLabel = 'Checking server status...';
  let statusClass = 'status-pill status-pill--checking';

  if (healthState.status === 'ready') {
    statusLabel = healthState.geminiConfigured
      ? 'Server & Gemini API Ready'
      : 'Server Up — API Key Needed';
    statusClass = healthState.geminiConfigured
      ? 'status-pill status-pill--ready'
      : 'status-pill status-pill--warn';
  } else if (healthState.status === 'error') {
    statusLabel = 'Server Unreachable';
    statusClass = 'status-pill status-pill--error';
  }

  return (
    <header className="site-header">
      <div className="header-inner">
        <div className="brand-group">
          <FloodLensLogo size={36} />
          <div>
            <div className="brand-title-row">
              <h1 className="brand-title">FloodLens</h1>
              <span className="brand-badge">Emergency Triage Aid</span>
            </div>
            <p className="brand-subtitle">
              Structured flood-report intake with Gemini extraction &amp; rule-based urgency scoring
            </p>
          </div>
        </div>

        <div className={statusClass} role="status" aria-live="polite">
          <span className="status-dot" aria-hidden="true" />
          <span>{statusLabel}</span>
        </div>
      </div>

      <div className="safety-banner" role="note" aria-label="Emergency dispatch disclaimer">
        <div className="safety-banner-inner">
          <AlertTriangleIcon size={17} />
          <p>
            <strong>Important:</strong> FloodLens does <strong>not</strong> verify reports or
            contact emergency services. For life-threatening emergencies, call local emergency
            services (e.g., 911 / 112 / 999) directly.
          </p>
        </div>
      </div>
    </header>
  );
}
