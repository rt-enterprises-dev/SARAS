/// <reference types="vite/client" />
/**
 * True in the build that runs on Cloudflare with the real server and database.
 * False in the preview build, which runs the same server code inside the visitor's own browser.
 */
export const SERVER_MODE = import.meta.env.VITE_SARAS_SERVER === "1";

/** The address of the live website, used in canonical links and shared cards. */
export const SITE_URL: string = import.meta.env.VITE_SITE_URL || "https://saras.edu.np";
