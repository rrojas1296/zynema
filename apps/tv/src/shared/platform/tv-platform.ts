type Tizen = {
  tvinputdevice?: {
    getSupportedKeys: () => { name: string }[];
    registerKeyBatch: (keys: string[]) => void;
  };
};

export function detectPlatform() {
  if ("tizen" in window || /Tizen/i.test(navigator.userAgent)) return "tizen";
  if ("webOS" in window || /webOS|web0S/i.test(navigator.userAgent)) return "webos";
  return "browser";
}

export function registerMediaKeys() {
  const tizen = (window as Window & { tizen?: Tizen }).tizen;
  const device = tizen?.tvinputdevice;
  if (!device) return;
  try {
    const media = [
      "MediaPlayPause",
      "MediaPlay",
      "MediaPause",
      "MediaStop",
      "MediaFastForward",
      "MediaRewind",
    ];
    const keys = device
      .getSupportedKeys()
      .map(({ name }) => name)
      .filter((key) => media.includes(key));
    if (keys.length) device.registerKeyBatch(keys);
  } catch {
    // Every media action remains available through the on-screen controls.
  }
}
