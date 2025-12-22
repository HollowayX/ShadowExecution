import { createConfig, http } from 'wagmi';
import { sepolia } from 'wagmi/chains';
import { coinbaseWallet, injected } from 'wagmi/connectors';

export const config = createConfig({
  chains: [sepolia],
  connectors: [
    injected({ shimDisconnect: true }),
    coinbaseWallet({ appName: 'Shadow Execution Quiz', chainId: sepolia.id, preference: 'all' }),
  ],
  ssr: false,
  transports: {
    [sepolia.id]: http('https://1rpc.io/sepolia'),
  },
});
