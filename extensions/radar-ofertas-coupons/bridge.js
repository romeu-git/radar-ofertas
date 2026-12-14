(() => {
  const VERSION = "0.1.0";
  document.documentElement.dataset.radarExtension = VERSION;
  window.postMessage(
    { type: "RADAR_EXTENSION_PRESENT", version: VERSION },
    "*"
  );

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    if (event.data?.type === "RADAR_EXTENSION_PING") {
      window.postMessage(
        { type: "RADAR_EXTENSION_PRESENT", version: VERSION },
        "*"
      );
    }
  });
})();
