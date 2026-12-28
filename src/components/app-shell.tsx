"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

type Theme = "light" | "dark";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    const saved = window.localStorage.getItem("jam-theme");
    const initial: Theme = saved === "dark" || saved === "light"
      ? saved
      : window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    setTheme(initial);
    document.documentElement.dataset.theme = initial;
  }, []);

  function toggleTheme() {
    const next: Theme = theme === "light" ? "dark" : "light";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem("jam-theme", next);
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <div className="announcement">A considered edit of things worth keeping.</div>
      <header className="site-header">
        <Link className="brand-mark" href="/" aria-label="JAM — home">
          <Image className="logo-light" src="/brand/jam-mark-black.svg" alt="JAM" width={74} height={51} priority />
          <Image className="logo-dark" src="/brand/jam-mark-white.svg" alt="" aria-hidden="true" width={74} height={51} priority />
        </Link>
        <nav className="desktop-nav" aria-label="Main navigation">
          <Link href="/shop">Shop</Link>
          <Link href="/collections">Collections</Link>
          <Link href="/#story">Our story</Link>
          <Link href="/#newsletter">Journal & updates</Link>
        </nav>
        <div className="header-actions">
          <Link className="search-link" href="/search" aria-label="Search the collection"><span aria-hidden="true">⌕</span><span>Search</span></Link>
          <button className="theme-toggle" type="button" onClick={toggleTheme} aria-label={`Switch to ${theme === "light" ? "dark" : "light"} mode`} title={`Switch to ${theme === "light" ? "dark" : "light"} mode`}>
            <span aria-hidden="true">{theme === "light" ? "☾" : "☀"}</span>
          </button>
          <a className="bag-link" href="#bag" aria-label="Shopping bag, 0 items"><svg className="bag-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 8h14l-1 13H6L5 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg><span className="bag-count">0</span></a>
        </div>
      </header>
      {children}
      <footer className="site-footer">
        <Link className="brand-mark footer-mark" href="/" aria-label="JAM — home">
          <Image className="logo-light" src="/brand/jam-mark-black.svg" alt="JAM" width={54} height={38} />
          <Image className="logo-dark" src="/brand/jam-mark-white.svg" alt="" aria-hidden="true" width={54} height={38} />
        </Link>
        <span>Jomi’s Aura & Mart</span>
        <span>© {new Date().getFullYear()} JAM</span>
      </footer>
      <nav className="mobile-dock" aria-label="Quick navigation">
        <Link href="/" aria-label="Home"><span aria-hidden="true">⌂</span><small>Home</small></Link>
        <Link href="/shop" aria-label="Shop"><span aria-hidden="true">◫</span><small>Shop</small></Link>
        <Link href="/collections" aria-label="Collections"><span aria-hidden="true">◇</span><small>Collections</small></Link>
        <Link href="/search" aria-label="Search"><span aria-hidden="true">⌕</span><small>Search</small></Link>
      </nav>
    </>
  );
}
