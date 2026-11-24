let request: Promise<string | undefined> | undefined;

export function automaticCity(activeCodes: string[]) {
  request ??= new Promise<string | undefined>((resolve) => {
    if (!window.isSecureContext || !navigator.geolocation) {
      resolve(undefined);
      return;
    }
    let settled = false;
    const finish = (city?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(watchdog);
      resolve(city);
    };
    const watchdog = setTimeout(() => finish(), 16000);
    try {
      navigator.geolocation.getCurrentPosition(
        async ({ coords }) => {
          if (settled) return;
          try {
            const { nearestCity } = await import("./geolocation");
            finish(
              Number.isFinite(coords.accuracy) &&
                coords.accuracy >= 0 &&
                coords.accuracy <= 10000
                ? nearestCity(coords.latitude, coords.longitude, activeCodes)
                : undefined,
            );
          } catch {
            finish();
          }
        },
        () => finish(),
        { timeout: 15000, maximumAge: 60000, enableHighAccuracy: true },
      );
    } catch {
      finish();
    }
  });
  return request;
}
