// Polyfill newer Map/Math APIs that pdfjs-dist v6 uses,
// before the worker bundle loads.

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

if (!('getOrInsert' in Map.prototype)) {
  // @ts-expect-error polyfill
  Map.prototype.getOrInsert = function <K, V>(key: K, defaultValue: V): V {
    if (!this.has(key)) this.set(key, defaultValue);
    return this.get(key);
  };
}

if (!('sumPrecise' in Math)) {
  // @ts-expect-error polyfill — simple fallback
  Math.sumPrecise = (...values: number[]) => values.reduce((a, b) => a + b, 0);
}

// Now load the real PDF.js worker
import 'pdfjs-dist/build/pdf.worker.mjs';
