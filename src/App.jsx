import { useEffect, useMemo, useState } from 'react';
import { DashboardSummary } from './components/DashboardSummary.jsx';
import { Header } from './components/Header.jsx';
import { IncidentDetail } from './components/IncidentDetail.jsx';
import { IncidentList } from './components/IncidentList.jsx';
import { ReportForm } from './components/ReportForm.jsx';
import { checkServerHealth, submitEmergencyReport } from './utils/api.js';

export function App() {
  const [healthState, setHealthState] = useState({
    status: 'checking',
    geminiConfigured: false
  });
  const [incidents, setIncidents] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [activeFilter, setActiveFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [apiError, setApiError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    checkServerHealth(controller.signal)
      .then((data) => {
        setHealthState({
          status: 'ready',
          geminiConfigured: Boolean(data?.geminiConfigured)
        });
      })
      .catch((err) => {
        if (err.name === 'AbortError') return;
        setHealthState({ status: 'error', geminiConfigured: false });
      });

    return () => controller.abort();
  }, []);

  async function handleSubmitReport({ reportText, image, inputMode }) {
    setIsAnalyzing(true);
    setApiError('');

    try {
      const result = await submitEmergencyReport({ reportText, image, inputMode });

      const enrichedIncident = {
        ...result,
        userReported: {
          ...result.userReported,
          previewUrl: image?.previewUrl || null
        }
      };

      setIncidents((prev) => [enrichedIncident, ...prev]);
      setSelectedId(enrichedIncident.id);
      setActiveFilter('all');
      return true;
    } catch (err) {
      setApiError(err.message || 'Failed to analyse report. Please try again.');
      return false;
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleDeleteIncident(idToRemove) {
    setIncidents((prev) => {
      const next = prev.filter((item) => item.id !== idToRemove);
      if (selectedId === idToRemove) {
        setSelectedId(next[0]?.id || null);
      }
      return next;
    });
  }

  const filteredIncidents = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return incidents.filter((item) => {
      const matchesFilter =
        activeFilter === 'all' || item.urgency?.level === activeFilter;

      if (!matchesFilter) return false;
      if (!query) return true;

      const haystack = [
        item.analysis?.incidentType,
        item.analysis?.location?.value,
        item.userReported?.text,
        ...(item.analysis?.immediateDangers || []),
        ...(item.analysis?.resourcesRequired || [])
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return haystack.includes(query);
    });
  }, [incidents, activeFilter, searchQuery]);

  const selectedIncident = useMemo(() => {
    if (!incidents.length) return null;
    return incidents.find((item) => item.id === selectedId) || incidents[0];
  }, [incidents, selectedId]);

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <Header healthState={healthState} />

      <main id="main-content" className="main-container">
        <DashboardSummary
          incidents={incidents}
          activeFilter={activeFilter}
          onSelectFilter={setActiveFilter}
        />

        <div className="workspace-grid">
          <div className="workspace-left">
            <ReportForm
              onSubmitReport={handleSubmitReport}
              isSubmitting={isAnalyzing}
              apiError={apiError}
              onClearError={() => setApiError('')}
            />

            <IncidentList
              incidents={filteredIncidents}
              selectedId={selectedIncident?.id || null}
              onSelectIncident={setSelectedId}
              onDeleteIncident={handleDeleteIncident}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              activeFilter={activeFilter}
              onFilterChange={setActiveFilter}
            />
          </div>

          <div className="workspace-right">
            <IncidentDetail incident={selectedIncident} isAnalyzing={isAnalyzing} />
          </div>
        </div>
      </main>

      <footer className="site-footer">
        <p>
          FloodLens Prototype · Server-side Gemini integration via{' '}
          <code>@google/genai</code> · AI assessments and user reports remain unverified
          until confirmed by independent responders.
        </p>
      </footer>
    </div>
  );
}

export default App;
