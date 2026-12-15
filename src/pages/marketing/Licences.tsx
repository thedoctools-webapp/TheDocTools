import { useQuery } from "@tanstack/react-query";
import MarketingPage from "@/components/marketing/MarketingPage";

interface ThirdPartyPackage {
  name: string;
  version: string;
  licence: string;
  source: string | null;
  text: string | null;
}

async function loadPackages(): Promise<ThirdPartyPackage[]> {
  const res = await fetch("/licences/third-party.json");
  if (!res.ok) throw new Error("The licence list could not be loaded.");
  return res.json();
}

export default function Licences() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["third-party-licences"],
    queryFn: loadPackages,
    staleTime: Infinity,
  });

  return (
    <MarketingPage
      title="Open-source Licences | DocTools"
      description="The open-source libraries DocTools ships, with each version, licence, licence text and source link."
      eyebrow="Legal"
      heading="Open-source licences"
      subheading="DocTools is built on the open-source libraries listed below."
    >
      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <h2>HEIC reader (LGPL-3.0)</h2>
        <p>
          The HEIC tools read photos with <strong>libheif-js</strong>, which contains <strong>libheif</strong> and{" "}
          <strong>libde265</strong>, both copyright struktur AG and released under the GNU Lesser General Public
          License, version 3. The library is used unmodified. It ships as a separate file that loads only when a HEIC
          tool is opened, so it can be replaced with another build of the same library.
        </p>
        <ul>
          <li>
            Licence texts: <a href="/licences/lgpl-3.0.txt">GNU LGPL version 3</a> and{" "}
            <a href="/licences/gpl-3.0.txt">GNU GPL version 3</a> (which the LGPL builds on)
          </li>
          <li>
            Source code:{" "}
            <a href="https://github.com/strukturag/libheif" rel="noopener noreferrer" target="_blank">libheif</a>,{" "}
            <a href="https://github.com/strukturag/libde265" rel="noopener noreferrer" target="_blank">libde265</a>,{" "}
            <a href="https://github.com/catdad-experiments/libheif-js" rel="noopener noreferrer" target="_blank">libheif-js</a>
          </li>
        </ul>
        <p>These licences cover software copyright only.</p>

        <h2>All libraries</h2>
        {isLoading && <p role="status">Loading the list...</p>}
        {isError && <p role="alert">The licence list could not be loaded. Reload the page to try again.</p>}
        {data && <p>{data.length} libraries. Open a row to read its licence text.</p>}
      </article>

      {data && (
        <ul className="mt-4 divide-y divide-border rounded-lg border border-border" data-testid="licence-list">
          {data.map((pkg) => (
            <li key={pkg.name}>
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="font-mono font-medium text-foreground break-all">{pkg.name}</span>
                  <span className="text-muted-foreground">{pkg.version}</span>
                  <span className="ml-auto rounded border border-border px-2 py-0.5 font-mono text-xs text-muted-foreground">
                    {pkg.licence}
                  </span>
                </summary>
                <div className="space-y-3 px-4 pb-4 text-sm">
                  {pkg.source && (
                    <p>
                      <a
                        href={pkg.source}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="break-all text-primary underline underline-offset-2"
                      >
                        {pkg.source}
                      </a>
                    </p>
                  )}
                  {pkg.text ? (
                    <pre className="max-h-80 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 font-mono text-xs text-muted-foreground">
                      {pkg.text}
                    </pre>
                  ) : (
                    <p className="text-muted-foreground">
                      This package ships no licence file. It is published under {pkg.licence}.
                    </p>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
      )}
    </MarketingPage>
  );
}
