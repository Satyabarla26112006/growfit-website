"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./book.css";

declare global { interface Window { pdfjsLib?: any } }
const PDF_PATH = "/books/Health%20and%20Fitness%20Book%20v6.pdf";

export default function BookPage() {
  const currentCanvas = useRef<HTMLCanvasElement>(null);
  const nextCanvas = useRef<HTMLCanvasElement>(null);
  const pdfRef = useRef<any>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const pointerStart = useRef<number | null>(null);
  const pointerNow = useRef(0);
  const turning = useRef(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [drag, setDrag] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        if (!window.pdfjsLib) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("PDF.js could not load"));
            document.head.appendChild(script);
          });
        }
        if (!active) return;
        window.pdfjsLib!.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const pdf = await window.pdfjsLib!.getDocument(PDF_PATH).promise;
        if (!active) return;
        pdfRef.current = pdf;
        setTotal(pdf.numPages);
        setLoading(false);
      } catch {
        if (active) {
          setError("The digital edition could not be loaded. Please refresh and try again.");
          setLoading(false);
        }
      }
    };
    void load();
    return () => { active = false; };
  }, []);

  const renderPage = useCallback(async (number: number, canvas: HTMLCanvasElement | null) => {
    if (!pdfRef.current || !canvas || number < 1 || number > pdfRef.current.numPages) return;
    const pdfPage = await pdfRef.current.getPage(number);
    const base = pdfPage.getViewport({ scale: 1 });
    const availableWidth = Math.min(760, Math.max(240, (stageRef.current?.clientWidth || window.innerWidth) - 100));
    const scale = Math.min(1.8, availableWidth / base.width) * zoom;
    const viewport = pdfPage.getViewport({ scale });
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(viewport.width * ratio);
    canvas.height = Math.round(viewport.height * ratio);
    canvas.style.width = `${viewport.width}px`;
    canvas.style.height = `${viewport.height}px`;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    await pdfPage.render({ canvasContext: ctx, viewport }).promise;
  }, [zoom]);

  useEffect(() => {
    if (!total) return;
    let cancelled = false;
    const draw = async () => {
      await renderPage(page, currentCanvas.current);
      if (!cancelled) await renderPage(Math.min(total, page + 1), nextCanvas.current);
    };
    void draw();
    return () => { cancelled = true; };
  }, [page, total, zoom, renderPage]);

  const finishTurn = async (direction: "next" | "prev") => {
    if (turning.current || !total) return;
    const target = Math.max(1, Math.min(total, page + (direction === "next" ? 1 : -1)));
    if (target === page) return;
    turning.current = true;
    if (direction === "prev") await renderPage(target, nextCanvas.current);
    setDrag(direction === "next" ? -100 : 100);
    setAnimating(true);
    window.setTimeout(async () => {
      setPage(target);
      setDrag(0);
      setAnimating(false);
      turning.current = false;
    }, 520);
  };

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (turning.current || animating) return;
    pointerStart.current = event.clientX;
    pointerNow.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStart.current === null || turning.current) return;
    pointerNow.current = event.clientX;
    const delta = event.clientX - pointerStart.current;
    const limit = stageRef.current?.clientWidth || 700;
    setDrag(Math.max(-Math.min(115, limit * .22), Math.min(Math.min(115, limit * .22), delta * .42)));
  };
  const onPointerUp = () => {
    if (pointerStart.current === null) return;
    const delta = pointerNow.current - pointerStart.current;
    pointerStart.current = null;
    pointerNow.current = 0;
    if (Math.abs(delta) > 55) void finishTurn(delta < 0 ? "next" : "prev");
    else { setDrag(0); }
  };

  const goToPage = async (value: number) => {
    const target = Math.max(1, Math.min(total, Math.floor(value)));
    if (!target || target === page || turning.current) return;
    setPage(target);
  };
  const toggleFullscreen = async () => {
    if (!document.fullscreenElement) {
      await stageRef.current?.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") void finishTurn("next");
      if (event.key === "ArrowLeft") void finishTurn("prev");
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const sheetStyle = {
    transform: `perspective(1800px) rotateY(${drag * .55}deg) translateX(${drag * .12}px)`,
    transition: animating ? "transform 520ms cubic-bezier(.2,.72,.18,1)" : "none",
  };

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

      <section className="reader-wrap">
        <div className="reader-toolbar">
          <div className="reader-label"><span className="reader-live-dot" /> YOUR DIGITAL BOOK</div>
          <div className="reader-actions">
            <button onClick={() => setZoom(v => Math.max(.8, +(v - .1).toFixed(2)))} aria-label="Zoom out">−</button>
            <span>{Math.round(zoom * 100)}%</span>
            <button onClick={() => setZoom(v => Math.min(1.4, +(v + .1).toFixed(2)))} aria-label="Zoom in">+</button>
            <button onClick={toggleFullscreen} aria-label="Fullscreen">{fullscreen ? "↙" : "⛶"}</button>
          </div>
        </div>

        <div className="book-stage" ref={stageRef}>
          {loading && <div className="reader-state"><div className="reader-spinner" />Opening your book…</div>}
          {!loading && error && <div className="reader-state reader-error"><h2>Book unavailable</h2><p>{error}</p><button onClick={() => window.location.reload()}>Reload book</button></div>}
          {total > 0 && (
            <div className="physical-book">
              <div className="book-pages-stack" />
              <div className="book-paper-under"><canvas ref={nextCanvas} /></div>
              <div className="book-paper" style={sheetStyle}>
                <canvas ref={currentCanvas} />
                <div className="paper-gloss" />
              </div>
              <div className="book-cover-edge" />
              <div className="paper-shadow" />
            </div>
          )}
          {total > 0 && <div className="touch-instruction">DRAG THE PAGE TO TURN <span>← →</span></div>}
          {total > 0 && <div className="stage-page-number">{page} <i>/</i> {total}</div>}
          {total > 0 && <div className="swipe-capture" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp} aria-label="Swipe or drag the page to turn it" />}
        </div>

        {total > 0 && <div className="reader-bottom">
          <span>PAGE</span>
          <input aria-label="Go to page" type="number" min="1" max={total} value={page} onChange={e => goToPage(Number(e.target.value))} />
          <span>OF {total}</span>
          <div className="reader-progress"><span style={{width: `${(page / total) * 100}%`}} /></div>
          <span>{Math.round(page / total * 100)}%</span>
        </div>}
      </section>
      <p className="book-hint">Touch the page and swipe left or right — just like turning a real book.</p>
      <footer className="book-footer">GROWFIT · YOUR HEALTH. YOUR PROGRESS.</footer>
    </main>
  );
}
