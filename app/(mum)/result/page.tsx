import { Suspense } from "react";
import ResultView from "@/components/mum/ResultView";

type ResultSearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ResultPage({
  searchParams,
}: PageProps<"/result">) {
  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center py-16">
          <p className="text-2xl text-teks/70">Memuatkan...</p>
        </div>
      }
    >
      <ResultContent searchParams={searchParams} />
    </Suspense>
  );
}

async function ResultContent({
  searchParams,
}: {
  searchParams: ResultSearchParams;
}) {
  const { id } = await searchParams;
  return <ResultView tempId={typeof id === "string" ? id : null} />;
}
