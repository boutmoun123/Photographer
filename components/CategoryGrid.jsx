import Link from "next/link";
import SafeImage from "@/components/SafeImage";
import { normalizeCategoryTextSize } from "@/lib/categoryPresentation";

const POSITION_CLASSES = {
  "top-left": "items-start justify-start text-left",
  "top-center": "items-start justify-center text-center",
  "top-right": "items-start justify-end text-right",
  "center-left": "items-center justify-start text-left",
  center: "items-center justify-center text-center",
  "center-right": "items-center justify-end text-right",
  "bottom-left": "items-end justify-start text-left",
  "bottom-center": "items-end justify-center text-center",
  "bottom-right": "items-end justify-end text-right"
};

function effectClasses(effect) {
  if (effect === "zoom") {
    return { image: "group-hover:scale-[1.04] group-focus-visible:scale-[1.04]", overlay: "bg-black/0" };
  }
  if (effect === "dark") {
    return { image: "", overlay: "bg-black/0 group-hover:bg-black/25 group-focus-visible:bg-black/25" };
  }
  if (effect === "none") return { image: "", overlay: "bg-black/0" };
  return {
    image: "group-hover:scale-[1.04] group-focus-visible:scale-[1.04]",
    overlay: "bg-black/5 group-hover:bg-black/30 group-focus-visible:bg-black/30"
  };
}

function gridItemClasses(index, total) {
  const isLast = index === total - 1;
  const tabletPlacement = total % 2 === 1 && isLast
    ? "sm:col-span-2 sm:w-[calc(50%-0.5rem)] sm:justify-self-center lg:w-auto lg:justify-self-stretch"
    : "sm:col-span-1";

  if (total === 1) return `${tabletPlacement} lg:col-span-4 lg:col-start-2`;
  if (total % 3 === 2 && index >= total - 2) return `${tabletPlacement} lg:col-span-3`;
  if (total % 3 === 1 && isLast) return `${tabletPlacement} lg:col-span-2 lg:col-start-3`;
  return `${tabletPlacement} lg:col-span-2`;
}

function categoryCover(category) {
  const cover = typeof category.coverImage === "string" ? category.coverImage.trim() : "";
  if (cover) return cover;

  for (const section of Array.isArray(category.sections) ? category.sections : []) {
    for (const image of Array.isArray(section.images) ? section.images : []) {
      const src = typeof image?.src === "string" ? image.src.trim() : "";
      if (src) return src;
    }
  }

  return null;
}

function categoryTextSize(value) {
  const scale = normalizeCategoryTextSize(value) / 100;
  return `clamp(${(1.1 * scale).toFixed(3)}rem, ${(2.4 * scale).toFixed(3)}vw, ${(1.85 * scale).toFixed(3)}rem)`;
}

function categoryCoverSizes(index, total) {
  const isWideDesktopCard = total > 1 && total % 3 === 2 && index >= total - 2;
  const isSingleDesktopCard = total === 1;

  if (isSingleDesktopCard) {
    return "(min-width: 1160px) 713px, (min-width: 1024px) calc(66.667vw - 60px), (min-width: 640px) calc((100vw - 4rem) / 2), calc(100vw - 2rem)";
  }
  if (isWideDesktopCard) {
    return "(min-width: 1160px) 530px, (min-width: 1024px) calc(50vw - 50px), (min-width: 640px) calc((100vw - 4rem) / 2), calc(100vw - 2rem)";
  }
  return "(min-width: 1160px) 347px, (min-width: 1024px) calc(33.333vw - 40px), (min-width: 640px) calc((100vw - 4rem) / 2), calc(100vw - 2rem)";
}

export default function CategoryGrid({ categories, heading = "WORK" }) {
  return (
    <section className="mx-auto max-w-[1080px] space-y-6 sm:space-y-8 lg:space-y-9">
      <div className="py-2 text-center sm:py-3">
        <h1 className="py-[0.08em] font-display text-[clamp(4rem,13vw,8rem)] font-semibold uppercase leading-[0.96] tracking-[-0.07em] text-[var(--foreground)]">
          {heading}
        </h1>
      </div>

      {categories.length ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-6 lg:gap-5">
          {categories.map((category, index) => {
            const effect = effectClasses(category.hoverEffect);
            const coverImage = categoryCover(category);
            return (
              <Link
                key={category.id || category.slug || index}
                href={`/work/${category.slug}`}
                className={`group relative block cursor-pointer overflow-hidden bg-[var(--soft-surface)] !opacity-100 hover:!opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--foreground)] ${gridItemClasses(index, categories.length)}`}
                aria-label={`Open ${category.name} gallery`}
              >
                <div className="relative aspect-[16/10] sm:aspect-auto sm:h-[clamp(12rem,28vw,15rem)] lg:h-[clamp(12rem,17vw,14rem)]">
                  <div aria-hidden="true" className="absolute inset-0 bg-[linear-gradient(135deg,rgba(32,32,31,0.96),rgba(32,32,31,0.72))]" />
                  {coverImage ? (
                    <SafeImage
                      src={coverImage}
                      variant="grid"
                      alt={category.coverAlt || `${category.name} photography`}
                      fill
                      priority={index === 0}
                      sizes={categoryCoverSizes(index, categories.length)}
                      className={`object-cover [transition-property:opacity,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none motion-reduce:group-hover:scale-100 motion-reduce:group-focus-visible:scale-100 ${effect.image}`}
                    />
                  ) : null}

                  <div className={`absolute inset-0 transition-colors duration-500 motion-reduce:transition-none ${effect.overlay}`} />

                  <div
                    className={`absolute inset-0 flex p-4 sm:p-5 lg:p-6 ${POSITION_CLASSES[category.textPosition] || POSITION_CLASSES["bottom-right"]}`}
                  >
                    <div className="flex max-w-full min-w-0 items-center gap-2 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-1 group-focus-visible:-translate-y-1 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 motion-reduce:group-focus-visible:translate-y-0">
                      <span
                        className="min-w-0 max-w-full break-words font-sans font-semibold uppercase leading-none tracking-[-0.045em] drop-shadow-[0_1px_16px_rgba(0,0,0,0.28)]"
                        style={{ color: category.textColor || "#66e5f4", fontSize: categoryTextSize(category.textSize) }}
                      >
                        {category.name}
                      </span>
                      <span
                        aria-hidden="true"
                        className="shrink-0 -translate-x-1 text-[clamp(1rem,2vw,1.5rem)] opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none"
                        style={{ color: category.textColor || "#66e5f4" }}
                      >
                        {"\u2197"}
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      ) : null}

      {!categories.length ? (
        <p className="py-24 text-center text-sm uppercase tracking-[0.16em] text-[var(--foreground-soft)]">
          No published categories yet.
        </p>
      ) : null}
    </section>
  );
}
