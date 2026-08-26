import { normalizeCategoryTextSize } from "@/lib/categoryPresentation";
import { isSafeMediaFilename } from "@/lib/mediaFiles";

const MAX_CATEGORIES = 100;
const MAX_SECTIONS_PER_CATEGORY = 200;
const MAX_TOTAL_IMAGES = 2000;
const LAYOUT_IMAGE_COUNTS = Object.freeze({ one: 1, two: 2, three: 3 });
const TEXT_POSITIONS = new Set([
  "top-left", "top-center", "top-right",
  "center-left", "center", "center-right",
  "bottom-left", "bottom-center", "bottom-right"
]);
const HOVER_EFFECTS = new Set(["zoom-dark", "zoom", "dark", "none"]);

function isPlainObject(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function validString(value, maximum) {
  return typeof value === "string" && value.length <= maximum;
}

function validHttpsUrl(value) {
  if (value === "") return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function validImageSource(value) {
  if (!validString(value, 2048)) return false;
  if (value === "") return true;
  if (value.startsWith("/media/")) {
    const name = value.slice("/media/".length);
    return isSafeMediaFilename(name);
  }
  return validHttpsUrl(value);
}

function validateStringFields(object, fields, section) {
  if (!isPlainObject(object)) return `${section} must be an object.`;
  for (const [field, maximum] of Object.entries(fields)) {
    if (!validString(object[field], maximum)) {
      return `${section}.${field} must be a string of at most ${maximum} characters.`;
    }
  }
  return null;
}

function validateInfoRows(section, name) {
  const objectError = validateStringFields(section, { title: 200 }, `site.${name}`);
  if (objectError) return objectError;
  if (!Array.isArray(section.items) || section.items.length > 100) {
    return `site.${name}.items must contain at most 100 rows.`;
  }
  for (const [index, item] of section.items.entries()) {
    const itemError = validateStringFields(
      item,
      { id: 120, title: 1000, date: 300 },
      `site.${name}.items[${index}]`
    );
    if (itemError) return itemError;
  }
  return null;
}

function validateSite(site) {
  if (!isPlainObject(site)) return "site must be an object.";

  const sections = [
    ["hero", { firstName: 200, lastName: 200, tagline: 500, workLabel: 200, workYear: 100 }],
    ["navigation", { homeLabel: 200, aboutLabel: 200, workLabel: 200, instagramLabel: 200, instagramUrl: 2048 }],
    ["work", { heading: 200, galleryKicker: 200 }],
    ["about", { kicker: 300, text: 20000, image: 2048 }],
    ["contact", { email: 320, line1: 300, line2: 300 }],
    ["footer", { navigationTitle: 200, socialsTitle: 200, instagramLabel: 200, instagramUrl: 2048, emailLabel: 320, phoneLabel: 200, phoneHref: 100, copyright: 200 }]
  ];

  for (const [name, fields] of sections) {
    const error = validateStringFields(site[name], fields, `site.${name}`);
    if (error) return error;
  }

  if (!validImageSource(site.logo) || !validImageSource(site.about.image)) {
    return "Site logo and About image must be empty, an uploaded /media image, or an HTTPS URL.";
  }
  if (!validHttpsUrl(site.navigation.instagramUrl) || !validHttpsUrl(site.footer.instagramUrl)) {
    return "Instagram links must use HTTPS.";
  }

  for (const name of ["exhibitions", "studies", "book"]) {
    const error = validateInfoRows(site[name], name);
    if (error) return error;
  }

  return null;
}

function normalizeCategory(category, categoryIndex, slugSet, imageCounter) {
  if (!isPlainObject(category)) return { error: `categories[${categoryIndex}] must be an object.` };

  const error = validateStringFields(
    category,
    { id: 120, name: 300, slug: 80, description: 20000, coverImage: 2048, coverAlt: 1000, textPosition: 30, textColor: 20, hoverEffect: 30 },
    `categories[${categoryIndex}]`
  );
  if (error) return { error };

  const slug = category.slug.trim().toLowerCase();
  if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    return { error: `Invalid category slug: ${category.slug || "(empty)"}` };
  }
  if (slugSet.has(slug)) return { error: `Duplicate category slug: ${slug}` };
  slugSet.add(slug);

  if (!validImageSource(category.coverImage)) {
    return { error: `${category.name || slug} has an invalid cover image path.` };
  }
  if (!TEXT_POSITIONS.has(category.textPosition)) {
    return { error: `${category.name || slug} has an invalid text position.` };
  }
  if (!HOVER_EFFECTS.has(category.hoverEffect)) {
    return { error: `${category.name || slug} has an invalid hover effect.` };
  }
  if (!/^#[0-9a-f]{6}$/i.test(category.textColor)) {
    return { error: `${category.name || slug} has an invalid text color.` };
  }
  if (typeof category.published !== "boolean") {
    return { error: `${category.name || slug} has an invalid published value.` };
  }
  if (!Array.isArray(category.sections) || category.sections.length > MAX_SECTIONS_PER_CATEGORY) {
    return { error: `${category.name || slug} must contain at most ${MAX_SECTIONS_PER_CATEGORY} sections.` };
  }

  const sections = [];
  for (const [sectionIndex, section] of category.sections.entries()) {
    if (!isPlainObject(section) || !validString(section.id, 120)) {
      return { error: `${category.name || slug}, section ${sectionIndex + 1}, is invalid.` };
    }
    const expectedImages = LAYOUT_IMAGE_COUNTS[section.layout];
    if (!expectedImages || !Array.isArray(section.images) || section.images.length !== expectedImages) {
      return { error: `${category.name || slug}, section ${sectionIndex + 1}, does not match its layout.` };
    }

    const images = [];
    for (const [imageIndex, image] of section.images.entries()) {
      const imageError = validateStringFields(
        image,
        { id: 120, src: 2048, alt: 1000, caption: 4000 },
        `${category.name || slug}, section ${sectionIndex + 1}, image ${imageIndex + 1}`
      );
      if (imageError) return { error: imageError };
      if (!validImageSource(image.src)) {
        return { error: `${category.name || slug}, section ${sectionIndex + 1}, has an invalid image path.` };
      }
      imageCounter.count += 1;
      if (imageCounter.count > MAX_TOTAL_IMAGES) {
        return { error: `CMS content may contain at most ${MAX_TOTAL_IMAGES} gallery image slots.` };
      }
      images.push({ ...image, src: image.src.trim() });
    }
    sections.push({ ...section, images });
  }

  return {
    category: {
      ...category,
      slug,
      coverImage: category.coverImage.trim(),
      textSize: normalizeCategoryTextSize(category.textSize),
      sections
    }
  };
}

export function validateAndNormalizeContent(input, schemaVersion) {
  if (!isPlainObject(input) || !Array.isArray(input.categories)) {
    return { error: "Invalid CMS payload." };
  }
  if (input.categories.length > MAX_CATEGORIES) {
    return { error: `CMS content may contain at most ${MAX_CATEGORIES} categories.` };
  }

  const siteError = validateSite(input.site);
  if (siteError) return { error: siteError };

  const slugs = new Set();
  const imageCounter = { count: 0 };
  const categories = [];
  for (const [index, category] of input.categories.entries()) {
    const result = normalizeCategory(category, index, slugs, imageCounter);
    if (result.error) return result;
    categories.push(result.category);
  }

  const normalizedHero = { ...input.site.hero };
  delete normalizedHero.logo;

  return {
    content: {
      ...input,
      version: schemaVersion,
      site: {
        ...input.site,
        logo: input.site.logo.trim(),
        hero: normalizedHero,
        about: { ...input.site.about, image: input.site.about.image.trim() }
      },
      categories,
      updatedAt: new Date().toISOString()
    }
  };
}
