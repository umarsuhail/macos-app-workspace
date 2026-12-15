import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "../../kit/accordion";

const faq = [
  { q: "Is it accessible?", a: "Yes. Each section is a button and a region, wired with aria-expanded and aria-controls." },
  { q: "Can several sections be open?", a: 'Set type="multiple". With "single", opening one closes the others.' },
  { q: "Does it animate height?", a: "Smoothly, with a CSS grid trick — no measuring and no JavaScript animation." },
];

export default function AccordionVariants() {
  return (
    <div className="grid w-full max-w-3xl gap-8 @2xl:grid-cols-2">
      <Accordion defaultValue="0">
        {faq.map((f, i) => (
          <AccordionItem key={i} value={String(i)}>
            <AccordionTrigger>{f.q}</AccordionTrigger>
            <AccordionContent>{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
      <Accordion variant="gradient" defaultValue="1">
        {faq.map((f, i) => (
          <AccordionItem key={i} value={String(i)}>
            <AccordionTrigger>{f.q}</AccordionTrigger>
            <AccordionContent>{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}
