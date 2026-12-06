import { useState } from 'react';
import {
  AlertTriangleIcon,
  MapPinIcon,
  ShieldCheckIcon,
  SparkleIcon,
  UserIcon
} from './Icons.jsx';

function formatTimestamp(isoString) {
  try {
    return new Date(isoString).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short'
    });
  } catch {
    return isoString;
  }
}

function DetailList({ items, emptyText }) {
  if (!items || items.length === 0) {
    return <p className="detail-empty">{emptyText}</p>;
  }
  return (
    <ul className="detail-bullets">
      {items.map((item, idx) => (
        <li key={`${item}-${idx}`}>{item}</li>
      ))}
    </ul>
  );
}

export function IncidentDetail({ incident, isAnalyzing }) {
  const [copiedJson, setCopiedJson] = useState(false);

  if (isAnalyzing && !incident) {
    return (
      <section className="panel detail-panel" aria-live="polite" aria-busy="true">
        <div className="loading-skeleton">
          <div className="skeleton-bar skeleton-bar--lg" />
          <div className="skeleton-bar skeleton-bar--md" />
          <div className="skeleton-grid">
            <div className="skeleton-card" />
            <div className="skeleton-card" />
          </div>
          <p className="loading-caption">
            Analysing report with Gemini and evaluating rule-based urgency...
          </p>
        </div>
      </section>
    );
  }

  if (!incident) {
    return (
      <section className="panel detail-panel empty-detail-panel" aria-labelledby="detail-empty-title">
        <div className="empty-detail-content">
          <SparkleIcon size={30} />
          <h2 id="detail-empty-title">No Incident Selected</h2>
          <p>
            Submit an emergency report on the left — or click <strong>Load Sample Report</strong>{' '}
            — to inspect Gemini&apos;s structured extraction, rule-based urgency scoring, and
            source-verified provenance breakdown.
          </p>
        </div>
      </section>
    );
  }

  const { userReported, analysis, urgency, independentlyVerified } = incident;
  const urgencyLevel = urgency?.level || 'routine';
  const confidenceRating = analysis?.confidenceLevel?.rating || 'medium';

  async function handleCopyJson() {
    try {
      await navigator.clipboard.writeText(JSON.stringify(analysis, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      setCopiedJson(false);
    }
  }

  return (
    <section
      className="panel detail-panel"
      aria-labelledby="selected-incident-heading"
    >
      {isAnalyzing && (
        <div className="analyzing-inline-banner" role="status" aria-live="polite">
          <span className="spinner spinner--dark" aria-hidden="true" />
          <span>Analysing new report in background...</span>
        </div>
      )}

      {/* Header + Rule-Based Urgency Banner */}
      <div className={`urgency-banner urgency-banner--${urgencyLevel}`}>
        <div className="urgency-banner-main">
          <div className="urgency-pill-row">
            <span className={`urgency-badge urgency-badge--${urgencyLevel}`}>
              {urgency?.label || 'Routine / Monitor'}
            </span>
            <span className="rule-score-badge">
              Rule Score: {urgency?.score ?? 0}/100
            </span>
            <span className="timestamp-text">{formatTimestamp(incident.createdAt)}</span>
          </div>

          <h2 id="selected-incident-heading" className="detail-title">
            {analysis?.incidentType || 'Flood Incident'}
          </h2>
        </div>
      </div>

      {/* Rule-Based Urgency Breakdown */}
      <div className="provenance-card provenance-card--rules">
        <div className="provenance-header">
          <div className="provenance-title-group">
            <AlertTriangleIcon size={18} />
            <h3>Rule-Based Urgency Assessment</h3>
          </div>
          <span className="provenance-tag provenance-tag--rules">Deterministic Rules</span>
        </div>

        <ul className="rules-list">
          {(urgency?.rulesTriggered || []).map((rule) => (
            <li key={rule.id} className={`rule-item rule-item--${rule.severity}`}>
              <div className="rule-item-head">
                <strong>{rule.label}</strong>
                <span className="rule-source-tag">
                  Source: {rule.source === 'user_text' ? 'User Report Text' : 'Extracted Indicators'}
                </span>
              </div>
              <p>{rule.reason}</p>
            </li>
          ))}
        </ul>
        <p className="provenance-footnote">{urgency?.methodologyNote}</p>
      </div>

      {/* Provenance 1: User-Reported Facts */}
      <div className="provenance-card provenance-card--user">
        <div className="provenance-header">
          <div className="provenance-title-group">
            <UserIcon size={18} />
            <h3>1. User-Reported Facts</h3>
          </div>
          <span className="provenance-tag provenance-tag--user">
            Reporter Input ({incident.inputMode || 'text'})
          </span>
        </div>

        <div className="user-facts-body">
          <div className="fact-block">
            <span className="fact-label">Verbatim Report</span>
            <blockquote className="verbatim-quote">
              {userReported?.text || 'No written description provided (image-only submission).'}
            </blockquote>
          </div>

          <div className="fact-meta-row">
            <div className="fact-block">
              <span className="fact-label">Supplied Location</span>
              <p className="fact-value">
                <MapPinIcon size={15} />{' '}
                {analysis?.location?.supplied ? (
                  <strong>{analysis.location.value}</strong>
                ) : (
                  <span className="not-supplied-text">
                    Not supplied by reporter (not inferred)
                  </span>
                )}
              </p>
            </div>

            {userReported?.previewUrl && (
              <div className="fact-block">
                <span className="fact-label">Attached Scene Photo</span>
                <img
                  src={userReported.previewUrl}
                  alt="User-submitted flood scene"
                  className="detail-photo-preview"
                />
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Provenance 2: AI Assessment (Gemini) */}
      <div className="provenance-card provenance-card--ai">
        <div className="provenance-header">
          <div className="provenance-title-group">
            <SparkleIcon size={18} />
            <h3>2. AI Assessment (Gemini)</h3>
          </div>
          <div className="ai-header-badges">
            <span className={`confidence-badge confidence-badge--${confidenceRating}`}>
              AI Confidence: {confidenceRating.toUpperCase()}
            </span>
            <span className="provenance-tag provenance-tag--ai">
              AI-Extracted · Unverified
            </span>
          </div>
        </div>

        <p className="confidence-rationale">
          <strong>Confidence Rationale:</strong> {analysis?.confidenceLevel?.rationale}
        </p>

        <div className="ai-fields-grid">
          <div className="ai-field-box">
            <h4>Incident Type</h4>
            <p>{analysis?.incidentType}</p>
          </div>

          <div className="ai-field-box">
            <h4>Location (If Supplied)</h4>
            <p>
              {analysis?.location?.supplied
                ? analysis.location.value
                : 'Not supplied in report'}
            </p>
          </div>

          <div className="ai-field-box ai-field-box--wide">
            <h4>People Affected</h4>
            <p>
              <strong>Estimate:</strong> {analysis?.peopleAffected?.countEstimate}
            </p>
            <p>{analysis?.peopleAffected?.summary}</p>
            {analysis?.peopleAffected?.vulnerableGroups?.length > 0 && (
              <div className="chip-row" aria-label="Vulnerable groups mentioned">
                {analysis.peopleAffected.vulnerableGroups.map((group, idx) => (
                  <span key={`${group}-${idx}`} className="info-chip">
                    {group}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="ai-field-box">
            <h4>Immediate Dangers</h4>
            <DetailList
              items={analysis?.immediateDangers}
              emptyText="No immediate dangers identified from submitted details."
            />
          </div>

          <div className="ai-field-box">
            <h4>Special Assistance Required</h4>
            <DetailList
              items={analysis?.specialAssistanceRequired}
              emptyText="No special assistance requirements indicated."
            />
          </div>

          <div className="ai-field-box">
            <h4>Resources Required</h4>
            <DetailList
              items={analysis?.resourcesRequired}
              emptyText="No specialized response resources identified yet."
            />
          </div>

          <div className="ai-field-box">
            <h4>Missing Information</h4>
            <DetailList
              items={analysis?.missingInformation}
              emptyText="No critical information gaps flagged."
            />
          </div>

          <div className="ai-field-box ai-field-box--wide ai-field-box--safety">
            <h4>Recommended Safety Actions (Guidance Only)</h4>
            <DetailList
              items={analysis?.recommendedSafetyActions}
              emptyText="Follow local authority guidance and stay clear of floodwater."
            />
          </div>
        </div>
      </div>

      {/* Provenance 3: Independently Verified Facts */}
      <div className="provenance-card provenance-card--verified">
        <div className="provenance-header">
          <div className="provenance-title-group">
            <ShieldCheckIcon size={18} />
            <h3>3. Independently Verified Facts</h3>
          </div>
          <span className="provenance-tag provenance-tag--unverified">
            Verification Status: Unverified
          </span>
        </div>

        <div className="verification-status-box">
          <p>
            <strong>Status:</strong>{' '}
            {analysis?.verificationStatus?.summary ||
              'Unverified user report. No independent evidence exists.'}
          </p>
          <p className="dispatch-warning">
            {independentlyVerified?.notice ||
              'Emergency services have NOT been contacted.'}
          </p>
        </div>
      </div>

      {/* Collapsible Raw Structured JSON */}
      <details className="json-drawer">
        <summary className="json-drawer-summary">
          <span>Inspect Raw Gemini Structured JSON</span>
        </summary>
        <div className="json-drawer-body">
          <div className="json-toolbar">
            <span>Model: {incident.model}</span>
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={handleCopyJson}
            >
              {copiedJson ? 'Copied JSON' : 'Copy JSON'}
            </button>
          </div>
          <pre className="json-pre">
            <code>{JSON.stringify(analysis, null, 2)}</code>
          </pre>
        </div>
      </details>
    </section>
  );
}
