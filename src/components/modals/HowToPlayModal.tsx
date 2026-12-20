import { ModalShell } from './ModalShell';
import { useUiStore } from '../../store/useUiStore';

const BASE = 'flex h-10 w-10 items-center justify-center rounded-md border-2 text-lg font-extrabold uppercase';

function Example({ word, marks }: { word: string; marks: ('c' | 'p' | 'a' | '-')[] }) {
  return (
    <div className="flex gap-1" aria-label={`Example guess ${word}`}>
      {word.split('').map((l, i) => {
        const m = marks[i];
        const cls =
          m === 'c'
            ? 'bg-correct border-correct text-white'
            : m === 'p'
              ? 'bg-present border-present text-white'
              : m === 'a'
                ? 'bg-absent border-absent text-white'
                : 'border-slate-400 dark:border-slate-500';
        return (
          <span key={i} className={`${BASE} ${cls}`}>
            {l}
          </span>
        );
      })}
    </div>
  );
}

export function HowToPlayModal() {
  const closeModal = useUiStore((s) => s.closeModal);

  return (
    <ModalShell title="How to play" onClose={closeModal}>
      <div className="space-y-4 text-sm leading-relaxed">
        <p>
          Guess the <strong>secret 5-letter word</strong> in <strong>6 tries</strong>. Everyone in the world gets the
          same word each day, and it changes at <strong>00:00 UTC</strong>.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Each guess must be a valid word. Hit Enter to submit.</li>
          <li>After each guess the tiles flip to show how close you were.</li>
          <li>Your solve timer starts on your first letter and pauses when you leave the tab.</li>
        </ul>

        <div>
          <h3 className="mb-2 font-extrabold">Examples</h3>
          <div className="space-y-3">
            <div>
              <Example word="crane" marks={['c', '-', '-', '-', '-']} />
              <p className="mt-1">
                <strong>C</strong> is in the word and in the correct spot.
              </p>
            </div>
            <div>
              <Example word="piano" marks={['-', 'p', '-', '-', '-']} />
              <p className="mt-1">
                <strong>I</strong> is in the word but in the wrong spot.
              </p>
            </div>
            <div>
              <Example word="vague" marks={['-', '-', '-', 'a', '-']} />
              <p className="mt-1">
                <strong>U</strong> is not in the word in any spot.
              </p>
            </div>
          </div>
          <p className="mt-3 text-slate-600 dark:text-slate-400">
            Repeated letters are handled exactly: a yellow only appears while the word still has an unmatched copy
            of that letter.
          </p>
        </div>

        <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-500/10">
          <h3 className="font-extrabold">Bonus hint: scrambled letters</h3>
          <p className="mt-1">
            Stuck? Tap <strong>Hint</strong> to reveal the answer’s letters in scrambled order. It’s optional — but
            your score card and the leaderboard will show <em>Used Hint</em> instead of <em>No Hint</em>.
          </p>
        </div>

        <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
          <h3 className="font-extrabold">Leaderboard order</h3>
          <p className="mt-1">
            Solved beats failed → fewer guesses → faster time → no hint beats hint.
          </p>
        </div>

        <p className="text-slate-600 dark:text-slate-400">
          Prefer different colours? Turn on <strong>Colorblind / High-Contrast Mode</strong> in Settings for
          orange &amp; blue tiles.
        </p>
      </div>
    </ModalShell>
  );
}
