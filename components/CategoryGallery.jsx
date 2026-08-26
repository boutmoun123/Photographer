"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";
import SafeImage from "@/components/SafeImage";

function Lightbox({ image, onClose }) {
  useEffect(() => {
    const onKey = (event) => event.key === "Escape" && onClose();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[180] flex items-center justify-center bg-black/95 p-4 sm:p-7"
      onClick={onClose}
    >
      <button
        type="button"
        className="absolute right-5 top-5 z-10 text-3xl font-light text-white/90 transition-opacity hover:opacity-60 sm:right-8 sm:top-7"
        onClick={onClose}
        aria-label="Close image"
      >
        ×
      </button>
      <motion.img
        initial={{ opacity: 0, scale: 0.985, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.985, y: 14 }}
        src={image.src}
        alt={image.alt || "Gallery image"}
        className="max-h-[92vh] max-w-[95vw] select-none object-contain"
        onError={onClose}
        onClick={(event) => event.stopPropagation()}
      />
    </motion.div>
  );
}

function GalleryImage({ image, layout, onOpen, priority = false }) {
  const aspect = layout === "one" ? "aspect-[16/10] sm:aspect-[16/9.4]" : "aspect-[4/5.6]";
  return (
    <button
      type="button"
      onClick={() => onOpen(image)}
      className="group block w-full cursor-zoom-in text-left"
    >
      <div className={`relative overflow-hidden bg-[var(--soft-surface)] ${aspect}`}>
        <SafeImage
          src={image.src}
          alt={image.alt || "Gallery image"}
          fill
          priority={priority}
          sizes={layout === "one" ? "(min-width: 1280px) 70vw, 100vw" : "(min-width: 1280px) 24vw, (min-width: 768px) 32vw, 100vw"}
          className="object-cover transition-transform duration-500 group-hover:scale-[1.015]"
          unoptimized
        />
      </div>
      {image.caption ? (
        <p className="pt-2 text-[0.72rem] uppercase tracking-[0.08em] text-[var(--foreground-soft)]">{image.caption}</p>
      ) : null}
    </button>
  );
}

export default function CategoryGallery({ category }) {
  const [activeImage, setActiveImage] = useState(null);
  const sections = Array.isArray(category.sections) ? category.sections : [];

  return (
    <>
      <section className="mx-auto max-w-[1080px] space-y-8 sm:space-y-10 lg:space-y-14">
        <div className="text-center">
          <h1 className="font-display text-[clamp(4rem,15vw,8.5rem)] font-semibold uppercase leading-[0.84] tracking-[-0.07em] text-[var(--foreground)]">
            {category.name}
          </h1>
          {category.description ? (
            <p className="mx-auto mt-6 max-w-2xl whitespace-pre-line text-sm leading-7 tracking-[0.03em] text-[var(--foreground-soft)] sm:text-base">
              {category.description}
            </p>
          ) : null}
        </div>

        <div className="space-y-4 sm:space-y-6 lg:space-y-9">
          {sections.map((section, sectionIndex) => {
            const layout = ["one", "two", "three"].includes(section.layout) ? section.layout : "one";
            const columnClass = layout === "one" ? "grid-cols-1" : layout === "two" ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 min-[520px]:grid-cols-2 md:grid-cols-3";
            return (
              <div key={section.id || sectionIndex} className={`grid gap-3 sm:gap-5 lg:gap-6 ${columnClass}`}>
                {(section.images || []).map((image, imageIndex) => {
                  const source = typeof image?.src === "string" ? image.src.trim() : "";
                  return source ? (
                    <GalleryImage
                      key={image.id || `${sectionIndex}-${imageIndex}`}
                      image={{ ...image, src: source }}
                      layout={layout}
                      onOpen={setActiveImage}
                      priority={sectionIndex === 0 && imageIndex === 0}
                    />
                  ) : null;
                })}
              </div>
            );
          })}
        </div>

        {!sections.some((section) => (section.images || []).some((image) => typeof image?.src === "string" && image.src.trim())) ? (
          <p className="py-24 text-center text-sm uppercase tracking-[0.16em] text-[var(--foreground-soft)]">
            This gallery is being prepared.
          </p>
        ) : null}
      </section>

      <AnimatePresence>
        {activeImage ? <Lightbox image={activeImage} onClose={() => setActiveImage(null)} /> : null}
      </AnimatePresence>
    </>
  );
}
