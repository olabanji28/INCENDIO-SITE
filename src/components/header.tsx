import { Link, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { rememberReturn } from "@/lib/next-path";

const MENUS = [
  { label: "home", href: "/#home" },
  { label: "shop", href: "/shop" },
  { label: "about us", href: "/#about" },
  { label: "contact us", href: "/#contact" },
] as const;

export function Header({ night: _night = false }: { night?: boolean }) {
  const [pinned, setPinned] = useState(false);
  const [open, setOpen] = useState(false);
  const { user, isPending } = useCurrentUserState();
  const here = useRouterState({ select: (state) => state.location.href });
  const next = returnAfterSignUp(here);

  useEffect(() => {
    const path = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    rememberReturn(path);
  }, [here]);

  useEffect(() => {
    const mast = document.getElementById("masthead");
    if (!mast) return;
    const observer = new IntersectionObserver(([entry]) => setPinned(!entry.isIntersecting), { threshold: 0 });
    observer.observe(mast);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pinned) setOpen(false);
  }, [pinned]);

  return (
    <>
      <header id="masthead" className="bg-paper text-ink">
        <div className="flex justify-center px-4 pt-6">
          <Link to="/" hash="top" aria-label="Incendio home">
            <img src="/logo.png?v=2" alt="Incendio, built for the heat" className="h-auto w-full max-w-xs sm:max-w-md" />
          </Link>
        </div>
        <nav className="mt-4 grid grid-cols-4 gap-2 px-3 py-3 sm:gap-3 sm:px-6" aria-label="Primary">
          {MENUS.map((item) => (
            <a key={item.href} href={item.href} className="menu-box">
              {item.label}
            </a>
          ))}
        </nav>
        {user ? null : (
          <div className="px-3 pb-4 sm:px-6">
            <Link to="/signup" search={{ next }} className="menu-box" onClick={() => rememberReturn(next)}>
              sign up
            </Link>
          </div>
        )}
      </header>

      <button
        type="button"
        className={`menu-toggle ${pinned ? "menu-toggle-on" : ""}`}
        aria-expanded={open}
        aria-label="Open menu"
        onClick={() => setOpen((value) => !value)}
      >
        Menu
      </button>
      <nav className={`menu-pop ${open && pinned ? "menu-pop-on" : ""}`} aria-label="Scrolled">
        {MENUS.map((item) => (
          <a key={item.href} href={item.href} className="menu-box" onClick={() => setOpen(false)}>
            {item.label}
          </a>
        ))}
        {isPending ? null : user ? (
          <div className="bg-snow px-3 py-3 text-ink">
            <UserButton />
          </div>
        ) : (
          <Link
            to="/signup"
            search={{ next }}
            className="menu-box"
            onClick={() => {
              rememberReturn(next);
              setOpen(false);
            }}
          >
            sign up
          </Link>
        )}
      </nav>
    </>
  );
}

function returnAfterSignUp(href: string): string {
  let path = href;
  if (href.startsWith("http://") || href.startsWith("https://")) {
    try {
      const url = new URL(href);
      path = `${url.pathname}${url.search}${url.hash}`;
    } catch {
      return "/shop";
    }
  }
  const bare = path.split("?")[0]?.split("#")[0] ?? path;
  if (bare === "/signup" || bare === "/login") return "/shop";
  if (!path.startsWith("/") || path.startsWith("//")) return "/shop";
  return path;
}

export function Footer() {
  return (
    <footer className="bg-paper px-5 py-8 text-center text-sm text-ink">
      <Link to="/atelier" className="underline-offset-4 hover:underline">
        Atelier desk
      </Link>
    </footer>
  );
}
