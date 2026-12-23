// Takes the place of src/preview/server.ts in the live build, so the practice server is never shipped.
export const previewFetch = async (): Promise<Response> => new Response(null, { status: 404 });
export const previewWasUsed = (): boolean => false;
export const resetPreview = async (): Promise<void> => undefined;
