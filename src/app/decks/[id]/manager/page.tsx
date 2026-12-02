import QuizletPage from "@/components/QuizletPage";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Custom Card Manager",
};

const EmptyPage = () => null;

const Page = async ({ params }: PageProps<"/decks/[id]/manager">) => {
  await params;
  return <QuizletPage Component={EmptyPage} />;
};

export default Page;
