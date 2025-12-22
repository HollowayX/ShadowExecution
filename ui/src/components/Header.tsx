import { ConnectButton } from '@rainbow-me/rainbowkit';
import '../styles/Header.css';

export function Header() {
  return (
    <header className="app-header">
      <div className="header-copy">
        <p className="eyebrow">Shadow Execution · Zama FHE</p>
        <h1>Encrypted Quiz Arena</h1>
        <p className="subtitle">
          Join the game, answer four fully homomorphic questions, and earn 100 shielded points when you nail the
          secret pattern.
        </p>
      </div>
      <ConnectButton chainStatus="name" />
    </header>
  );
}
