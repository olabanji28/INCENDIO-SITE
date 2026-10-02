import { createFileRoute, Link } from "@tanstack/react-router";
import { Footer, Header } from "@/components/header";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { rememberReturn } from "@/lib/next-path";

const INSTAGRAM = "https://www.instagram.com/_.incendio1?igsh=MWx4MWI5bm80ZTV6bg%3D%3D&utm_source=qr";
const TIKTOK = "https://www.tiktok.com/@._incendio";
const WHATSAPP = "https://wa.me/2348034981883";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  const { user } = useCurrentUserState();
  return (
    <div id="top" className="home-page">
      <Header />
      <main className="mx-auto max-w-3xl px-5 py-10">
        <section id="home">
          <h1 className="text-3xl sm:text-4xl">Welcome to incendio</h1>
          <p className="mt-4 text-base leading-relaxed">
            Built for the heat. This is home — bold identity, strong aesthetics, and clothes made to be worn
            out loud.
          </p>
          {user ? null : (
            <Link to="/signup" search={{ next: "/" }} className="btn btn-primary mt-6" onClick={() => rememberReturn("/")}>
              Sign up
            </Link>
          )}
        </section>
        <Collections />
        <section id="about" className="mt-12">
          <h1 className="text-3xl sm:text-4xl">About us</h1>
          <p className="mt-4 text-base leading-relaxed">
            Incendio is a fashion/streetwear brand built around bold identity, strong aesthetics, and modern
            cultural influence. The brand aims to create clothing that blends style, individuality, and premium
            visual storytelling.
          </p>
        </section>
        <section id="contact" className="mt-12">
          <h2 className="text-3xl sm:text-4xl">Contact us</h2>
          <div className="mt-5 flex flex-col gap-3">
            <a className="social-btn" href={INSTAGRAM} target="_blank" rel="noreferrer">
              <InstagramIcon />
              Instagram
            </a>
            <a className="social-btn" href={TIKTOK} target="_blank" rel="noreferrer">
              <TikTokIcon />
              TikTok
            </a>
            <a className="social-btn" href={WHATSAPP} target="_blank" rel="noreferrer">
              <WhatsAppIcon />
              WhatsApp
            </a>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

const COLLECTIONS = [
  { name: "Tees", image: "/collections/tees.jpg", soon: false, href: "/shop" },
  { name: "Hoodies", image: "/collections/hoodies.jpg", soon: true, href: "" },
  { name: "Full fits", image: "/collections/fits.jpg", soon: true, href: "" },
] as const;

function Collections() {
  return (
    <section id="collections" className="mt-12" aria-label="Collections">
      <h2 className="text-3xl sm:text-4xl">Collections</h2>
      <div className="collection-reel mt-5">
        {COLLECTIONS.map((slide) => {
          const frame = (
            <div className="collection-frame" key={slide.name}>
              <img src={slide.image} alt="" />
              <div className="collection-copy">
                <h3>{slide.name}</h3>
                {slide.soon ? <p className="collection-soon">coming soon</p> : null}
              </div>
            </div>
          );
          return slide.href ? (
            <Link key={slide.name} to={slide.href} className="collection-frame">
              <img src={slide.image} alt="" />
              <div className="collection-copy">
                <h3>{slide.name}</h3>
              </div>
            </Link>
          ) : (
            frame
          );
        })}
      </div>
    </section>
  );
}

function InstagramIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
    </svg>
  );
}

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <path
        fill="currentColor"
        d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1V9.07a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15.3a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.71a8.16 8.16 0 0 0 4.76 1.52v-3.4a4.85 4.85 0 0 1-1-.14z"
      />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden="true">
      <path
        fill="currentColor"
        d="M12.04 3C7.3 3 3.46 6.82 3.46 11.54c0 1.5.4 2.96 1.15 4.25L3.4 21l5.35-1.18a8.6 8.6 0 0 0 3.29.65h.01c4.74 0 8.58-3.82 8.58-8.54C20.63 6.82 16.78 3 12.04 3zm4.9 12.16c-.2.57-1.17 1.05-1.63 1.12-.42.06-.95.09-1.53-.1-.35-.11-.8-.26-1.38-.51-2.43-1.05-4.01-3.5-4.13-3.66-.12-.16-1-1.33-1-2.54s.63-1.8.86-2.05c.22-.24.49-.3.65-.3h.47c.15 0 .35-.06.55.42.2.5.7 1.73.76 1.86.06.12.1.27.02.43-.08.16-.12.26-.24.4-.12.14-.25.31-.36.42-.12.12-.24.24-.1.47.14.24.62 1.02 1.33 1.66.92.82 1.69 1.07 1.93 1.19.24.12.38.1.52-.06.14-.16.6-.7.76-.94.16-.24.32-.2.54-.12.22.08 1.4.66 1.64.78.24.12.4.18.46.28.06.1.06.58-.14 1.15z"
      />
    </svg>
  );
}
