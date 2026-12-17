// Minimal type-only compatibility shim for Next.js Metadata & Viewport types.

export type Metadata = {
  metadataBase?: URL | null;
  title?: string | { default?: string; template?: string; absolute?: string } | null;
  description?: string | null;
  applicationName?: string | null;
  keywords?: string | string[] | null;
  icons?: Record<string, unknown>;
  alternates?: { canonical?: string; [key: string]: unknown };
  robots?: Record<string, unknown> | string | null;
  openGraph?: Record<string, unknown>;
  twitter?: Record<string, unknown>;
  [key: string]: unknown;
};

export type Viewport = {
  themeColor?: string;
  width?: string | number;
  initialScale?: number;
  [key: string]: unknown;
};
