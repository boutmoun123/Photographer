"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import SafeImage from "@/components/SafeImage";
import { isOptimizedMediaSrc } from "@/lib/mediaVariants.mjs";

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[tabindex]:not([tabindex='-1'])"
].join(",");

const GALLERY_IMAGE_SIZES = {
  one: "(min-width: 1160px) 1080px, (min-width: 1024px) calc(100vw - 5rem), (min-width: 640px) calc(100vw - 3rem), calc(100vw - 2rem)",
  two: "(min-width: 1160px) 528px, (min-width: 1024px) calc((100vw - 6.5rem) / 2), (min-width: 640px) calc((100vw - 4.25rem) / 2), calc(100vw - 2rem)",
  three: "(min-width: 1160px) 344px, (min-width: 1024px) calc((100vw - 8rem) / 3), (min-width: 768px) calc((100vw - 5.5rem) / 3), (min-width: 640px) calc((100vw - 4.25rem) / 2), (min-width: 520px) calc((100vw - 2.75rem) / 2), calc(100vw - 2rem)"
};

function LightboxImage({ image }) {
  const [status, setStatus] = useState("loading");

  if (status === "failed") {
    return (
      <p role="status" className="absolute inset-0 flex items-center justify-center text-center text-sm uppercase tracking-[0.12em] text-[var(--foreground-soft)]">
        Image unavailable.
      </p>
    );
  }

  return (
    <div className="relative h-full w-full">
      {status === "loading" ? (
        <p role="status" className="absolute inset-0 flex items-center justify-center text-center text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-[var(--foreground-soft)]">
          <span className="animate-pulse motion-reduce:animate-none">Loading image…</span>
        </p>
      ) : null}
      <SafeImage
        src={image.src}
        variant="full"
        alt={image.alt || "Gallery image"}
        fill
        loading="eager"
        fetchPriority="high"
        sizes="calc(100vw - 1.5rem)"
        unoptimized={isOptimizedMediaSrc(image.src)}
        className="select-none object-contain [transition-property:opacity,transform] duration-300"
        onLoad={() => setStatus("loaded")}
        onLoadError={() => setStatus("failed")}
      />
    </div>
  );
}

function Lightbox({ image, index, total, onClose, onPrevious, onNext, returnFocusRef }) {
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);
  const reduceMotion = useReducedMotion();
  const hasMultipleImages = total > 1;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    const previousPaddingRight = document.body.style.paddingRight;
    const previousRootOverflow = document.documentElement.style.overflow;
    const previousRootOverscroll = document.documentElement.style.overscrollBehavior;
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
    const returnFocusElement = returnFocusRef.current || document.activeElement;

    document.documentElement.style.overflow = "hidden";
    document.documentElement.style.overscrollBehavior = "none";
    document.body.style.overflow = "hidden";
    if (scrollbarWidth > 0) document.body.style.paddingRight = `${scrollbarWidth}px`;

    const focusCloseButton = window.requestAnimationFrame(() => closeButtonRef.current?.focus());
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key === "ArrowLeft" && hasMultipleImages) {
        event.preventDefault();
        onPrevious();
        return;
      }
      if (event.key === "ArrowRight" && hasMultipleImages) {
        event.preventDefault();
        onNext();
        return;
      }
      if (event.key !== "Tab" || !dialog) return;

      const focusableElements = [...dialog.querySelectorAll(FOCUSABLE_SELECTOR)]
        .filter((element) => !element.hasAttribute("disabled") && element.getAttribute("aria-hidden") !== "true");
      if (!focusableElements.length) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      } else if (!dialog.contains(document.activeElement)) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.cancelAnimationFrame(focusCloseButton);
      document.body.style.overflow = previousOverflow;
      document.body.style.paddingRight = previousPaddingRight;
      document.documentElement.style.overflow = previousRootOverflow;
      document.documentElement.style.overscrollBehavior = previousRootOverscroll;
      window.removeEventListener("keydown", onKeyDown);
      if (returnFocusElement instanceof HTMLElement && returnFocusElement.isConnected) {
        returnFocusElement.focus({ preventScroll: true });
      }
    };
  }, [hasMultipleImages, onClose, onNext, onPrevious, returnFocusRef]);

  return (
    <motion.div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="gallery-lightbox-title"
      aria-describedby="gallery-lightbox-position"
      tabIndex={-1}
      initial={reduceMotion ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
      transition={{ duration: reduceMotion ? 0 : 0.2 }}
      className="fixed inset-0 z-[180] flex min-h-0 min-w-0 items-center justify-center overflow-hidden overscroll-contain bg-[rgba(215,214,210,0.96)] p-3 text-[var(--foreground)] backdrop-blur-sm sm:p-7"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <h2 id="gallery-lightbox-title" className="sr-only">Expanded gallery image</h2>
      <p id="gallery-lightbox-position" className="sr-only" aria-live="polite">
        Image {index + 1} of {total}
      </p>

      <motion.div
        initial={reduceMotion ? false : { opacity: 0, scale: 0.99, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: reduceMotion ? 0 : 0.24 }}
        className="relative h-full min-h-0 w-full min-w-0"
      >
        <div className="absolute inset-x-1 bottom-12 top-12 min-h-0 sm:inset-x-12 sm:bottom-10 sm:top-10">
          <motion.div
            key={image.id || image.src}
            initial={reduceMotion ? false : { opacity: 0, scale: 0.995 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: reduceMotion ? 0 : 0.2 }}
            className="relative h-full w-full"
          >
            <LightboxImage image={image} />
          </motion.div>
        </div>

        <button
          ref={closeButtonRef}
          type="button"
          className="absolute right-0 top-0 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-[rgba(215,214,210,0.82)] text-3xl font-light leading-none transition-opacity hover:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foreground)] sm:right-1 sm:top-1"
          onClick={onClose}
          aria-label="Close expanded image"
        >
          {"\u00d7"}
        </button>

        {hasMultipleImages ? (
          <>
            <button
              type="button"
              className="absolute left-0 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(215,214,210,0.82)] text-2xl transition-opacity hover:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foreground)] sm:left-1"
              onClick={onPrevious}
              aria-label="Previous image"
            >
              {"\u2190"}
            </button>
            <button
              type="button"
              className="absolute right-0 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-[rgba(215,214,210,0.82)] text-2xl transition-opacity hover:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--foreground)] sm:right-1"
              onClick={onNext}
              aria-label="Next image"
            >
              {"\u2192"}
            </button>
          </>
        ) : null}
      </motion.div>
    </motion.div>
  );
}

function GalleryImage({ image, layout, galleryIndex, onOpen, priority = false }) {
  const aspect = layout === "one" ? "aspect-[16/10] sm:aspect-[16/9.4]" : "aspect-[4/5.6]";
  const accessibleName = image.alt || image.caption || `gallery image ${galleryIndex + 1}`;

  return (
    <button
      type="button"
      onClick={(event) => onOpen(galleryIndex, event.currentTarget)}
      className="group block w-full cursor-zoom-in text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--foreground)]"
      aria-haspopup="dialog"
      aria-label={`Open ${accessibleName}`}
    >
      <div className={`relative overflow-hidden bg-[var(--soft-surface)] ${aspect}`}>
        <SafeImage
          src={image.src}
          variant="grid"
          alt={image.alt || "Gallery image"}
          fill
          priority={priority}
          sizes={GALLERY_IMAGE_SIZES[layout]}
          className="object-cover [transition-property:opacity,transform] duration-500 group-hover:scale-[1.015] motion-reduce:group-hover:scale-100"
        />
      </div>
      {image.caption ? (
        <p className="pt-2 text-[0.72rem] uppercase tracking-[0.08em] text-[var(--foreground-soft)]">{image.caption}</p>
      ) : null}
    </button>
  );
}

export default function CategoryGallery({ category }) {
  const [activeIndex, setActiveIndex] = useState(null);
  const returnFocusRef = useRef(null);
  const { normalizedSections, galleryImages } = useMemo(() => {
    let galleryIndex = 0;
    const sections = (Array.isArray(category.sections) ? category.sections : []).map((section) => {
      const layout = ["one", "two", "three"].includes(section.layout) ? section.layout : "one";
      const images = (Array.isArray(section.images) ? section.images : []).flatMap((image) => {
        const source = typeof image?.src === "string" ? image.src.trim() : "";
        if (!source) return [];
        const normalizedImage = { ...image, src: source, galleryIndex };
        galleryIndex += 1;
        return [normalizedImage];
      });
      return { ...section, layout, images };
    });

    return {
      normalizedSections: sections,
      galleryImages: sections.flatMap((section) => section.images)
    };
  }, [category.sections]);

  const closeLightbox = useCallback(() => setActiveIndex(null), []);
  const openLightbox = useCallback((index, trigger) => {
    returnFocusRef.current = trigger;
    setActiveIndex(index);
  }, []);
  const showPreviousImage = useCallback(() => {
    setActiveIndex((current) => current === null
      ? current
      : (current - 1 + galleryImages.length) % galleryImages.length);
  }, [galleryImages.length]);
  const showNextImage = useCallback(() => {
    setActiveIndex((current) => current === null
      ? current
      : (current + 1) % galleryImages.length);
  }, [galleryImages.length]);
  const activeImage = activeIndex === null ? null : galleryImages[activeIndex];

  return (
    <>
      <section className="mx-auto max-w-[1080px] space-y-8 sm:space-y-10 lg:space-y-14">
        <div className="text-center">
          <h1 className="max-w-full break-words font-display text-[clamp(4rem,15vw,8.5rem)] font-semibold uppercase leading-[0.84] tracking-[-0.07em] text-[var(--foreground)]">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mx-auto mt-6 max-w-2xl whitespace-pre-line text-sm leading-7 tracking-[0.03em] text-[var(--foreground-soft)] sm:text-base">
              {category.description}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 sm:space-y-6 lg:space-y-9">
          {normalizedSections.map((section, sectionIndex) => {
            const columnClass = section.layout === "one" ? "grid-cols-1" : section.layout === "two" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-3";
            return (
              <div key={section.id || sectionIndex} className={`grid gap-3 sm:gap-5 lg:gap-6 ${columnClass}`}>
                {section.images.map((image) => (
                  <GalleryImage
                    key={image.id || `${sectionIndex}-${image.galleryIndex}`}
                    image={image}
                    layout={section.layout}
                    galleryIndex={image.galleryIndex}
                    onOpen={openLightbox}
                    priority={image.galleryIndex === 0}
                  />
                ))}
              </div>
            );
          })}
        </div>

        {!galleryImages.length ? (
          <p className="py-24 text-center text-sm uppercase tracking-[0.16em] text-[var(--foreground-soft)]">
            This gallery is being prepared.
          </p>
        ) : null}
      </section>

      <AnimatePresence>
        {activeImage ? (
          <Lightbox
            image={activeImage}
            index={activeIndex}
            total={galleryImages.length}
            onClose={closeLightbox}
            onPrevious={showPreviousImage}
            onNext={showNextImage}
            returnFocusRef={returnFocusRef}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
