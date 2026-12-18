import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RoadguardProvider } from './store/RoadguardContext';
import { AppShell } from './components/AppShell';
import { WelcomePage } from './pages/WelcomePage';
import { RegisterPage } from './pages/RegisterPage';
import { ProfilesPage } from './pages/ProfilesPage';
import { CockpitPage } from './pages/CockpitPage';
import { Monitor360Page } from './pages/Monitor360Page';
import { RoadIntelligencePage } from './pages/RoadIntelligencePage';
import { TrafficIntelligencePage } from './pages/TrafficIntelligencePage';
import { BlindTurnPage } from './pages/BlindTurnPage';
import { SimulationLabPage } from './pages/SimulationLabPage';
import { HealthPage } from './pages/HealthPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { HistoryPage } from './pages/HistoryPage';
import { SettingsPage } from './pages/SettingsPage';

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <RoadguardProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/welcome" element={<WelcomePage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/profiles" element={<ProfilesPage />} />
            <Route path="/cockpit" element={<CockpitPage />} />
            <Route path="/monitor" element={<Monitor360Page />} />
            <Route path="/road-intelligence" element={<RoadIntelligencePage />} />
            <Route path="/traffic-intelligence" element={<TrafficIntelligencePage />} />
            <Route path="/blind-turn" element={<BlindTurnPage />} />
            <Route path="/simulation" element={<SimulationLabPage />} />
            <Route path="/health" element={<HealthPage />} />
            <Route path="/diagnostics" element={<DiagnosticsPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/welcome" replace />} />
          </Routes>
        </AppShell>
      </RoadguardProvider>
    </BrowserRouter>
  );
};

export default App;
