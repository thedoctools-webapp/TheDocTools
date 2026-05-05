import { Globe } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const v4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
const v6 = /^([0-9a-fA-F:]+)$/;

const inspect = (input: string): string => {
  const ip = input.trim();
  if (v4.test(ip)) {
    const parts = ip.split(".").map(Number);
    if (parts.some(n => n < 0 || n > 255)) throw new Error("Invalid IPv4 octet");
    const long = (((parts[0] << 24) >>> 0) + (parts[1] << 16) + (parts[2] << 8) + parts[3]) >>> 0;
    const hex = parts.map(n => n.toString(16).padStart(2, "0")).join(":");
    const bin = parts.map(n => n.toString(2).padStart(8, "0")).join(".");
    let kind = "Public";
    if (parts[0] === 10) kind = "Private (10.0.0.0/8)";
    else if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) kind = "Private (172.16.0.0/12)";
    else if (parts[0] === 192 && parts[1] === 168) kind = "Private (192.168.0.0/16)";
    else if (parts[0] === 127) kind = "Loopback (127.0.0.0/8)";
    else if (parts[0] >= 224 && parts[0] <= 239) kind = "Multicast";
    else if (parts[0] === 169 && parts[1] === 254) kind = "Link-local";
    return `IPv4: ${ip}\nClass: ${kind}\nDecimal: ${long}\nHex: 0x${long.toString(16).toUpperCase()}\nColon-hex: ${hex}\nBinary: ${bin}`;
  }
  if (ip.includes(":") && v6.test(ip)) {
    return `IPv6: ${ip}\nFormat: valid hexadecimal IPv6\nNote: full geolocation requires an external API`;
  }
  throw new Error("Invalid IP address");
};

const IpAddressLookup = () => (
  <DevToolLayout
    title="IP Address Inspector"
    description="Analyze IPv4/IPv6 addresses (class, ranges, decimal, binary)"
    icon={Globe}
    colorClass="bg-tool-dev-web"
    href="/ip-address-inspector"
    inputLabel="IP Address"
    outputLabel="Details"
    inputPlaceholder="192.168.1.1"
    actionLabel="Inspect"
    process={inspect}
    liveProcess
  />
);

export default IpAddressLookup;
