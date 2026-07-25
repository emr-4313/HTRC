// Polyfill Map.prototype.getOrInsertComputed — required by pdfjs-dist v6
if (!('getOrInsertComputed' in Map.prototype)) {
  // @ts-expect-error polyfill
  Map.prototype.getOrInsertComputed = function <K, V>(
    key: K,
    callbackfn: (key: K) => V,
  ): V {
    if (!this.has(key)) this.set(key, callbackfn(key));
    return this.get(key);
  };
}

import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
