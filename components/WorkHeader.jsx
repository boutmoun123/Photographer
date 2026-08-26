import Link from "next/link";
import BrandMark from "@/components/BrandMark";
import NavHoverLink from "@/components/NavHoverLink";

export default function WorkHeader({ settings = {} }) {
  const hero = settings.hero || {};
  const nav = settings.navigation || {};
  const navigation = [
    { href: "/", label: nav.homeLabel || "Home" },
    { href: "/#about", label: nav.aboutLabel || "About" },
    { href: "/work", label: nav.workLabel || "Work" }
  ];
  const instagramUrl = nav.instagramUrl || settings.footer?.instagramUrl || "https://www.instagram.com/el.fotografo__/";
  const instagramLabel = nav.instagramLabel || "Instagram";

  return (
    <header className="mx-auto flex max-w-[1080px] items-start justify-between gap-4 lg:grid lg:grid-cols-[auto_1fr_auto] lg:items-center lg:gap-8">
      <div className="flex items-start gap-6 lg:block">
        <Link href="/" className="block">
          <BrandMark src={hero.logo} className="theme-logo h-10 w-10 animate-[spin_18s_linear_infinite] sm:h-11 sm:w-11" priority />
        </Link>
        <nav aria-label="Work navigation" className="pt-3 text-[0.76rem] font-semibold uppercase tracking-[-0.03em] text-[var(--foreground)] sm:text-[0.84rem] lg:hidden">
          <ul className="flex flex-wrap items-center gap-x-7 gap-y-2 sm:gap-x-10">{navigation.map((item) => <li key={item.href}><NavHoverLink href={item.href} label={item.label} /></li>)}</ul>
        </nav>
      </div>
      <nav aria-label="Work navigation" className="hidden justify-self-center text-[0.88rem] font-semibold uppercase tracking-[-0.03em] text-[var(--foreground)] lg:block">
        <ul className="flex items-center gap-10">{navigation.map((item) => <li key={item.href}><NavHoverLink href={item.href} label={item.label} /></li>)}</ul>
      </nav>
      <a href={instagramUrl} target="_blank" rel="noreferrer" className="pt-3 text-[0.72rem] font-semibold uppercase tracking-[0.12em] text-[var(--foreground-soft)] sm:text-[0.78rem] lg:justify-self-end lg:pt-0">{instagramLabel}</a>
    </header>
  );
}
