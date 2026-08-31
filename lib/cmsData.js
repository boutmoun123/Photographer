import "server-only";

import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { CATEGORY_TEXT_SIZE_DEFAULT } from "@/lib/categoryPresentation";

const DATA_DIR = process.env.CMS_DATA_DIR || path.join(process.cwd(), "data");
const CONTENT_FILE = path.join(DATA_DIR, "content.json");
const UPLOADS_DIR = path.join(DATA_DIR, "uploads");
const ORIGINALS_DIR = path.join(DATA_DIR, "originals");

const image = (number) => ({
  id: `seed-image-${number}`,
  src: "",
  alt: `Yazan Hamarneh work ${number}`,
  caption: ""
});

const one = (number, id) => ({ id, layout: "one", images: [image(number)] });
const three = (numbers, id) => ({ id, layout: "three", images: numbers.map(image) });

export const CMS_SCHEMA_VERSION = 3;

export const defaultContent = {
  version: CMS_SCHEMA_VERSION,
  site: {
    logo: "",
    hero: {
      firstName: "Yazan",
      lastName: "Hamarneh",
      tagline: "Discover the Untouched",
      workLabel: "Work",
      workYear: "©2026"
    },
    navigation: {
      homeLabel: "Home",
      aboutLabel: "About",
      workLabel: "Work",
      instagramLabel: "Instagram",
      instagramUrl: "https://www.instagram.com/el.fotografo__/"
    },
    work: {
      heading: "WORK",
      galleryKicker: "WORK"
    },
    about: {
      kicker: "— ABOUT YAZAN",
      text: [
        "The story started with a sunset and a phone camera and something clicked that day — not just the shutter.",
        "Yazan works between street photography, documentary, storytelling and events, his images are driven by curiosity and observation, capturing quiet moments that feel raw, personal and cinematic, but whatever the context, the question is always the same: what does this moment actually feel like?",
        "He also works with design and personal publishing projects.",
        "Yazan is based in Barcelona and open to work across Europe and beyond."
      ].join("\n\n"),
      image: ""
    },
    exhibitions: {
      title: "GROUP EXHIBITIONS",
      items: [
        { id: "ex-1", title: "Fundació Vila Casas, Can Framis, Barcelona.", date: "June 2026 — June 2027" },
        { id: "ex-2", title: "FineArt Igualada, Igualada.", date: "February 2026 — March 2026" }
      ]
    },
    studies: {
      title: "STUDIES",
      items: [
        { id: "study-1", title: "MA in Photography and Design, ELISAVA, Barcelona.", date: "2025 — 2026" },
        { id: "study-2", title: "BBA in Business Administration, Damascus University.", date: "2018 — 2023" }
      ]
    },
    book: {
      title: "BOOK",
      items: []
    },
    contact: {
      email: "hamarnehyazan@gmail.com",
      line1: "Let’s",
      line2: "Talk"
    },
    footer: {
      navigationTitle: "NAVIGATION",
      socialsTitle: "SOCIALS",
      instagramLabel: "INSTAGRAM",
      instagramUrl: "https://www.instagram.com/el.fotografo__/",
      emailLabel: "EMAIL",
      phoneLabel: "+34 672 262 278",
      phoneHref: "+34672262278",
      copyright: "©2026"
    }
  },
  categories: [
    {
      id: "category-cars",
      name: "CARS",
      slug: "cars",
      description: "",
      coverImage: "",
      coverAlt: "Cars photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: []
    },
    {
      id: "category-editorial",
      name: "EDITORIAL",
      slug: "editorial",
      description: "",
      coverImage: "",
      coverAlt: "Editorial photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: [
        one(1, "editorial-1"),
        three([2, 3, 4], "editorial-2"),
        one(5, "editorial-3"),
        one(6, "editorial-4"),
        one(7, "editorial-5"),
        one(8, "editorial-6"),
        three([9, 10, 11], "editorial-7"),
        three([12, 13, 14], "editorial-8"),
        one(15, "editorial-9"),
        three([16, 17, 18], "editorial-10"),
        one(19, "editorial-11"),
        three([20, 21, 22], "editorial-12"),
        three([23, 24, 25], "editorial-13"),
        one(26, "editorial-14"),
        one(27, "editorial-15"),
        three([28, 29, 30], "editorial-16")
      ]
    },
    {
      id: "category-documentary",
      name: "DOCUMENTARY",
      slug: "documentary",
      description: "",
      coverImage: "",
      coverAlt: "Documentary photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: []
    },
    {
      id: "category-film",
      name: "FILM",
      slug: "film",
      description: "",
      coverImage: "",
      coverAlt: "Film photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: []
    },
    {
      id: "category-people",
      name: "PEOPLE",
      slug: "people",
      description: "",
      coverImage: "",
      coverAlt: "People photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: []
    },
    {
      id: "category-album-covers",
      name: "ALBUM COVERS",
      slug: "album-covers",
      description: "",
      coverImage: "",
      coverAlt: "Album cover photography",
      textPosition: "bottom-right",
      textColor: "#d7d6d2",
      textSize: CATEGORY_TEXT_SIZE_DEFAULT,
      hoverEffect: "zoom-dark",
      published: true,
      sections: []
    }
  ]
};

async function ensureDataDirectories() {
  await mkdir(DATA_DIR, { recursive: true });
  await mkdir(UPLOADS_DIR, { recursive: true });
  await mkdir(ORIGINALS_DIR, { recursive: true });
}

function deepClone(value) {
  return JSON.parse(JSON.stringify(value));
}

function hydrateContent(content) {
  const site = content?.site && typeof content.site === "object" ? content.site : {};
  const legacyLogo = typeof site.hero?.logo === "string" ? site.hero.logo : "";
  const suppliedLogo = typeof site.logo === "string" ? site.logo : legacyLogo;
  const hydratedSite = {};

  for (const [key, defaultSection] of Object.entries(defaultContent.site)) {
    const supplied = key === "logo" ? suppliedLogo : site[key];
    hydratedSite[key] =
      defaultSection && typeof defaultSection === "object" && !Array.isArray(defaultSection)
        ? {
            ...deepClone(defaultSection),
            ...(supplied && typeof supplied === "object" && !Array.isArray(supplied) ? supplied : {})
          }
        : supplied ?? defaultSection;
  }

  // Schema v2 stored the shared mark inside site.hero. Migrate it in memory so
  // old persistent volumes keep their logo while every consumer reads site.logo.
  if (hydratedSite.hero && typeof hydratedSite.hero === "object") {
    delete hydratedSite.hero.logo;
  }

  for (const key of ["exhibitions", "studies", "book"]) {
    if (!Array.isArray(hydratedSite[key].items)) {
      hydratedSite[key].items = deepClone(defaultContent.site[key].items);
    }
  }

  return {
    ...(content && typeof content === "object" ? content : {}),
    version: Number(content?.version) || CMS_SCHEMA_VERSION,
    site: hydratedSite,
    categories: Array.isArray(content?.categories)
      ? content.categories
      : deepClone(defaultContent.categories)
  };
}

export async function readContent({ strict = false, hydrate = true } = {}) {
  await ensureDataDirectories();

  try {
    const raw = await readFile(CONTENT_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return hydrate ? hydrateContent(parsed) : parsed;
  } catch (error) {
    if (error?.code === "ENOENT") return deepClone(defaultContent);
    if (strict) throw error;
    console.error("Could not read CMS content, using defaults:", error);
    return deepClone(defaultContent);
  }
}

let writeQueue = Promise.resolve();

async function persistContent(content) {
  await ensureDataDirectories();
  const temporaryFile = `${CONTENT_FILE}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(temporaryFile, `${JSON.stringify(content, null, 2)}\n`, {
      encoding: "utf8",
      flag: "wx"
    });
    await rename(temporaryFile, CONTENT_FILE);
    return content;
  } finally {
    await unlink(temporaryFile).catch(() => {});
  }
}

export function writeContent(content) {
  const operation = writeQueue.then(() => persistContent(content));
  writeQueue = operation.catch(() => {});
  return operation;
}

export function getDataPaths() {
  return {
    dataDir: DATA_DIR,
    contentFile: CONTENT_FILE,
    uploadsDir: UPLOADS_DIR,
    originalsDir: ORIGINALS_DIR
  };
}
