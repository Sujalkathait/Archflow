// Small standalone replacements for the two hosted-space helpers the app
// used, so the downloadable version needs no server or SDK.

/** Top safe-area spacer (notch / status bar). Zero height on desktop. */
export function SafeAreaTopScrim({
  backgroundColor,
}: {
  backgroundColor?: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        height: "env(safe-area-inset-top, 0px)",
        backgroundColor: backgroundColor ?? "transparent",
        flexShrink: 0,
      }}
    />
  );
}

/** Base64-encode bytes (used to embed the handwritten font in exports). */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}
