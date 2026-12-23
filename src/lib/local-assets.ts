/// <reference types="vite/client" />
// Resolves locally committed public assets (/images/*, /uploads/*, /favicon.svg)
// to Vite-bundled inline URLs when built as a single-file bundle, with seamless
// fallback to the original public path in SSR/Node environments.

const BUNDLED_PUBLIC_MODULES = import.meta.glob<string>(
  "../assets/public-mirror/**/*.{jpg,jpeg,png,webp,svg}",
  { eager: true, import: "default", query: "?url" },
);

const BUNDLED_ASSET_MAP: Record<string, string> = {};
const BUNDLED_ASSET_VALUES = new Set<string>();

for (const [key, value] of Object.entries(BUNDLED_PUBLIC_MODULES)) {
  const idx = key.indexOf("/public-mirror/");
  if (idx !== -1 && typeof value === "string" && value) {
    const publicPath = key.slice(idx + "/public-mirror".length);
    BUNDLED_ASSET_MAP[publicPath] = value;
    BUNDLED_ASSET_VALUES.add(value);
  }
}

/** Lets the preview show pictures that were uploaded in this browser. */
export function registerAsset(publicPath: string, dataUrl: string): void {
  BUNDLED_ASSET_MAP[publicPath] = dataUrl;
  BUNDLED_ASSET_VALUES.add(dataUrl);
}

export function resolveBundledAsset(publicPath: string): string | undefined {
  return BUNDLED_ASSET_MAP[publicPath];
}

export function isBundledAssetValue(url: string): boolean {
  return BUNDLED_ASSET_VALUES.has(url);
}
