import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import TabBar from './components/TabBar';
import UpdateBanner from './components/UpdateBanner';
import SettingsScreen from './screens/SettingsScreen';
import SongListScreen from './screens/SongListScreen';
import SongScreen from './screens/SongScreen';
import { usePrefs } from './store/prefs';

export default function App() {
  const theme = usePrefs((s) => s.theme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', theme);
  }, [theme]);

  return (
    <div className="app">
      <UpdateBanner />
      <main className="content">
        <Routes>
          <Route path="/" element={<SongListScreen />} />
          <Route path="/cancion/:id" element={<SongScreen />} />
          <Route path="/ajustes" element={<SettingsScreen />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
      <TabBar />
    </div>
  );
}
