/* SEVT assistant identity configuration — single source of truth. */
(function () {
  "use strict";
  var DEFAULT_NAME = "May";
  var LEGACY_DEFAULT_NAME = "Sini";
  var SCHEMA_VERSION = 2;

  function sanitizeName(v) {
    return String(v == null ? "" : v)
      .replace(/[\u0000-\u001f<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 32);
  }

  function defaultName() { return DEFAULT_NAME; }

  function resolveName(v) {
    return sanitizeName(v) || DEFAULT_NAME;
  }

  function isLegacyDefaultName(v) {
    return sanitizeName(v).toLowerCase() === LEGACY_DEFAULT_NAME.toLowerCase();
  }

  window.SEVT_ASSISTANT = {
    DEFAULT_NAME: DEFAULT_NAME,
    LEGACY_DEFAULT_NAME: LEGACY_DEFAULT_NAME,
    SCHEMA_VERSION: SCHEMA_VERSION,
    defaultName: defaultName,
    resolveName: resolveName,
    sanitizeName: sanitizeName,
    isLegacyDefaultName: isLegacyDefaultName
  };
})();
