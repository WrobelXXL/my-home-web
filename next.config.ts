import type { NextConfig } from "next";

// Der Browser spricht nur mit dieser Webseite, sie reicht /api an die API weiter (Repo my-home-api).
// Der Wert wird beim Bauen fest eingetragen.
const API = process.env.API_URL || "http://my-home-api:8000";

// Nur diese Adressen dürfen die Karten und ihre Fenster (app/karte) einbetten, mehrere mit Leerzeichen getrennt.
// Dazu kommt immer "home" im selben Netz: über haus.beispiel aufgerufen darf auch http://home.beispiel
const HOME_ASSISTANT = process.env.HOME_ASSISTANT || "http://home.local http://homeassistant.local:8123";

const SICHER = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "no-referrer" },
];

const config: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  rewrites: async () => [{ source: "/api/:pfad*", destination: `${API}/api/:pfad*` }],
  headers: async () => [
    { source: "/((?!karte$|karte/details$|karte/raeume$|karte/server$).*)", headers: [...SICHER, { key: "X-Frame-Options", value: "DENY" }] },
    { source: "/karte/:teil(details|raeume|server)?", headers: [...SICHER, { key: "Content-Security-Policy", value: `frame-ancestors ${HOME_ASSISTANT}` }] },
    {
      source: "/karte/:teil(details|raeume|server)?", has: [{ type: "host", value: "[a-z0-9-]+\\.(?<netz>[a-z][a-z0-9.-]*)" }],
      headers: [{ key: "Content-Security-Policy", value: `frame-ancestors http://home.:netz ${HOME_ASSISTANT}` }],
    },
    // Home Assistant lädt die Karte als Modul von hier, immer in der neuesten Fassung
    ...["/karte.js", "/karten/:datei"].map((source) => ({ source, headers: [
      { key: "Access-Control-Allow-Origin", value: "*" }, { key: "Cache-Control", value: "no-cache" },
    ] })),
  ],
};

export default config;
