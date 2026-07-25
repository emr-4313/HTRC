import React, { useState, useRef, useEffect, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { ZoomIn, ZoomOut, ChevronUp, ChevronDown } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.mjs',
  import.meta.url,
).href;


// ─── Single page canvas ───────────────────────────────────────────────────────

interface PdfPageProps {
  pdf: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
  onVisible: (pageNumber: number) => void;
}

const PdfPage = ({ pdf, pageNumber, scale, onVisible }: PdfPageProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const renderTaskRef = useRef<pdfjsLib.RenderTask | null>(null);

  useEffect(() => {
    let cancelled = false;
    const render = async () => {
      if (!canvasRef.current) return;
      if (renderTaskRef.current) {
        try { await renderTaskRef.current.cancel(); } catch { /* ok */ }
      }
      const page = await pdf.getPage(pageNumber);
      if (cancelled) return;
      const viewport = page.getViewport({ scale });
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx || cancelled) return;
      canvas.height = viewport.height;
      canvas.width = viewport.width;
      const task = page.render({ canvasContext: ctx, viewport });
      renderTaskRef.current = task;
      try { await task.promise; } catch { /* cancelled */ }
    };
    render();
    return () => { cancelled = true; };
  }, [pdf, pageNumber, scale]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) onVisible(pageNumber); },
      { threshold: 0.3 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [pageNumber, onVisible]);

  return (
    <div ref={wrapRef} data-page={pageNumber} className="flex flex-col items-center mb-6">
      <div className="w-full max-w-fit mb-1 text-[10px] text-primary/30 tracking-widest font-bold select-none">
        PAGE {pageNumber}
      </div>
      <canvas
        ref={canvasRef}
        className="max-w-full border border-primary/20 shadow-[0_0_24px_rgba(0,0,0,0.7)]"
        style={{ display: 'block' }}
        data-testid={`canvas-page-${pageNumber}`}
      />
    </div>
  );
};

// ─── Reader ───────────────────────────────────────────────────────────────────

interface ReaderProps {
  pdf: pdfjsLib.PDFDocumentProxy;
  filename: string;
}

const Reader = ({ pdf, filename }: ReaderProps) => {
  const [scale, setScale] = useState(1.5);
  const [currentPage, setCurrentPage] = useState(1);
  const [progress, setProgress] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const totalPages = pdf.numPages;

  const handleVisible = useCallback((p: number) => setCurrentPage(p), []);

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const t = e.currentTarget;
    const max = t.scrollHeight - t.clientHeight;
    setProgress(max > 0 ? (t.scrollTop / max) * 100 : 100);
  };

  const scrollToPage = (p: number) => {
    scrollRef.current
      ?.querySelector(`[data-page="${p}"]`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col h-full w-full bg-black text-primary relative z-10 crt-flicker">

      {/* ── Top bar ── */}
      <div className="flex items-center justify-between px-4 py-2 border-b border-primary/30 bg-black z-20 shrink-0 gap-3 flex-wrap">
        {/* Title */}
        <div className="flex items-center gap-4 min-w-0 overflow-hidden">
          <div className="text-xs font-bold tracking-[0.2em] text-primary amber-glow whitespace-nowrap">
            [HTRC] DOCUMENT ARCHIVE TERMINAL
          </div>
          <div className="hidden md:block h-4 w-px bg-primary/30" />
          <div className="hidden md:block text-[11px] text-primary/50 tracking-widest truncate">
            {filename.toUpperCase()}
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Page nav */}
          <div className="flex items-center border border-primary/40 bg-black/50 text-xs h-8 font-bold tracking-widest">
            <button
              onClick={() => scrollToPage(Math.max(1, currentPage - 1))}
              disabled={currentPage <= 1}
              className="px-3 hover:bg-primary/20 h-full border-r border-primary/40 transition-colors disabled:opacity-30"
              data-testid="button-prev-page"
            >
              <ChevronUp size={13} />
            </button>
            <div className="px-3 text-primary/80 whitespace-nowrap text-[11px]">
              {currentPage} / {totalPages}
            </div>
            <button
              onClick={() => scrollToPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage >= totalPages}
              className="px-3 hover:bg-primary/20 h-full border-l border-primary/40 transition-colors disabled:opacity-30"
              data-testid="button-next-page"
            >
              <ChevronDown size={13} />
            </button>
          </div>

          {/* Zoom */}
          <div className="flex items-center border border-primary/40 bg-black/50 text-xs h-8 font-bold tracking-widest">
            <button
              onClick={() => setScale(s => Math.max(0.5, +(s - 0.25).toFixed(2)))}
              className="px-3 hover:bg-primary/20 h-full border-r border-primary/40 transition-colors"
              data-testid="button-zoom-out"
            >
              <ZoomOut size={13} />
            </button>
            <div className="px-3 text-primary/80 min-w-[4rem] text-center text-[11px]">
              {Math.round(scale * 100)}%
            </div>
            <button
              onClick={() => setScale(s => Math.min(3, +(s + 0.25).toFixed(2)))}
              className="px-3 hover:bg-primary/20 h-full border-l border-primary/40 transition-colors"
              data-testid="button-zoom-in"
            >
              <ZoomIn size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Pages ── */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-auto w-full"
        onScroll={handleScroll}
      >
        <div className="flex flex-col items-center py-6 px-4">
          {Array.from({ length: totalPages }, (_, i) => (
            <PdfPage
              key={`p${i + 1}-s${scale}`}
              pdf={pdf}
              pageNumber={i + 1}
              scale={scale}
              onVisible={handleVisible}
            />
          ))}
        </div>
      </div>

      {/* ── Footer ── */}
      <div className="h-8 border-t border-primary/30 bg-black flex items-center px-4 text-[10px] text-primary/60 tracking-widest font-bold shrink-0">
        <div className="flex-1 flex items-center gap-4">
          <div className="w-1.5 h-1.5 rounded-full bg-[#16a34a] shadow-[0_0_5px_#16a34a]" />
          <span>STATUS: SECURE LINK ACTIVE // CLASSIFIED</span>
          <div className="h-px bg-primary/20 flex-1 hidden md:block" />
        </div>
        <div className="flex items-center gap-3 w-48 md:w-64 ml-4">
          <span className="hidden sm:inline">READING PROGRESS</span>
          <div className="flex-1 h-1.5 bg-primary/10 border border-primary/30 relative overflow-hidden">
            <div
              className="absolute top-0 left-0 h-full bg-primary shadow-[0_0_8px_rgba(255,176,0,0.8)] transition-all duration-150"
              style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
            />
          </div>
          <span className="w-8 text-right text-primary">{Math.round(progress)}%</span>
        </div>
      </div>
    </div>
  );
};

// ─── Root ─────────────────────────────────────────────────────────────────────

type AppState =
  | { stage: 'loading' }
  | { stage: 'reading'; pdf: pdfjsLib.PDFDocumentProxy; filename: string }
  | { stage: 'error'; message: string };

const PDF_PATH = `${import.meta.env.BASE_URL}htrc.pdf`.replace('//', '/');
const PDF_FILENAME = 'Helix_Thermal_Reactor_Core.pdf';

export default function App() {
  const [state, setState] = useState<AppState>({ stage: 'loading' });

  useEffect(() => {
    let destroyed = false;
    const load = async () => {
      try {
        const res = await fetch(PDF_PATH);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.arrayBuffer();
        if (destroyed) return;
        const pdf = await pdfjsLib.getDocument({ data }).promise;
        if (destroyed) { pdf.destroy(); return; }
        setState({ stage: 'reading', pdf, filename: PDF_FILENAME });
      } catch (err) {
        if (!destroyed) setState({ stage: 'error', message: String(err) });
      }
    };
    load();
    return () => { destroyed = true; };
  }, []);

  return (
    <div className="w-screen h-screen bg-black text-primary overflow-hidden flex flex-col font-mono relative">
      <div className="crt-overlay" />

      {state.stage === 'loading' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 crt-flicker">
          <div className="text-4xl font-bold text-primary tracking-[0.2em] amber-glow text-center px-4">
            HELIX THERMAL<br />REACTOR CORE
          </div>
          <div className="bg-primary text-black px-3 py-1 font-bold text-sm tracking-widest">
            [HTRC] TERMINAL
          </div>
          <div className="mt-6 text-primary/60 text-xs tracking-widest animate-pulse">
            LOADING TRANSMISSION...
          </div>
          <div className="w-64 h-1 bg-primary/10 border border-primary/30 overflow-hidden">
            <div className="h-full bg-primary animate-[scan_1.2s_ease-in-out_infinite]" style={{ width: '40%' }} />
          </div>
        </div>
      )}

      {state.stage === 'reading' && (
        <Reader pdf={state.pdf} filename={state.filename} />
      )}

      {state.stage === 'error' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 crt-flicker">
          <div className="text-red-500 text-xl tracking-[0.3em] font-bold">TRANSMISSION ERROR</div>
          <div className="text-red-400/60 text-xs tracking-widest max-w-sm text-center">
            {state.message}
          </div>
        </div>
      )}
    </div>
  );
}
