import type { Metadata } from 'next';
import { CONTAINER, Eyebrow } from '@/features/lab/components/StateViews';
import StateLab from './StateLab';

export const metadata: Metadata = {
  title: 'State lab',
  description: 'Redux Toolkit and Axios compared with the other state tools used in FurnitureOps.',
};

const COMPARISON: Array<[string, string, string, string]> = [
  ['Local state', '`useState` / `useReducer`', 'Form inputs, open/closed toggles, values only one component needs', 'Studio form, collection search box'],
  ['Global client state', 'Context API', 'Rarely changing values read everywhere', 'Light/dark theme'],
  ['Global client state', 'Zustand', 'Small shared stores without boilerplate', 'Moodboard, currency'],
  ['Global client state', 'Redux Toolkit', 'Larger shared state with many actions, strict data flow and dev tooling', 'This quote builder'],
  ['Server state', 'TanStack Query', 'Data owned by the server: caching, background refresh, retries', 'Collection, shop, dashboard'],
];

export default function StatePage() {
  return (
    <main className={`${CONTAINER} pt-12`}>
      <header className="max-w-2xl">
        <Eyebrow>State lab</Eyebrow>
        <h1 className="mt-2 text-[3.2rem] leading-none sm:text-[4.2rem]">Redux Toolkit &amp; Axios</h1>
        <p className="mt-4 text-lab-muted">
          A quote builder run by a Redux Toolkit slice. The catalogue is fetched by an async thunk through a configured Axios
          instance; totals come from memoised selectors; the panel on the right shows every action as it flows through the store.
        </p>
      </header>

      <div className="mt-10">
        <StateLab />
      </div>

      <section className="mt-16">
        <h2 className="text-[2.4rem] leading-none">Choosing a state tool</h2>
        <p className="mt-2 max-w-2xl text-sm text-lab-muted">The same app uses each kind of state where it fits best.</p>
        <div className="mt-6 overflow-x-auto rounded-[24px] bg-lab-surface">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="sr-only">When to use local, global and server state</caption>
            <thead>
              <tr className="border-b border-lab-line text-left text-[11px] uppercase tracking-[0.14em] text-lab-muted">
                <th scope="col" className="px-5 py-3 font-semibold">Kind</th>
                <th scope="col" className="px-3 py-3 font-semibold">Tool</th>
                <th scope="col" className="px-3 py-3 font-semibold">Use it for</th>
                <th scope="col" className="px-5 py-3 font-semibold">In FurnitureOps</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-lab-line">
              {COMPARISON.map(([kind, tool, use, where]) => (
                <tr key={tool}>
                  <td className="px-5 py-3 font-semibold">{kind}</td>
                  <td className="px-3 py-3 font-mono text-xs">{tool.replace(/`/g, '')}</td>
                  <td className="px-3 py-3 text-lab-muted">{use}</td>
                  <td className="px-5 py-3">{where}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
