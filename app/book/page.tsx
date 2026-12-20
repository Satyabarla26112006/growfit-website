"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import "./book.css";

declare global {
  interface Window { pdfjsLib?: any }
}

const PDF_PATH = "/books/Health%20and%20Fitness%20Book%20v6.pdf";
const PAGE_COUNT_FALLBACK = 318;

export default function BookPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const flipRef = useRef<any>(null);
  const pdfRef = useRef<any>(null);
  const renderedRef = useRef<Set<number>>(new Set());
  const renderingRef = useRef<Set<number>>(new Set());
  const [total, setTotal] = useState(PAGE_COUNT_FALLBACK);
  const [page, setPage] = useState(1);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [fullscreen, setFullscreen] = useState(false);

  const renderPdfPage = useCallback(async (number: number) => {
    const pdf = pdfRef.current;
    const host = hostRef.current;
    if (!pdf || !host || number < 1 || number > pdf.numPages || renderedRef.current.has(number) || renderingRef.current.has(number)) return;
    const targets = Array.from(host.querySelectorAll<HTMLCanvasElement>(`[data-pdf-page="${number}"] canvas`));
    if (!targets.length) return;
    renderingRef.current.add(number);
    try {
      const pdfPage = await pdf.getPage(number);
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(1.55, 680 / base.height);
      const viewport = pdfPage.getViewport({ scale });
      const ratio = Math.min(window.devicePixelRatio || 1, 1.7);
      for (const target of targets) {
        target.width = Math.round(viewport.width * ratio);
        target.height = Math.round(viewport.height * ratio);
        const ctx = target.getContext("2d", { alpha: false });
        if (!ctx) continue;
        ctx.fillStyle = "#fffdf8";
        ctx.fillRect(0, 0, target.width, target.height);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        await pdfPage.render({ canvasContext: ctx, viewport }).promise;
      }
      renderedRef.current.add(number);
    } catch (e) {
      console.error("PDF page render failed", number, e);
    } finally {
      renderingRef.current.delete(number);
    }
  }, []);

  const renderNearby = useCallback((center: number) => {
    for (let n = Math.max(1, center - 3); n <= Math.min(total, center + 4); n++) void renderPdfPage(n);
  }, [renderPdfPage, total]);

  useEffect(() => {
    let cancelled = false;
    let instance: any;
    const boot = async () => {
      try {
        if (!window.pdfjsLib) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("PDF renderer failed to load"));
            document.head.appendChild(script);
          });
        }
        if (cancelled) return;
        window.pdfjsLib!.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        const pdf = await window.pdfjsLib!.getDocument(PDF_PATH).promise;
        if (cancelled) return;
        pdfRef.current = pdf;
        setTotal(pdf.numPages);

        const { PageFlip } = await import("page-flip");
        if (cancelled || !hostRef.current) return;
        // Use a phone-sized page as the starting geometry on narrow screens.
        // StPageFlip then stretches it to the measured reader viewport.
        const isPhone = window.matchMedia("(max-width: 700px)").matches;
        instance = new PageFlip(hostRef.current, {
          width: isPhone ? 360 : 520,
          height: isPhone ? 510 : 735,
          size: "stretch",
          minWidth: isPhone ? 260 : 300,
          maxWidth: 1100,
          minHeight: isPhone ? 360 : 420,
          maxHeight: 900,
          drawShadow: true,
          maxShadowOpacity: 0.42,
          flippingTime: 1050,
          usePortrait: true,
          showCover: true,
          mobileScrollSupport: false,
          swipeDistance: 28,
          showPageCorners: true,
          disableFlipByClick: true,
          useMouseEvents: true,
          autoSize: true,
        });
        const pages = Array.from({ length: pdf.numPages }, (_, index) => {
          const element = document.createElement("div");
          element.className = "flip-page";
          element.dataset.pdfPage = String(index + 1);
          if (index === 0 || index === pdf.numPages - 1) element.dataset.density = "hard";
          const inner = document.createElement("div");
          inner.className = "flip-page-inner";
          const canvas = document.createElement("canvas");
          canvas.setAttribute("aria-label", `Book page ${index + 1}`);
          inner.appendChild(canvas);
          element.appendChild(inner);
          return element;
        });
        instance.loadFromHTML(pages);
        instance.on("flip", (event: { data: number }) => {
          const current = Number(event.data) + 1;
          setPage(current);
          renderNearby(current);
        });
        flipRef.current = instance;
        renderNearby(1);
        setReady(true);
      } catch (e) {
        console.error(e);
        if (!cancelled) setError("The book reader could not start. Refresh the page and try again.");
      }
    };
    void boot();
    return () => {
      cancelled = true;
      if (instance) instance.destroy();
      flipRef.current = null;
      pdfRef.current = null;
    };
  }, [renderNearby]);

  // Recalculate the flipbook whenever the available reader area changes.
  // This is important on phones, orientation changes, and fullscreen transitions.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let frame = 0;
    const resize = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const instance = flipRef.current;
        if (instance && typeof instance.update === "function") instance.update();
      });
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    if (host.parentElement) observer.observe(host.parentElement);
    window.addEventListener("orientationchange", resize);
    window.addEventListener("resize", resize);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("orientationchange", resize);
      window.removeEventListener("resize", resize);
    };
  }, [ready]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowRight") flipRef.current?.flipNext("top");
      if (event.key === "ArrowLeft") flipRef.current?.flipPrev("top");
      if (event.key === "Escape") setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const goToPage = (value: number) => {
    const target = Math.max(1, Math.min(total, Math.floor(value)));
    if (!target || !flipRef.current) return;
    flipRef.current.turnToPage(target - 1);
    setPage(target);
    renderNearby(target);
  };

  const toggleFullscreen = async () => {
    const shell = hostRef.current?.parentElement;
    if (!shell) return;
    if (!document.fullscreenElement) {
      await shell.requestFullscreen?.();
      setFullscreen(true);
    } else {
      await document.exitFullscreen();
      setFullscreen(false);
    }
  };

  return (
    <main className="book-page">
      <header className="book-topbar">
        <Link href="/" className="book-brand"><span className="book-brand-mark">G</span><span>GrowFit<span className="brand-dot">.</span></span></Link>
        <span className="book-topbar-label">THE GROWFIT LIBRARY</span>
        <Link href="/" className="book-back">← Back to website</Link>
      </header>

      <section className="book-heading">
        <div className="book-eyebrow"><span /> THE DIGITAL EDITION</div>
        <h1>Health <em>&</em> Fitness</h1>
        <p>Mindset · Goals · Nutrition · Workouts · Recovery</p>
        <div className="book-author">A practical guide by <strong>Satya Barla</strong></div>
      </section>

      <section className="reader-shell">
        <div className="reader-toolbar">
          <div className="reader-status"><span className={ready ? "status-dot is-ready" : "status-dot"} />{ready ? "READY TO READ" : "PREPARING YOUR BOOK"}</div>
          <div className="reader-tools">
            <button onClick={() => flipRef.current?.flipPrev("top")} disabled={!ready} aria-label="Previous page">←</button>
            <button onClick={() => flipRef.current?.flipNext("top")} disabled={!ready} aria-label="Next page">→</button>
            <button onClick={toggleFullscreen} disabled={!ready} aria-label="Toggle fullscreen">{fullscreen ? "↙" : "⛶"}</button>
          </div>
        </div>

        <div className="book-viewport">
          {!ready && !error && <div className="reader-loading"><span className="loading-ring" /><p>Preparing your reading experience…</p></div>}
          {error && <div className="reader-error"><h2>Unable to open the book</h2><p>{error}</p><button onClick={() => window.location.reload()}>Try again</button></div>}
          <div className="flipbook-host" ref={hostRef} />
        </div>

        <div className="reader-footer">
          <div className="page-jump"><span>PAGE</span><input type="number" min="1" max={total} value={page} onChange={e => goToPage(Number(e.target.value))} aria-label="Jump to page" /><span>OF {total}</span></div>
          <div className="reading-progress"><span style={{ width: `${(page / total) * 100}%` }} /></div>
          <span className="progress-value">{Math.round(page / total * 100)}%</span>
        </div>
      </section>

      <p className="reader-note">Drag a page corner to turn it. You can also use the arrow keys or navigation controls.</p>
      <footer className="book-footer">GROWFIT <i>·</i> YOUR HEALTH. YOUR PROGRESS.</footer>
    </main>
  );
}
