import { AppLayout } from '../components/Layout';
import { useCards } from '../cards/data';
import { APP_NAME, SOURCE_URL } from '../config';

// Licence and credits. The app is released under GPL-3.0 because its card data comes from
// a GPL-3.0 repository and the web app sends that data to whoever loads it (SPEC).

export default function About() {
  const file = useCards();
  const src = file?.source;
  return (
    <AppLayout title="About">
      <div className="h-full overflow-y-auto overscroll-contain px-4 py-3">
        <div className="mx-auto flex max-w-2xl select-text flex-col gap-3 text-sm leading-relaxed">
          <section>
            <h2 className="label-caps mb-1">Licence and source</h2>
            <p>
              {APP_NAME} is free software under the GNU General Public License, version 3. Its source code, with the licence, is at{' '}
              <a className="font-medium text-accent underline underline-offset-2" href={SOURCE_URL} target="_blank" rel="noreferrer">
                {SOURCE_URL.replace('https://', '')}
              </a>
              .
            </p>
          </section>
          <section>
            <h2 className="label-caps mb-1">Card data</h2>
            <p>
              Card names, costs, tags, requirements, victory points, rules text and effect layouts come from the{' '}
              <a className="font-medium text-accent underline underline-offset-2" href="https://github.com/terraforming-mars/terraforming-mars" target="_blank" rel="noreferrer">
                terraforming-mars
              </a>{' '}
              project (GPL-3.0)
              {src && (
                <>
                  , version <span className="font-mono text-xs">{src.commit.slice(0, 7)}</span> of {new Date(src.commitDate).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
                </>
              )}
              . Only the card data is used. There is no card art and no flavor text, and the symbols are drawn by this app.
            </p>
          </section>
          <section>
            <h2 className="label-caps mb-1">Not affiliated</h2>
            <p>Terraforming Mars is a board game by FryxGames. This app is not affiliated with or endorsed by FryxGames, and the GPL gives no rights to FryxGames’ material.</p>
          </section>
          <section>
            <h2 className="label-caps mb-1">Fonts and icons</h2>
            <p>Norwester by Jamie Wilson and Archivo, both under the SIL Open Font License 1.1. Interface icons from Lucide (ISC licence).</p>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
