import { getDefaultConfig } from "@rainbow-me/rainbowkit";
import { defineChain } from "viem";

export const irysTestnet = defineChain({
  id: 1270,
  name: "Irys Testnet",
  nativeCurrency: {
    decimals: 18,
    name: "IRYS",
    symbol: "IRYS",
  },
  rpcUrls: {
    default: {
      http: ["https://testnet-rpc.irys.xyz/v1/execution-rpc"],
    },
    public: {
      http: ["https://testnet-rpc.irys.xyz/v1/execution-rpc"],
    },
  },
  blockExplorers: {
    default: {
      name: "Irys Explorer",
      url: "https://testnet-explorer.irys.xyz",
    },
  },
  testnet: true,
});

export const config = getDefaultConfig({
  appName: "Health Nexus",
  projectId: "21fef48091f12692cad574a6f7753643",
  chains: [irysTestnet],
  ssr: false,
});
