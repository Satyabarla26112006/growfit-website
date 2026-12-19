"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./book.css";

declare global {
  interface Window { pdfjsLib?: any; }
}

const PDF_PATH = "/books/Health%20and%20Fitness%20Book%20v6.pdf";

export default function BookPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nextCanvasRef = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<any>(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [turn, setTurn] = useState<"next" | "prev" | "">("");
  const [target, setTarget] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        if (!window.pdfjsLib) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Could not load the PDF reader."));
            document.head.appendChild(script);
          });
        }
        if (!alive) return;
        const pdfjs = window.pdfjsLib;
        pdfjs.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const doc = await pdfjs.getDocument(PDF_PATH).promise;
        if (!alive) return;
        pdfRef.current = doc;
        setTotal(doc.numPages);
        setLoading(false);
      } catch {
        if (alive) {
          setError("The book PDF has not been added to the website yet. Add the converted PDF at public/books/health-and-fitness.pdf, then this reader will load the complete book.");
          setLoading(false);
        }
      }
    };
    load();
    return () => { alive = false; };
  }, []);

  const renderPage = useCallback(async (number: number, canvas: HTMLCanvasElement | null) => {
    if (!pdfRef.current || !canvas || number < 1 || number > pdfRef.current.numPages) return;
    const pdfPage = await pdfRef.current.getPage(number);
    const base = pdfPage.getViewport({ scale: 1 });
    const maxWidth = Math.min(620, Math.max(280, (window.innerWidth - 72) / 2));
    const scale = Math.min(1.55, maxWidth / base.width) * zoom;
    const viewport = pdfPage.getViewport({ scale });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(viewport.width * ratio);
    canvas.height = Math.floor(viewport.height * ratio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    await pdfPage.render({ canvasContext: context, viewport }).promise;
  }, [zoom]);

  useEffect(() => {
    if (!total || turn) return;
    renderPage(page, canvasRef.current);
    renderPage(Math.min(total, page + 1), nextCanvasRef.current);
  }, [page, total, zoom, turn, renderPage]);

  const changePage = async (direction: "next" | "prev") => {
    if (busy.current || !total) return;
    const next = Math.min(total, Math.max(1, page + (direction === "next" ? 1 : -1)));
    if (next === page) return;
    busy.current = true;
    await renderPage(direction === "next" ? next : page, nextCanvasRef.current);
    setTarget(next);
    setTurn(direction);
    window.setTimeout(() => {
      setPage(next);
      setTurn("");
      busy.current = false;
    }, 620);
  };

  const goToPage = (value: number) => {
    const next = Math.max(1, Math.min(total || 1, value));
    setPage(next);
    setTurn("");
  };

  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await shellRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") void changePage("next");
      if (event.key === "ArrowLeft") void changePage("prev");
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <main className="book-page">
      <header className="book-topbar">
        <Link href="/" className="book-brand"><span className="book-brand-mark">G</span> GrowFit</Link>
        <Link href="/" className="book-back">← Back to website</Link>
      </header>

      <section className="book-intro">
        <div className="book-kicker">THE GROWFIT LIBRARY</div>
        <h1>Health <em>&</em> Fitness</h1>
        <p>Mindset · Goals · Nutrition · Workouts · Recovery</p>
        <div className="book-author">A practical guide by <strong>Satya Barla</strong></div>
      </section>

      <section className="reader-wrap" ref={shellRef}>
        <div className="reader-toolbar">
          <div className="reader-label"><span className="reader-live-dot" /> DIGITAL EDITION</div>
          <div className="reader-actions">
            <button onClick={() => setZoom(v => Math.max(.75, +(v - .1).toFixed(2)))} aria-label="Zoom out">−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(v => Math.min(1.5, +(v + .1).toFixed(2)))} aria-label="Zoom in">+</button>
            <button onClick={toggleFullscreen} aria-label="Toggle fullscreen">⛶</button>
          </div>
        </div>

        <div className="book-stage">
          {loading && <div className="reader-state"><div className="reader-spinner" />Preparing your book…</div>}
          {!loading && error && <div className="reader-state reader-error"><div className="reader-error-icon">▤</div><h2>One final file is needed</h2><p>{error}</p><span>Expected file: <code>public/books/health-and-fitness.pdf</code></span></div>}
          {total > 0 && (
            <div className="open-book">
              <div className="book-spine" />
              <div className="book-left-page"><div className="paper-placeholder">GROWFIT<br /><small>HEALTH & FITNESS</small></div></div>
              <div className="book-right-page">
                <canvas ref={canvasRef} className="book-canvas" />
                <div className={`turning-sheet ${turn ? `turning-${turn}` : ""}`}>
                  <div className="turn-face turn-front"><canvas ref={nextCanvasRef} /></div>
                  <div className="turn-face turn-back"><span>GROWFIT</span></div>
                </div>
              </div>
              <button className="page-hit page-hit-left" onClick={() => void changePage("prev")} aria-label="Previous page" />
              <button className="page-hit page-hit-right" onClick={() => void changePage("next")} aria-label="Next page" />
            </div>
          )}
        </div>

        {total > 0 && <div className="reader-controls">
          <button className="reader-nav" onClick={() => void changePage("prev")} disabled={page <= 1}>← <span>Previous</span></button>
          <div className="page-indicator"><input aria-label="Current page" type="number" min="1" max={total} value={page} onChange={e => goToPage(Number(e.target.value))} /><span>/ {total}</span></div>
          <div className="page-progress"><span style={{ width: `${(page / total) * 100}%` }} /></div>
          <button className="reader-nav" onClick={() => void changePage("next")} disabled={page >= total}><span>Next</span> →</button>
        </div>}
      </section>
      <p className="book-hint">Use the arrows, click either page edge, or press ← → on your keyboard to turn pages.</p>
      <footer className="book-footer">© {new Date().getFullYear()} GrowFit · Your Health. Your Progress.</footer>
    </main>
  );
}
