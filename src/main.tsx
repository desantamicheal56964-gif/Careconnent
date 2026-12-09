import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Case A (Google Maps Demo Key Quota Defense): surface auth/quota errors gracefully
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a ?? '')).join(' ');
  if (/OverQuotaMapError|QuotaExceededError|REQUEST_DENIED|OVER_QUERY_LIMIT/i.test(msg)) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
};

createRoot(document.getElementById('root')!).render(<App />);
