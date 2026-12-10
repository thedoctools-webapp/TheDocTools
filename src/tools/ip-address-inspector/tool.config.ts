import type { ToolConfig } from "../types";

const config: ToolConfig = {
  name: "IP Address Inspector",
  slug: "ip-address-inspector",
  category: "Web Utilities",
  description: "Check an IPv4 or IPv6 address: its kind, other forms, and the network range when you add a prefix such as /24.",
  tier: "free",
  keywords: ["ip","ipv4","ipv6","cidr","subnet","network"],
  faq: [
    { q: "Is anything uploaded?", a: "No. Everything runs in your browser and nothing leaves this device." },
    { q: "Does it show location or owner?", a: "No. That needs an outside lookup service, and this tool sends nothing from your device." },
    { q: "Can I enter a network?", a: "Yes. Add a prefix such as 192.168.1.10/24 or 2001:db8::/48 to see the network, mask and range." },
  ],
  howToSteps: ["Type an address, with a prefix such as /24 if you want the network","Inspect address","Copy or download the result"],
  related: ["url-parser","http-header-parser","user-agent-parser"],
  privacy: "local",
  input: { accept: "text/plain", multiple: false, minFiles: 1, maxFiles: 1, maxSizeMb: 1 },
  output: { mime: "text/plain;charset=utf-8", fileName: "ip-address.txt" },
};

export default config;
