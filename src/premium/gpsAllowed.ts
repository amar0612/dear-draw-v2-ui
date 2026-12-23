/**
 * False when the page around the app has switched location off, as the Claude
 * preview does. The phone is then never asked, so no setting on it can help.
 */
export function gpsAllowed(): boolean {
  const d = document as Document & { permissionsPolicy?: Policy; featurePolicy?: Policy };
  const policy = d.permissionsPolicy ?? d.featurePolicy;
  if (policy) return policy.allowsFeature("geolocation");
  // Browsers that cannot say (Safari, Firefox): the preview is the only build that is shown inside another page.
  return !(import.meta.env.VITE_ROUTER === "memory" && window.self !== window.top);
}
interface Policy { allowsFeature(name: string): boolean }
