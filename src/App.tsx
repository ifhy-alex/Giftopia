import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminPage } from './pages/AdminPage';
import { DemoPage } from './pages/DemoPage';
import { HomePage } from './pages/HomePage';
import { ParticipantPage } from './pages/ParticipantPage';
import { RecoverPage } from './pages/RecoverPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/yo" element={<ParticipantPage />} />
        <Route path="/r/:participantId" element={<RecoverPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/demo" element={<DemoPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
