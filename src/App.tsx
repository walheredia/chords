import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import TabBar from './components/TabBar';
import UpdateBanner from './components/UpdateBanner';
import { startSiteRefresh } from './lib/siteData';
import { startAutoSync } from './lib/sync';
import DirectorsScreen from './screens/DirectorsScreen';
import EditorScreen from './screens/EditorScreen';
import LiveScreen from './screens/LiveScreen';
import PrintScreen from './screens/PrintScreen';
import SetlistScreen from './screens/SetlistScreen';
import SetlistsScreen from './screens/SetlistsScreen';
import SettingsScreen from './screens/SettingsScreen';
import SongListScreen from './screens/SongListScreen';
import SongScreen from './screens/SongScreen';
import { usePrefs } from './store/prefs';

export default function App() {
  const theme = usePrefs((s) => s.theme);
  const { pathname } = useLocation();
  const live = pathname.startsWith('/vivo/');
  const print = pathname.startsWith('/imprimir/');

  useEffect(() => {
    startSiteRefresh();
    startAutoSync();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div className="app">
      <UpdateBanner />
      <main className={live ? 'content live-content' : print ? 'content print-content' : 'content'}>
        <Routes>
          <Route path="/" element={<SongListScreen />} />
          <Route path="/cancion/:id" element={<SongScreen />} />
          <Route path="/nueva" element={<EditorScreen />} />
          <Route path="/editar/:id" element={<EditorScreen key="edit" />} />
          <Route path="/repertorios" element={<SetlistsScreen />} />
          <Route path="/repertorio/:id" element={<SetlistScreen />} />
          <Route path="/vivo/:id/:n" element={<LiveScreen />} />
          <Route path="/directores" element={<DirectorsScreen />} />
          <Route path="/imprimir/:kind/:id" element={<PrintScreen />} />
          <Route path="/ajustes" element={<SettingsScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      {!live && !print && <TabBar />}
    </div>
  );
}
