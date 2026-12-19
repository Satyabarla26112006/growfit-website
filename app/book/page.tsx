"use client";

import Link from "next/link";
import "./book.css";

const FLIPBOOK_URL = "https://online.fliphtml5.com/mnlho/Health-and-Fitness-Book-v6/";

export default function BookPage() {
  return (
    <main className="book-page">
      <header className="book-topbar">
        <Link href="/" className="book-brand">
          <span className="book-brand-mark">G</span>
          <span>GrowFit<span className="brand-dot">.</span></span>
        </Link>
        <div className="book-topbar-label">THE GROWFIT LIBRARY</div>
        <Link href="/" className="book-back">← Back to website</Link>
      </header>

      <section className="book-heading">
        <div className="book-eyebrow"><span /> DIGITAL EDITION</div>
        <h1>Health <em>&</em> Fitness</h1>
        <p>Mindset · Goals · Nutrition · Workouts · Recovery</p>
        <div className="book-author">A practical guide by <strong>Satya Barla</strong></div>
      </section>

      <section className="flipbook-frame" aria-label="Health and Fitness digital flipbook">
        <iframe
          src={FLIPBOOK_URL}
          title="Health and Fitness — Satya Barla"
          allow="fullscreen; clipboard-read; clipboard-write"
          allowFullScreen
          loading="eager"
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </section>

      <div className="book-open-link">
        Having trouble viewing the book?
        <a href={FLIPBOOK_URL} target="_blank" rel="noopener noreferrer">Open the full-screen edition ↗</a>
      </div>
      <footer className="book-footer">GROWFIT <span>·</span> YOUR HEALTH. YOUR PROGRESS.</footer>
    </main>
  );
}
