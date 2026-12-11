import { useRegisterSW } from 'virtual:pwa-register/react';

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
