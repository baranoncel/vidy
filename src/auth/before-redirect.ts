/**
 * Work a page must save before sign-in leaves it (Google sign-in is a full
 * redirect). Each registered saver runs, and is awaited, just before the
 * redirect; the page restores what it saved when the visitor comes back.
 */
type Saver = () => void | Promise<void>;

const savers = new Set<Saver>();

export function onBeforeAuthRedirect(save: Saver): () => void {
  savers.add(save);
  return () => {
    savers.delete(save);
  };
}

/** Runs every saver; a saver that fails never blocks the sign-in. */
export async function saveBeforeAuthRedirect(): Promise<void> {
  await Promise.all(
    [...savers].map(async (save) => {
      try {
        await save();
      } catch {
        // Losing a draft is better than blocking sign-in.
      }
    }),
  );
}
