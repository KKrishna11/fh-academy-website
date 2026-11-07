import React, { useEffect, useState } from "react";
import { Link } from "../lib/router";
import { logoDark, logoLight } from "../assets/images";
import { INSTAGRAM_URL, NAV_LINKS } from "../data/site";
import { scrollToId } from "../lib/scroll";
import { setPendingScroll } from "../lib/nav";

type Item = { key: string; label: string; anchor?: string; to?: string };

const HOME_ITEMS: Item[] = [
  ...NAV_LINKS.map((l) => ({
    key: l.href,
    label: l.label,
    anchor: l.href.slice(1),
  })),
];
const SUB_ITEMS: Item[] = [
  { key: "home", label: "Home", to: "/" },
  { key: "courses", label: "Courses", anchor: "courses" },
  { key: "brochure", label: "Brochure", to: "/brochure" },
];

export function Navbar({ minimal = false }: { minimal?: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const items = minimal ? SUB_ITEMS : HOME_ITEMS;

  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        setScrolled(window.scrollY > 24);
        ticking = false;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const render = (
    it: Item,
    cls: string,
    extra?: React.CSSProperties,
    tab = 0,
  ) => {
    if (it.to) {
      return (
        <Link
          key={it.key}
          className={cls}
          to={it.to}
          style={extra}
          tabIndex={tab}
          onClick={() => setOpen(false)}
        >
          {it.label}
        </Link>
      );
    }
    const id = it.anchor as string;
    if (minimal) {
      return (
        <Link
          key={it.key}
          className={cls}
          to="/"
          style={extra}
          tabIndex={tab}
          onClick={() => {
            setPendingScroll(id);
            setOpen(false);
          }}
        >
          {it.label}
        </Link>
      );
    }
    return (
      <a
        key={it.key}
        className={cls}
        href={"#" + id}
        style={extra}
        tabIndex={tab}
        onClick={(e) => {
          scrollToId(id)(e);
          setOpen(false);
        }}
      >
        {it.label}
      </a>
    );
  };

  const enquire = minimal ? (
    <Link
      className="nav-cta"
      to="/"
      onClick={() => setPendingScroll("enquire")}
    >
      Enquire
    </Link>
  ) : (
    <a className="nav-cta" href="#enquire" onClick={scrollToId("enquire")}>
      Enquire
    </a>
  );

  return (
    <>
      <header className={"nav" + (scrolled ? " is-scrolled" : "")}>
        <div className="nav-inner">
          {minimal ? (
            <Link
              to="/"
              className="nav-brand"
              aria-label="Florian Hurel Hair Academy, home"
            >
              <img
                src={logoDark}
                alt="Florian Hurel Hair Couture & Spa Academy"
              />
            </Link>
          ) : (
            <a
              href="#top"
              className="nav-brand"
              onClick={(e) => {
                scrollToId("top")(e);
                setOpen(false);
              }}
              aria-label="Florian Hurel Hair Academy, back to top"
            >
              <img
                src={logoDark}
                alt="Florian Hurel Hair Couture & Spa Academy"
              />
            </a>
          )}
          <nav className="nav-links" aria-label="Site">
            {items.map((it) => render(it, ""))}
            {enquire}
          </nav>
          <button
            type="button"
            className={"nav-burger" + (open ? " is-open" : "")}
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            onClick={() => setOpen((v) => !v)}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </header>
      <div
        className={"menu-overlay" + (open ? " is-open" : "")}
        aria-hidden={!open}
      >
        <img className="menu-logo" src={logoLight} alt="" aria-hidden="true" />
        {items.map((it, i) =>
          render(
            it,
            "menu-link",
            { transitionDelay: open ? `${0.08 + i * 0.05}s` : "0s" },
            open ? 0 : -1,
          ),
        )}
        <div className="menu-foot">
          {minimal ? (
            <Link
              to="/"
              onClick={() => {
                setPendingScroll("enquire");
                setOpen(false);
              }}
              tabIndex={open ? 0 : -1}
            >
              Enquire about training
            </Link>
          ) : (
            <a
              href="#enquire"
              onClick={(e) => {
                scrollToId("enquire")(e);
                setOpen(false);
              }}
              tabIndex={open ? 0 : -1}
            >
              Enquire about training
            </a>
          )}
          <a
            href={INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            tabIndex={open ? 0 : -1}
          >
            Instagram
          </a>
        </div>
      </div>
    </>
  );
}git add src/components/Navbar.tsx
