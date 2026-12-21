import Image, { type StaticImageData } from "next/image";

export type Slide = {
  src: StaticImageData;
  alt: string;
  title: string;
  text: string;
  /** CSS object-position, to keep the subject in frame when cropped. */
  focus?: string;
};

type Props = { slides: Slide[]; /** Seconds for one full loop. */ duration?: number };

function Card({ s, hidden }: { s: Slide; hidden?: boolean }) {
  return (
    <li
      aria-hidden={hidden}
      className="group/card relative mr-4 aspect-[4/5] w-60 shrink-0 overflow-hidden rounded-2xl border border-line bg-panel shadow-lg shadow-black/30 sm:w-64"
    >
      <Image
        src={s.src}
        alt={hidden ? "" : s.alt}
        fill
        sizes="256px"
        placeholder="blur"
        className="object-cover transition-transform duration-700 ease-out group-hover/card:scale-105"
        style={{ objectPosition: s.focus ?? "center" }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-ink via-ink/50 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5">
        <h3 className="text-lg font-bold leading-snug">{s.title}</h3>
        <p className="mt-1 text-sm text-[#cfd6e6]">{s.text}</p>
      </div>
    </li>
  );
}

/** Continuously sliding row of cards. Pauses on hover/focus; static and scrollable for reduced-motion users. */
export default function Slideshow({ slides, duration = 40 }: Props) {
  return (
    <div className="marquee group relative overflow-hidden" aria-label="How KASH-SAVE helps you save">
      <ul className="marquee-track flex w-max py-2" style={{ animationDuration: `${duration}s` }}>
        {slides.map((s) => <Card key={s.title} s={s} />)}
        {/* Second copy makes the loop seamless; hidden from screen readers. */}
        {slides.map((s) => <Card key={`${s.title}-copy`} s={s} hidden />)}
      </ul>
    </div>
  );
}
