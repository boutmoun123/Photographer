import { notFound } from "next/navigation";
import CategoryGallery from "@/components/CategoryGallery";
import Footer from "@/components/Footer";
import WorkHeader from "@/components/WorkHeader";
import { readContent } from "@/lib/cmsData";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const content = await readContent();
  const category = (content.categories || []).find((item) => item.slug === slug && item.published !== false);
  if (!category) return { title: "Work | Yazan Hamarneh" };
  return {
    title: `${category.name} | Yazan Hamarneh`,
    description: category.description || `${category.name} photography by Yazan Hamarneh.`
  };
}

export default async function WorkCategoryPage({ params }) {
  const { slug } = await params;
  const content = await readContent();
  const category = (content.categories || []).find((item) => item.slug === slug && item.published !== false);
  if (!category) notFound();

  return (
    <>
      <main className="min-h-screen bg-[var(--background)] px-4 py-6 text-[var(--foreground)] sm:px-6 sm:py-8 lg:px-10">
        <div className="page-shell space-y-10 sm:space-y-12 lg:space-y-16">
          <WorkHeader settings={content.site} />
          <CategoryGallery category={category} />
        </div>
      </main>
      <Footer settings={content.site} />
    </>
  );
}
