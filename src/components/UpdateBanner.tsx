import { useRegisterSW } from 'virtual:pwa-register/react';
import { reloadToBuild, useNewVersion } from '../lib/siteData';

/** Aviso cuando hay una versión nueva publicada (canciones o app). */
export default function UpdateBanner() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      // Revisa si hay versión nueva cada hora mientras la app está abierta.
      if (registration) setInterval(() => registration.update(), 60 * 60 * 1000);
    },
  });

  const newBuild = useNewVersion((s) => s.build);

  if (!needRefresh && newBuild) {
    return (
      <div className="update-banner" role="status">
        <span>Hay una versión nueva</span>
        <button onClick={() => reloadToBuild(newBuild)}>Actualizar</button>
        <button className="ghost" onClick={() => useNewVersion.setState({ build: undefined })} aria-label="Cerrar">
          ✕
        </button>
      </div>
    );
  }

  if (!needRefresh) return null;

  return (
    <div className="update-banner" role="status">
      <span>Hay una versión nueva</span>
      <button onClick={() => updateServiceWorker(true)}>Actualizar</button>
      <button className="ghost" onClick={() => setNeedRefresh(false)} aria-label="Cerrar">
        ✕
      </button>
    </div>
  );
}
