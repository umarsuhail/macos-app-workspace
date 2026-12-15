import { Carousel } from "../../kit/carousel";

const slides = [
  { title: "Gradient themes", text: "Eight new palettes built around a signature gradient." },
  { title: "Glass everywhere", text: "Every surface can be solid, glass or frosted." },
  { title: "Motion with taste", text: "Beams, tickers and reveals that respect reduced motion." },
  { title: "Own the code", text: "Copy components in with the CLI and change anything." },
];

export default function CarouselDemo() {
  return (
    <Carousel aria-label="Highlights" className="w-full max-w-xl" slideClassName="basis-[85%] @2xl:basis-[70%]">
      {slides.map((s, i) => (
        <div key={s.title} className="relative isolate flex h-44 flex-col justify-end overflow-hidden rounded-2xl p-6 text-gradient-foreground bg-gradient" style={{ ["--gradient-angle" as string]: `${120 + i * 40}deg` }}>
          <h3 className="text-lg font-semibold">{s.title}</h3>
          <p className="text-sm opacity-85">{s.text}</p>
        </div>
      ))}
    </Carousel>
  );
}
