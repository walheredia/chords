import { useEffect } from 'react';

/** Mantiene la pantalla encendida mientras el componente está visible. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let cancelled = false;

    const request = async () => {
      try {
        if (!cancelled && document.visibilityState === 'visible' && 'wakeLock' in navigator) {
          lock = await navigator.wakeLock.request('screen');
        }
      } catch {
        // Sin soporte o sin permiso: la app sigue funcionando igual.
      }
    };

    // iOS suelta el bloqueo al salir de la app; se vuelve a pedir al volver.
    const onVisibility = () => document.visibilityState === 'visible' && void request();

    void request();
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      void lock?.release().catch(() => {});
    };
  }, []);
}
