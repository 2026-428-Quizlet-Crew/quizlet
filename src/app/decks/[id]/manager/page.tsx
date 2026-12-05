import QuizletPage from "@/components/QuizletPage";
import { CustomCardManagerPage } from "@/components/CustomCardManager";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Custom Card Manager",
};

const Page = async ({ params }: PageProps<"/decks/[id]/manager">) => {
  const { id } = await params;
  return <QuizletPage Component={CustomCardManagerPage} deckId={id} />;
};

export default Page;
