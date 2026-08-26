import About from "@/components/About";
import Footer from "@/components/Footer";
import HeroScrollScene from "@/components/HeroScrollScene";
import InfoRows from "@/components/InfoRows";
import Reveal from "@/components/Reveal";
import { readContent } from "@/lib/cmsData";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const content = await readContent();
  const site = content.site || {};
  const hero = site.hero || {};
  const about = site.about || {};
  const exhibitions = site.exhibitions || { title: "GROUP EXHIBITIONS", items: [] };
  const studies = site.studies || { title: "STUDIES", items: [] };
  const book = site.book || { title: "BOOK", items: [] };
  const contact = site.contact || {};
  const contactEmail = contact.email || "hamarnehyazan@gmail.com";

  return (
    <main className="bg-[var(--background)] text-[var(--foreground)]">
      <HeroScrollScene hero={{ ...hero, navigation: site.navigation }} logo={site.logo} />
      <About text={about.text || ""} imageSrc={about.image || ""} kicker={about.kicker} />
      <InfoRows id="exhibitions" title={exhibitions.title} items={exhibitions.items || []} />
      <InfoRows title={studies.title} items={studies.items || []} />
      <InfoRows id="book" title={book.title} items={book.items || []} />
      <section id="contact" className="border-b border-[color:var(--divider)] px-5 py-20 sm:px-8 lg:px-12 lg:py-28">
        <div className="page-shell flex min-h-[62vh] items-center justify-center pb-[6vh] pt-[6vh]">
          <Reveal className="w-full">
            <a href={`mailto:${contactEmail}`} aria-label={`Email ${contactEmail}`} className="block text-center font-sans text-[clamp(5rem,22vw,21rem)] font-semibold uppercase leading-[0.88] tracking-[-0.06em] text-[var(--foreground)] transition-opacity duration-300 hover:opacity-65">
              <span className="block">{contact.line1 || "Let’s"}</span>
              <span className="block">{contact.line2 || "Talk"}</span>
            </a>
          </Reveal>
        </div>
      </section>
      <Footer settings={site} />
    </main>
  );
}
