import { notFound, redirect } from "next/navigation";

import { requireUser } from "@/lib/auth";
import { getRecipe } from "@/lib/cooking-data";

import { RecipeDetail } from "./_components/recipe-detail";

export async function generateMetadata({
  params,
}: PageProps<"/skills/cooking/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  const recipe = await getRecipe(user, id);
  return { title: recipe?.title ?? "Recipe" };
}

export default async function RecipePage({
  params,
}: PageProps<"/skills/cooking/[id]">) {
  const { id } = await params;
  const user = await requireUser();
  if (!user.skillCookingEnabled) redirect("/skills");
  const recipe = await getRecipe(user, id);
  if (!recipe) notFound();

  return (
    <div className="mx-auto w-full max-w-4xl px-5 py-8 md:px-8 md:py-12">
      <RecipeDetail recipe={recipe} />
    </div>
  );
}
