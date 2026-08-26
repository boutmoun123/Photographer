import CategoryGrid from "@/components/CategoryGrid";
import Footer from "@/components/Footer";
import WorkHeader from "@/components/WorkHeader";
import { readContent } from "@/lib/cmsData";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Work | Yazan Hamarneh",
  description: "Selected photography work by Yazan Hamarneh."
};

export default async function WorkPage() {
  const content = await readContent();
  const categories = (content.categories || []).filter((category) => category.published !== false);

  return (
    <>
      <main className="min-h-screen bg-[var(--background)] px-4 py-6 text-[var(--foreground)] sm:px-6 sm:py-8 lg:px-10">
        <div className="page-shell space-y-10 sm:space-y-12 lg:space-y-16">
          <WorkHeader settings={content.site} />
          <CategoryGrid categories={categories} heading={content.site?.work?.heading || "WORK"} />
        </div>
      </main>
      <Footer settings={content.site} />
    </>
  );
}
