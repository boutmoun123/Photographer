"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import BrandMark from "@/components/BrandMark";
import NavHoverLink from "@/components/NavHoverLink";

function MobileHeroHeader({ logo, navigation }) {
  return (
    <div className="flex items-start gap-6 xl:hidden">
      <div className="shrink-0">
        <Link href="/" className="block pt-1">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 14, ease: "linear", repeat: Infinity }}>
            <BrandMark src={logo} className="theme-logo h-10 w-10 opacity-95 sm:h-11 sm:w-11" priority />
          </motion.div>
        </Link>
      </div>
      <nav aria-label="Primary navigation" className="flex-1 pt-3 text-[0.72rem] font-semibold uppercase tracking-[-0.03em] text-[var(--foreground)] sm:text-[0.8rem]">
        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:gap-x-8">
          {navigation.map((item) => <li key={item.label}><NavHoverLink href={item.href} label={item.label} /></li>)}
        </ul>
      </nav>
    </div>
  );
}

function DesktopHeroHeader({ logo, navigation }) {
  return (
    <div className="hidden grid-cols-[auto_1fr_auto] items-start xl:grid">
      <Link href="/" className="block pt-1">
        <motion.div animate={{ rotate: 360 }} transition={{ duration: 14, ease: "linear", repeat: Infinity }}>
          <BrandMark src={logo} className="theme-logo h-11 w-11 opacity-95" priority />
        </motion.div>
      </Link>
      <nav aria-label="Primary navigation" className="justify-self-center text-[0.88rem] font-semibold uppercase tracking-[-0.03em] text-[var(--foreground)]">
        <ul className="flex items-center gap-14">
          {navigation.map((item) => <li key={item.label}><NavHoverLink href={item.href} label={item.label} /></li>)}
        </ul>
      </nav>
      <div aria-hidden="true" className="h-11 w-11" />
    </div>
  );
}

function MobileHeroBody({ firstName, lastName, logo }) {
  return (
    <div className="flex flex-1 items-center xl:hidden">
      <div className="w-full max-w-[24rem] -translate-y-[4vh] sm:max-w-[28rem] sm:-translate-y-[2vh]">
        <div className="space-y-1 sm:space-y-1.5">
          <span className="block max-w-full font-display text-[clamp(4rem,16vw,5.75rem)] font-semibold uppercase leading-[0.88] tracking-[-0.09em] text-[var(--foreground)]">{firstName}</span>
          <span className="block max-w-full font-display text-[clamp(4rem,16vw,5.75rem)] font-semibold uppercase leading-[0.88] tracking-[-0.09em] text-[var(--foreground)]">{lastName}</span>
        </div>
        <div className="mt-8 flex justify-center sm:mt-10">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 18, ease: "linear", repeat: Infinity }}>
            <BrandMark src={logo} className="theme-logo h-28 w-28 sm:h-32 sm:w-32" priority />
          </motion.div>
        </div>
      </div>
    </div>
  );
}

function DesktopHeroBody({ viewportRef, trackRef, springX, handleMove, firstName, lastName, logo }) {
  return (
    <div ref={viewportRef} className="relative hidden flex-1 items-center overflow-hidden xl:flex" onMouseMove={handleMove}>
      <motion.div ref={trackRef} style={{ x: springX }} transition={{ duration: 0.9 }} className="flex items-center gap-[clamp(5rem,10vw,12rem)] whitespace-nowrap pb-[12vh] pt-[18vh] will-change-transform">
        <span className="font-display text-[clamp(6.5rem,18vw,18rem)] font-semibold uppercase leading-[0.84] tracking-[-0.07em] text-[var(--foreground)]">{firstName}</span>
        <span className="font-display text-[clamp(6.5rem,18vw,18rem)] font-semibold uppercase leading-[0.84] tracking-[-0.07em] text-[var(--foreground)]">{lastName}</span>
        <div className="flex shrink-0 items-center pl-[clamp(0.5rem,2vw,2rem)]">
          <motion.div animate={{ rotate: 360 }} transition={{ duration: 18, ease: "linear", repeat: Infinity }}>
            <BrandMark src={logo} className="theme-logo h-[clamp(6rem,12vw,13rem)] w-[clamp(6rem,12vw,13rem)]" />
          </motion.div>
        </div>
      </motion.div>
    </div>
  );
}

function HeroFooter({ tagline, desktop = false }) {
  return desktop ? (
    <div className="hidden items-end justify-center pb-14 text-[var(--foreground)] xl:flex"><p className="font-sans text-[0.95rem] tracking-[0.08em]">{tagline}</p></div>
  ) : (
    <div className="flex items-end justify-center pb-7 text-[var(--foreground)] sm:pb-9 xl:hidden"><p className="text-center font-sans text-[0.78rem] leading-[1.4] tracking-[0.08em] sm:text-[0.9rem]">{tagline}</p></div>
  );
}

export function HeroContent({ className = "", hero = {}, logo = "" }) {
  const firstName = hero.firstName || "Yazan";
  const lastName = hero.lastName || "Hamarneh";
  const tagline = hero.tagline || "Discover the Untouched";
  const logoSource = typeof logo === "string" ? logo.trim() : "";
  const navigationSettings = hero.navigation || {};
  const navigation = [
    { label: navigationSettings.homeLabel || "Home", href: "/" },
    { label: navigationSettings.aboutLabel || "About", href: "/#about" },
    { label: navigationSettings.workLabel || "Work", href: "/work" }
  ];
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const x = useMotionValue(0);
  const springX = useSpring(x, { stiffness: 90, damping: 22, mass: 0.85 });

  useEffect(() => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return undefined;
    const syncPosition = () => x.set(0);
    syncPosition();
    const resizeObserver = new ResizeObserver(syncPosition);
    resizeObserver.observe(viewport);
    resizeObserver.observe(track);
    return () => resizeObserver.disconnect();
  }, [x]);

  const handleMove = (event) => {
    const viewport = viewportRef.current;
    const track = trackRef.current;
    if (!viewport || !track) return;
    const overflow = Math.max(track.scrollWidth - viewport.offsetWidth, 0);
    if (!overflow) return;
    const rect = viewport.getBoundingClientRect();
    const progress = Math.min(Math.max((event.clientX - rect.left) / rect.width, 0), 1);
    x.set(-(overflow * progress));
  };

  return (
    <div className={`h-full px-4 pt-4 sm:px-8 sm:pt-6 lg:px-10 xl:px-14 xl:pt-8 ${className}`}>
      <div className="page-shell flex min-h-[calc(100vh-1rem)] flex-col">
        <MobileHeroHeader logo={logoSource} navigation={navigation} />
        <DesktopHeroHeader logo={logoSource} navigation={navigation} />
        <MobileHeroBody firstName={firstName} lastName={lastName} logo={logoSource} />
        <DesktopHeroBody viewportRef={viewportRef} trackRef={trackRef} springX={springX} handleMove={handleMove} firstName={firstName} lastName={lastName} logo={logoSource} />
        <HeroFooter tagline={tagline} />
        <HeroFooter tagline={tagline} desktop />
      </div>
    </div>
  );
}

export default function Hero({ hero, logo = "" }) {
  return <section id="home" className="relative min-h-screen overflow-hidden border-b border-[color:var(--divider)]"><HeroContent hero={hero} logo={logo} /></section>;
}
