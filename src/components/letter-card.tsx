import type { Letter } from "@/lib/shop-types";

export function LetterCard({ letter }: { letter: Letter }) {
  return (
    <article className="border border-line bg-cream px-5 py-6 sm:px-8">
      <p className="wordmark text-xs text-ember">INCENDIO</p>
      <p className="mt-4 text-xs text-muted">From Incendio, atelier@incendio.house</p>
      <p className="text-xs text-muted">
        To {letter.toName}, {letter.toEmail}
      </p>
      <h2 className="mt-4 text-2xl text-ink">{letter.subject}</h2>
      <pre className="mt-4 font-sans text-sm leading-relaxed whitespace-pre-wrap text-ink">{letter.body}</pre>
      <p className="mt-6 text-xs text-muted">Kept in your Incendio post, addressed to {letter.toEmail}.</p>
    </article>
  );
}
