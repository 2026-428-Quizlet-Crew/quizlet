import type { Metadata } from "next";
import QuizletPage from "@/components/QuizletPage";
import SandboxPreview from "./SandboxPreview";

export const metadata: Metadata = { title: "Custom card sandbox" };
export default function Page() {
  return <QuizletPage Component={SandboxPreview} />;
}
