"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import SafeImage from "@/components/SafeImage";
import {
  CATEGORY_TEXT_SIZE_DEFAULT,
  CATEGORY_TEXT_SIZE_MAX,
  CATEGORY_TEXT_SIZE_MIN,
  CATEGORY_TEXT_SIZE_STEP,
  normalizeCategoryTextSize
} from "@/lib/categoryPresentation";

const uid = (prefix = "id") => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const clone = (value) => JSON.parse(JSON.stringify(value));

function Field({ label, value, onChange, type = "text", placeholder = "", className = "" }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">{label}</span>
      <input type={type} value={value ?? ""} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="w-full rounded-xl border border-white/10 bg-black/20 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-white/20 focus:border-white/30" />
    </label>
  );
}

function TextArea({ label, value, onChange, rows = 7 }) {
  return (
    <label className="block">
      <span className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">{label}</span>
      <textarea rows={rows} value={value ?? ""} onChange={(event) => onChange(event.target.value)} className="w-full resize-y rounded-xl border border-white/10 bg-black/20 px-3.5 py-3 text-sm leading-6 text-white outline-none transition focus:border-white/30" />
    </label>
  );
}

function Panel({ title, description, children, actions }) {
  return (
    <section className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5 sm:p-6">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div><h2 className="text-lg font-semibold tracking-[-0.03em] text-white">{title}</h2>{description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-white/42">{description}</p> : null}</div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function SmallButton({ children, onClick, danger = false, disabled = false, type = "button" }) {
  return <button type={type} onClick={onClick} disabled={disabled} className={`rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-30 ${danger ? "border-red-400/20 bg-red-400/10 text-red-200 hover:bg-red-400/15" : "border-white/10 bg-white/[0.055] text-white/75 hover:bg-white/[0.09]"}`}>{children}</button>;
}

function UploadButton({ onUploaded, label = "Upload image", multiple = false }) {
  const inputRef = useRef(null);
  const [loading, setLoading] = useState(false);

  async function upload(event) {
    const files = Array.from(event.target.files || []);
    event.target.value = "";
    if (!files.length) return;
    setLoading(true);
    const form = new FormData();
    files.forEach((file) => form.append("files", file));
    const response = await fetch("/api/cms/upload", { method: "POST", body: form });
    const data = await response.json().catch(() => ({}));
    setLoading(false);
    if (!response.ok) {
      window.alert(data.error || "Upload failed.");
      return;
    }
    onUploaded(data.files || []);
  }

  return (
    <>
      <input ref={inputRef} type="file" accept=".jpg,.jpeg,.png,.webp,.avif,.gif,image/jpeg,image/png,image/webp,image/avif,image/gif" multiple={multiple} className="hidden" onChange={upload} />
      <SmallButton onClick={() => inputRef.current?.click()} disabled={loading}>{loading ? "Uploading…" : label}</SmallButton>
    </>
  );
}

function ImagePreview({ src, alt = "" }) {
  const normalizedSrc = typeof src === "string" ? src.trim() : "";
  const [failedSrc, setFailedSrc] = useState("");
  return normalizedSrc && failedSrc !== normalizedSrc
    ? <span className="relative block h-full w-full"><SafeImage src={normalizedSrc} variant="thumbnail" alt={alt} fill sizes="(min-width: 1536px) 280px, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="object-cover" onLoadError={() => setFailedSrc(normalizedSrc)} /></span>
    : <div className="flex h-full w-full items-center justify-center text-xs uppercase tracking-[0.12em] text-white/20">No image</div>;
}

function ListEditor({ title, items, onChange }) {
  function patch(index, key, value) {
    const next = clone(items);
    next[index][key] = value;
    onChange(next);
  }
  function add() { onChange([...(items || []), { id: uid("row"), title: "New item", date: "" }]); }
  function remove(index) { onChange(items.filter((_, itemIndex) => itemIndex !== index)); }
  function move(index, offset) {
    const target = index + offset;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="space-y-3">
      {(items || []).map((item, index) => (
        <div key={item.id || index} className="grid gap-3 rounded-xl border border-white/[0.07] bg-black/15 p-3 md:grid-cols-[1fr_220px_auto] md:items-end">
          <Field label="Title" value={item.title} onChange={(value) => patch(index, "title", value)} />
          <Field label="Date" value={item.date} onChange={(value) => patch(index, "date", value)} />
          <div className="flex gap-1.5 pb-0.5"><SmallButton onClick={() => move(index, -1)} disabled={index === 0}>↑</SmallButton><SmallButton onClick={() => move(index, 1)} disabled={index === items.length - 1}>↓</SmallButton><SmallButton danger onClick={() => remove(index)}>×</SmallButton></div>
        </div>
      ))}
      <SmallButton onClick={add}>+ Add {title}</SmallButton>
    </div>
  );
}

function SiteIdentityEditor({ content, setContent }) {
  const logo = typeof content.site?.logo === "string" ? content.site.logo : "";
  const setLogo = (value) => setContent((current) => ({
    ...current,
    site: { ...current.site, logo: value }
  }));

  return (
    <Panel title="SITE IDENTITY" description="This one logo is shared by the website, navigation, footer and browser icons.">
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)] lg:items-center">
        <div>
          <p className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">Logo</p>
          <div className="flex aspect-square items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/20 p-8">
            <BrandMark src={logo} className="h-full w-full text-white/70" alt="Current site logo" />
          </div>
        </div>
        <div>
          <h3 className="text-xl font-semibold tracking-[-0.03em] text-white">Site Logo</h3>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/42">Upload PNG, JPG, JPEG, WebP or AVIF. The preview changes immediately; use Save changes to publish it everywhere.</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <UploadButton label={logo ? "Replace logo" : "Upload new logo"} onUploaded={(files) => files[0] && setLogo(files[0].src)} />
            {logo ? <SmallButton danger onClick={() => setLogo("")}>Remove logo</SmallButton> : null}
          </div>
          <p className="mt-4 break-all text-xs leading-5 text-white/30">{logo || "No logo uploaded. The YH fallback remains visible until you publish one."}</p>
        </div>
      </div>
    </Panel>
  );
}

function HomeEditor({ content, setContent }) {
  const site = content.site;
  const book = site.book || { title: "BOOK", items: [] };
  const patchSite = (section, key, value) => setContent((current) => ({ ...current, site: { ...current.site, [section]: { ...(current.site[section] || {}), [key]: value } } }));

  return (
    <div className="space-y-5">
      <Panel title="Hero" description="Main name, tagline and work labels shown on the landing page.">
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="First name" value={site.hero.firstName} onChange={(v) => patchSite("hero", "firstName", v)} />
          <Field label="Last name" value={site.hero.lastName} onChange={(v) => patchSite("hero", "lastName", v)} />
          <Field label="Tagline" value={site.hero.tagline} onChange={(v) => patchSite("hero", "tagline", v)} />
          <Field label="Work label" value={site.hero.workLabel} onChange={(v) => patchSite("hero", "workLabel", v)} />
          <Field label="Work year" value={site.hero.workYear} onChange={(v) => patchSite("hero", "workYear", v)} />
        </div>
      </Panel>

      <Panel title="Navigation & Work labels" description="Edit the visible menu labels, Instagram link and Work headings.">
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Field label="Home label" value={site.navigation?.homeLabel || ""} onChange={(v) => patchSite("navigation", "homeLabel", v)} />
          <Field label="About label" value={site.navigation?.aboutLabel || ""} onChange={(v) => patchSite("navigation", "aboutLabel", v)} />
          <Field label="Work label" value={site.navigation?.workLabel || ""} onChange={(v) => patchSite("navigation", "workLabel", v)} />
          <Field label="Instagram label" value={site.navigation?.instagramLabel || ""} onChange={(v) => patchSite("navigation", "instagramLabel", v)} />
          <Field label="Instagram URL" value={site.navigation?.instagramUrl || ""} onChange={(v) => patchSite("navigation", "instagramUrl", v)} />
          <Field label="Work page heading" value={site.work?.heading || ""} onChange={(v) => patchSite("work", "heading", v)} />
        </div>
      </Panel>

      <Panel title="About" description="Edit the biography and portrait without touching the source code.">
        <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
          <div className="space-y-4"><Field label="Section label" value={site.about.kicker} onChange={(v) => patchSite("about", "kicker", v)} /><TextArea label="Biography" value={site.about.text} onChange={(v) => patchSite("about", "text", v)} rows={10} /></div>
          <div><div className="aspect-square overflow-hidden rounded-xl border border-white/10 bg-black/20"><ImagePreview src={site.about.image} alt="About" /></div><div className="mt-3 flex flex-wrap gap-2"><UploadButton label="Change portrait" onUploaded={(files) => files[0] && patchSite("about", "image", files[0].src)} /></div><Field className="mt-3" label="Image path" value={site.about.image} onChange={(v) => patchSite("about", "image", v)} /></div>
        </div>
      </Panel>

      <Panel title="Group exhibitions">
        <div className="mb-4"><Field label="Section title" value={site.exhibitions.title} onChange={(v) => patchSite("exhibitions", "title", v)} /></div>
        <ListEditor title="exhibition" items={site.exhibitions.items || []} onChange={(items) => patchSite("exhibitions", "items", items)} />
      </Panel>

      <Panel title="Studies">
        <div className="mb-4"><Field label="Section title" value={site.studies.title} onChange={(v) => patchSite("studies", "title", v)} /></div>
        <ListEditor title="study" items={site.studies.items || []} onChange={(items) => patchSite("studies", "items", items)} />
      </Panel>

      <Panel title="Book">
        <div className="mb-4"><Field label="Section title" value={book.title} onChange={(v) => patchSite("book", "title", v)} /></div>
        <ListEditor title="book" items={book.items || []} onChange={(items) => patchSite("book", "items", items)} />
      </Panel>

      <Panel title="Contact CTA">
        <div className="grid gap-4 md:grid-cols-3"><Field label="Email" value={site.contact.email} onChange={(v) => patchSite("contact", "email", v)} /><Field label="Large text line 1" value={site.contact.line1} onChange={(v) => patchSite("contact", "line1", v)} /><Field label="Large text line 2" value={site.contact.line2} onChange={(v) => patchSite("contact", "line2", v)} /></div>
      </Panel>
    </div>
  );
}

function FooterEditor({ content, setContent }) {
  const footer = content.site.footer;
  const patch = (key, value) => setContent((current) => ({ ...current, site: { ...current.site, footer: { ...current.site.footer, [key]: value } } }));
  return (
    <Panel title="Footer & social links" description="These values are shared by the home page and all Work pages.">
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Field label="Navigation title" value={footer.navigationTitle} onChange={(v) => patch("navigationTitle", v)} />
        <Field label="Socials title" value={footer.socialsTitle} onChange={(v) => patch("socialsTitle", v)} />
        <Field label="Copyright" value={footer.copyright} onChange={(v) => patch("copyright", v)} />
        <Field label="Instagram label" value={footer.instagramLabel} onChange={(v) => patch("instagramLabel", v)} />
        <Field label="Instagram URL" value={footer.instagramUrl} onChange={(v) => patch("instagramUrl", v)} />
        <Field label="Email label" value={footer.emailLabel} onChange={(v) => patch("emailLabel", v)} />
        <Field label="Phone display" value={footer.phoneLabel} onChange={(v) => patch("phoneLabel", v)} />
        <Field label="Phone number (tel)" value={footer.phoneHref} onChange={(v) => patch("phoneHref", v)} />
      </div>
    </Panel>
  );
}

function ImageSlot({ image, onChange, onRemove }) {
  const current = image || { id: uid("img"), src: "", alt: "", caption: "" };
  return (
    <div className="rounded-xl border border-white/[0.08] bg-black/15 p-3">
      <div className="aspect-[4/3] overflow-hidden rounded-lg bg-black/30"><ImagePreview src={current.src} alt={current.alt} /></div>
      <div className="mt-3 space-y-3">
        <Field label="Image path" value={current.src} onChange={(value) => onChange({ ...current, src: value })} />
        <Field label="Alt text" value={current.alt} onChange={(value) => onChange({ ...current, alt: value })} />
        <Field label="Caption (optional)" value={current.caption} onChange={(value) => onChange({ ...current, caption: value })} />
        <div className="flex flex-wrap gap-2"><UploadButton label={current.src ? "Replace" : "Upload"} onUploaded={(files) => files[0] && onChange({ ...current, id: current.id || uid("img"), src: files[0].src, alt: current.alt || files[0].originalName.replace(/\.[^.]+$/, "") })} />{onRemove ? <SmallButton danger onClick={onRemove}>Clear</SmallButton> : null}</div>
      </div>
    </div>
  );
}

function WorkEditor({ content, setContent }) {
  const textSizeInputId = useId();
  const categories = content.categories || [];
  const [selectedId, setSelectedId] = useState(categories[0]?.id || null);
  const selectedIndex = Math.max(0, categories.findIndex((item) => item.id === selectedId));
  const category = categories[selectedIndex];
  const categoryTextSize = normalizeCategoryTextSize(category?.textSize);

  function replaceCategories(next) { setContent((current) => ({ ...current, categories: next })); }
  function patchCategory(key, value) {
    const next = clone(categories);
    next[selectedIndex][key] = value;
    replaceCategories(next);
  }
  function addCategory() {
    const nextCategory = { id: uid("category"), name: "NEW CATEGORY", slug: `category-${categories.length + 1}`, description: "", coverImage: "", coverAlt: "", textPosition: "bottom-right", textColor: "#66e5f4", textSize: CATEGORY_TEXT_SIZE_DEFAULT, hoverEffect: "zoom-dark", published: true, sections: [] };
    replaceCategories([...categories, nextCategory]);
    setSelectedId(nextCategory.id);
  }
  function deleteCategory() {
    if (!category || !window.confirm(`Delete ${category.name}?`)) return;
    const next = categories.filter((item) => item.id !== category.id);
    replaceCategories(next);
    setSelectedId(next[0]?.id || null);
  }
  function moveCategory(offset) {
    const target = selectedIndex + offset;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    [next[selectedIndex], next[target]] = [next[target], next[selectedIndex]];
    replaceCategories(next);
  }
  function updateSections(nextSections) { patchCategory("sections", nextSections); }
  function addSection(layout) {
    const count = layout === "one" ? 1 : layout === "two" ? 2 : 3;
    const section = { id: uid("section"), layout, images: Array.from({ length: count }, () => ({ id: uid("img"), src: "", alt: "", caption: "" })) };
    updateSections([...(category.sections || []), section]);
  }
  function patchSection(index, nextSection) {
    const next = clone(category.sections || []);
    next[index] = nextSection;
    updateSections(next);
  }
  function changeLayout(index, layout) {
    const section = clone(category.sections[index]);
    const count = layout === "one" ? 1 : layout === "two" ? 2 : 3;
    section.layout = layout;
    section.images = Array.from({ length: count }, (_, imageIndex) => section.images?.[imageIndex] || { id: uid("img"), src: "", alt: "", caption: "" });
    patchSection(index, section);
  }
  function moveSection(index, offset) {
    const target = index + offset;
    const sections = [...(category.sections || [])];
    if (target < 0 || target >= sections.length) return;
    [sections[index], sections[target]] = [sections[target], sections[index]];
    updateSections(sections);
  }
  function removeSection(index) { updateSections((category.sections || []).filter((_, itemIndex) => itemIndex !== index)); }

  return (
    <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="self-start rounded-2xl border border-white/[0.08] bg-white/[0.035] p-3 xl:sticky xl:top-24">
        <div className="mb-3 flex items-center justify-between px-2 py-2"><p className="text-xs font-semibold uppercase tracking-[0.16em] text-white/40">Categories</p><SmallButton onClick={addCategory}>+</SmallButton></div>
        <div className="space-y-1.5">{categories.map((item) => <button key={item.id} onClick={() => setSelectedId(item.id)} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition ${item.id === category?.id ? "bg-white text-black" : "text-white/70 hover:bg-white/[0.06]"}`}><span className={`h-2 w-2 rounded-full ${item.published !== false ? "bg-emerald-400" : "bg-white/20"}`} /><span className="truncate text-sm font-semibold">{item.name}</span></button>)}</div>
      </aside>

      {category ? (
        <div className="space-y-5">
          <Panel title={category.name} description="The category card shown on /work and its gallery settings." actions={<div className="flex gap-2"><SmallButton onClick={() => moveCategory(-1)} disabled={selectedIndex === 0}>↑</SmallButton><SmallButton onClick={() => moveCategory(1)} disabled={selectedIndex === categories.length - 1}>↓</SmallButton><SmallButton danger onClick={deleteCategory}>Delete</SmallButton></div>}>
            <div className="grid gap-5 lg:grid-cols-[1fr_260px]">
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Category name" value={category.name} onChange={(v) => patchCategory("name", v.toUpperCase())} />
                <Field label="URL slug" value={category.slug} onChange={(v) => patchCategory("slug", v.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} />
                <label className="block"><span className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">Text position</span><select value={category.textPosition} onChange={(e) => patchCategory("textPosition", e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#111] px-3.5 py-3 text-sm text-white outline-none">{["top-left","top-center","top-right","center-left","center","center-right","bottom-left","bottom-center","bottom-right"].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
                <label className="block"><span className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">Hover effect</span><select value={category.hoverEffect} onChange={(e) => patchCategory("hoverEffect", e.target.value)} className="w-full rounded-xl border border-white/10 bg-[#111] px-3.5 py-3 text-sm text-white outline-none"><option value="zoom-dark">Zoom + dark overlay</option><option value="zoom">Zoom only</option><option value="dark">Dark overlay</option><option value="none">None</option></select></label>
                <Field label="Text color" type="color" value={category.textColor || "#66e5f4"} onChange={(v) => patchCategory("textColor", v)} />
                <div className="block">
                  <label htmlFor={textSizeInputId} className="mb-2 block text-[0.68rem] font-semibold uppercase tracking-[0.17em] text-white/42">Text size</label>
                  <div className="flex min-h-[46px] items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3.5 py-3">
                    <input
                      id={textSizeInputId}
                      type="range"
                      min={CATEGORY_TEXT_SIZE_MIN}
                      max={CATEGORY_TEXT_SIZE_MAX}
                      step={CATEGORY_TEXT_SIZE_STEP}
                      value={categoryTextSize}
                      onChange={(event) => patchCategory("textSize", normalizeCategoryTextSize(event.target.value))}
                      aria-valuetext={`${categoryTextSize}%`}
                      className="h-10 min-w-0 flex-1 cursor-pointer accent-white"
                    />
                    <output htmlFor={textSizeInputId} className="w-12 text-right text-sm tabular-nums text-white/75">{categoryTextSize}%</output>
                  </div>
                </div>
                <label className="flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 px-3.5 py-3"><input type="checkbox" checked={category.published !== false} onChange={(e) => patchCategory("published", e.target.checked)} className="h-4 w-4" /><span className="text-sm text-white/75">Published</span></label>
                <div className="md:col-span-2"><TextArea label="Category description (optional)" value={category.description} onChange={(v) => patchCategory("description", v)} rows={4} /></div>
              </div>
              <div>
                <div className="aspect-[16/10] overflow-hidden rounded-xl border border-white/10 bg-black/20"><ImagePreview src={category.coverImage} alt={category.coverAlt} /></div>
                <div className="mt-3 flex flex-wrap gap-2"><UploadButton label="Change cover" onUploaded={(files) => files[0] && patchCategory("coverImage", files[0].src)} /></div>
                <Field className="mt-3" label="Cover path" value={category.coverImage} onChange={(v) => patchCategory("coverImage", v)} />
                <Field className="mt-3" label="Cover alt text" value={category.coverAlt} onChange={(v) => patchCategory("coverAlt", v)} />
              </div>
            </div>
          </Panel>

          <Panel title="Gallery builder" description="Add unlimited sections. Each section can contain exactly 1, 2 or 3 images." actions={<div className="flex flex-wrap gap-2"><SmallButton onClick={() => addSection("one")}>+ 1 Image</SmallButton><SmallButton onClick={() => addSection("two")}>+ 2 Images</SmallButton><SmallButton onClick={() => addSection("three")}>+ 3 Images</SmallButton></div>}>
            <div className="space-y-4">
              {(category.sections || []).map((section, sectionIndex) => (
                <article key={section.id || sectionIndex} className="rounded-2xl border border-white/[0.08] bg-black/15 p-4">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-3"><span className="text-xs font-semibold uppercase tracking-[0.16em] text-white/35">Section {sectionIndex + 1}</span><select value={section.layout} onChange={(e) => changeLayout(sectionIndex, e.target.value)} className="rounded-lg border border-white/10 bg-[#111] px-2.5 py-2 text-xs text-white"><option value="one">1 image</option><option value="two">2 images</option><option value="three">3 images</option></select></div>
                    <div className="flex gap-1.5"><SmallButton onClick={() => moveSection(sectionIndex, -1)} disabled={sectionIndex === 0}>↑</SmallButton><SmallButton onClick={() => moveSection(sectionIndex, 1)} disabled={sectionIndex === category.sections.length - 1}>↓</SmallButton><SmallButton danger onClick={() => removeSection(sectionIndex)}>Delete</SmallButton></div>
                  </div>
                  <div className={`grid gap-3 ${section.layout === "one" ? "grid-cols-1" : section.layout === "two" ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
                    {(section.images || []).map((img, imageIndex) => <ImageSlot key={img.id || imageIndex} image={img} onChange={(nextImage) => { const nextSection = clone(section); nextSection.images[imageIndex] = nextImage; patchSection(sectionIndex, nextSection); }} onRemove={() => { const nextSection = clone(section); nextSection.images[imageIndex] = { id: img.id || uid("img"), src: "", alt: "", caption: "" }; patchSection(sectionIndex, nextSection); }} />)}
                  </div>
                </article>
              ))}
              {!category.sections?.length ? <div className="rounded-xl border border-dashed border-white/10 py-16 text-center text-sm text-white/30">No gallery sections yet. Choose 1, 2 or 3 images above.</div> : null}
            </div>
          </Panel>
        </div>
      ) : <div className="rounded-2xl border border-dashed border-white/10 p-16 text-center text-white/35">Create your first category.</div>}
    </div>
  );
}

function MediaLibrary() {
  const [files, setFiles] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [copied, setCopied] = useState("");

  async function load() {
    const response = await fetch("/api/cms/media", { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (response.ok) setFiles(data.files || []);
    setLoaded(true);
  }
  useEffect(() => {
    load();
  }, []);

  async function remove(name) {
    if (!window.confirm("Delete this uploaded file?")) return;
    const response = await fetch("/api/cms/media", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name }) });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      window.alert(result.error || "Could not delete this image.");
      return;
    }
    setFiles((current) => current.filter((file) => file.name !== name));
  }

  return (
    <Panel title="Media library" description="Uploaded images are stored in the persistent CMS data folder. You can upload several files at once." actions={<UploadButton multiple label="+ Upload images" onUploaded={(uploaded) => setFiles((current) => [...uploaded.map((item) => ({ ...item, modifiedAt: new Date().toISOString() })), ...current])} />}>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        {files.map((file) => <article key={file.name} className="overflow-hidden rounded-xl border border-white/[0.08] bg-black/15"><div className="aspect-[4/3] bg-black/30"><ImagePreview src={file.src} alt={file.name} /></div><div className="p-3"><p className="truncate text-xs text-white/55">{file.name}</p><div className="mt-3 flex gap-2"><SmallButton onClick={async () => { await navigator.clipboard.writeText(file.src); setCopied(file.name); setTimeout(() => setCopied(""), 1200); }}>{copied === file.name ? "Copied" : "Copy path"}</SmallButton><SmallButton danger onClick={() => remove(file.name)}>Delete</SmallButton></div></div></article>)}
      </div>
      {loaded && !files.length ? <div className="py-16 text-center text-sm text-white/30">No uploaded images yet.</div> : null}
    </Panel>
  );
}

export default function AdminDashboard({ initialContent }) {
  const router = useRouter();
  const [content, setContent] = useState(() => clone(initialContent));
  const [tab, setTab] = useState("overview");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  const stats = useMemo(() => {
    const categories = content.categories || [];
    const sections = categories.reduce((sum, category) => sum + (category.sections?.length || 0), 0);
    const images = categories.reduce((sum, category) => sum + (category.sections || []).reduce((inner, section) => inner + (section.images || []).filter((image) => image?.src).length, 0), 0);
    return { categories: categories.length, published: categories.filter((item) => item.published !== false).length, sections, images };
  }, [content]);

  async function save() {
    setSaving(true); setMessage("");
    const response = await fetch("/api/cms/content", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(content) });
    const result = await response.json().catch(() => ({}));
    setSaving(false);
    if (!response.ok) { setMessage(result.error || "Save failed."); return; }
    setContent((current) => ({ ...current, updatedAt: result.updatedAt }));
    setMessage("Saved successfully.");
    router.refresh();
    setTimeout(() => setMessage(""), 2500);
  }

  async function logout() { await fetch("/api/auth/logout", { method: "POST" }); router.replace("/admin/login"); router.refresh(); }

  const tabs = [{ id: "overview", label: "Overview" }, { id: "identity", label: "Site identity" }, { id: "home", label: "Home" }, { id: "work", label: "Work" }, { id: "footer", label: "Footer" }, { id: "media", label: "Media" }];

  return (
    <div className="min-h-screen bg-[#0b0b0b] text-white">
      <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#0b0b0b]/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4">
          <div><p className="text-sm font-semibold tracking-[-0.03em]">Yazan CMS</p><p className="text-[0.65rem] uppercase tracking-[0.17em] text-white/30">Website manager</p></div>
          <div className="flex items-center gap-2"><a href="/" target="_blank" className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-white/70 transition hover:bg-white/[0.08]">View website ↗</a><button onClick={logout} className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-white/50 hover:text-white">Logout</button></div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav className="border-b border-white/[0.07] px-4 py-3 lg:min-h-[calc(100vh-61px)] lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
          <div className="flex gap-1 overflow-x-auto lg:flex-col">{tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-xl px-3.5 py-3 text-left text-sm font-semibold transition ${tab === item.id ? "bg-white text-black" : "text-white/45 hover:bg-white/[0.05] hover:text-white/80"}`}>{item.label}</button>)}</div>
        </nav>

        <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-[1240px]">
            {tab === "overview" ? (
              <div className="space-y-5">
                <div className="mb-8"><p className="text-xs font-semibold uppercase tracking-[0.2em] text-white/30">Dashboard</p><h1 className="mt-2 text-4xl font-semibold tracking-[-0.055em] sm:text-5xl">Manage the whole portfolio.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-white/42">Everything important is editable here: home text, category cards, cover images and unlimited 1/2/3-image gallery sections.</p></div>
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[["Categories", stats.categories],["Published", stats.published],["Gallery sections", stats.sections],["Gallery images", stats.images]].map(([label, value]) => <div key={label} className="rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5"><p className="text-xs uppercase tracking-[0.14em] text-white/35">{label}</p><p className="mt-5 text-4xl font-semibold tracking-[-0.05em]">{value}</p></div>)}</div>
                <Panel title="Quick start"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><button onClick={() => setTab("identity")} className="rounded-xl border border-white/[0.08] bg-black/15 p-5 text-left transition hover:bg-white/[0.05]"><p className="font-semibold">Change site logo</p><p className="mt-2 text-sm leading-6 text-white/38">Update the website and browser identity from one upload.</p></button><button onClick={() => setTab("work")} className="rounded-xl border border-white/[0.08] bg-black/15 p-5 text-left transition hover:bg-white/[0.05]"><p className="font-semibold">Edit Work categories</p><p className="mt-2 text-sm leading-6 text-white/38">Cars, Editorial, Documentary, Film and People.</p></button><button onClick={() => setTab("home")} className="rounded-xl border border-white/[0.08] bg-black/15 p-5 text-left transition hover:bg-white/[0.05]"><p className="font-semibold">Edit homepage</p><p className="mt-2 text-sm leading-6 text-white/38">Hero, About, exhibitions, studies, book and contact.</p></button><button onClick={() => setTab("media")} className="rounded-xl border border-white/[0.08] bg-black/15 p-5 text-left transition hover:bg-white/[0.05]"><p className="font-semibold">Upload images</p><p className="mt-2 text-sm leading-6 text-white/38">Keep reusable photography files in the media library.</p></button></div></Panel>
              </div>
            ) : null}
            {tab === "identity" ? <SiteIdentityEditor content={content} setContent={setContent} /> : null}
            {tab === "home" ? <HomeEditor content={content} setContent={setContent} /> : null}
            {tab === "work" ? <WorkEditor content={content} setContent={setContent} /> : null}
            {tab === "footer" ? <FooterEditor content={content} setContent={setContent} /> : null}
            {tab === "media" ? <MediaLibrary /> : null}
          </div>
        </main>
      </div>

      <div className="fixed bottom-4 left-1/2 z-[80] flex -translate-x-1/2 items-center gap-3 rounded-2xl border border-white/10 bg-[#171717]/95 p-2 pl-4 shadow-2xl backdrop-blur-xl">
        <span className={`max-w-[40vw] truncate text-xs ${message.includes("success") ? "text-emerald-300" : message ? "text-red-300" : "text-white/35"}`}>{message || "Changes are local until you save."}</span>
        <button onClick={save} disabled={saving} className="rounded-xl bg-white px-5 py-2.5 text-xs font-bold text-black transition hover:bg-white/90 disabled:opacity-50">{saving ? "Saving…" : "Save changes"}</button>
      </div>
    </div>
  );
}
