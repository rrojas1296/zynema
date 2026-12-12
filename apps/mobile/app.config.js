const { withAndroidManifest, withDangerousMod } = require("expo/config-plugins");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

// Opt-in for personal LAN servers. Never enables cleartext globally.
function localHttpHosts() {
  const hosts = (process.env.ZYNEMA_LOCAL_HTTP_HOSTS ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
  for (const host of hosts) {
    const privateIp =
      /^(127|10)\.(\d{1,3}\.){2}\d{1,3}$/.test(host) ||
      /^192\.168\.\d{1,3}\.\d{1,3}$/.test(host) ||
      /^172\.(1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3}$/.test(host);
    const localName =
      host === "localhost" || /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.local$/.test(host);
    if (
      (!privateIp && !localName) ||
      (privateIp && host.split(".").some((part) => Number(part) > 255))
    )
      throw new Error(`Invalid local HTTP host: ${host}`);
  }
  return [...new Set(hosts)];
}

module.exports = ({ config }) => {
  const hosts = localHttpHosts();
  if (!hosts.length) return config;
  const domains = Object.fromEntries(
    hosts
      .filter((host) => !/^\d/.test(host))
      .map((host) => [
        host,
        { NSExceptionAllowsInsecureHTTPLoads: true, NSIncludesSubdomains: false },
      ]),
  );
  config.ios = {
    ...config.ios,
    infoPlist: {
      ...config.ios?.infoPlist,
      NSLocalNetworkUsageDescription:
        "Connect to your selected Zynema server on your local network.",
      NSAppTransportSecurity: { NSExceptionDomains: domains },
    },
  };
  config = withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0];
    if (application)
      application.$["android:networkSecurityConfig"] = "@xml/zynema_network_security";
    return mod;
  });
  return withDangerousMod(config, [
    "android",
    async (mod) => {
      const directory = path.join(mod.modRequest.platformProjectRoot, "app/src/main/res/xml");
      await mkdir(directory, { recursive: true });
      const entries = hosts
        .map((host) => `<domain includeSubdomains="false">${host}</domain>`)
        .join("");
      await writeFile(
        path.join(directory, "zynema_network_security.xml"),
        `<?xml version="1.0" encoding="utf-8"?><network-security-config><base-config cleartextTrafficPermitted="false"/><domain-config cleartextTrafficPermitted="true">${entries}</domain-config></network-security-config>`,
      );
      return mod;
    },
  ]);
};
