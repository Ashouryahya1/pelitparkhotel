// Server only. Windows setup encrypts the local profile outside the public site.
const { execFileSync } = require("node:child_process");
const { existsSync } = require("node:fs");
const path = require("node:path");

function bookingConfig() {
  const env = process.env;
  if (env.ELEKTRA_API_KEY && env.ELEKTRA_HOTEL_ID) {
    return { mode: "key", hotel: env.ELEKTRA_HOTEL_ID, secret: env.ELEKTRA_API_KEY };
  }
  if (process.platform !== "win32" || !env.LOCALAPPDATA ||
      !existsSync(path.join(env.LOCALAPPDATA, "PelitParkHotel", "booking.dat"))) return null;
  const read = [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName System.Security",
    "$file=Join-Path $env:LOCALAPPDATA 'PelitParkHotel/booking.dat'",
    "$plain=[Security.Cryptography.ProtectedData]::Unprotect([IO.File]::ReadAllBytes($file),$null,'CurrentUser')",
    "[Console]::OpenStandardOutput().Write($plain,0,$plain.Length)",
  ].join("\n");
  try {
    const data = execFileSync(path.join(env.SystemRoot, "System32/WindowsPowerShell/v1.0/powershell.exe"),
      ["-NoProfile", "-NonInteractive", "-Command", read],
      { windowsHide: true, stdio: ["ignore", "pipe", "ignore"], timeout: 10000 });
    const config = JSON.parse(data.toString("utf8"));
    data.fill(0);
    return ["key", "user", "token"].includes(config.mode) ? config : null;
  } catch {
    throw new Error("Cannot read local booking credentials under this Windows user.");
  }
}
module.exports = { bookingConfig };
