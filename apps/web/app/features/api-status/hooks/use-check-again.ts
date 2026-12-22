import { useRevalidator } from 'react-router';

/** Runs the page's loaders again (in the browser: its clientLoader). */
export function useCheckAgain(): { checking: boolean; checkAgain: () => void } {
  const revalidator = useRevalidator();

  return {
    checking: revalidator.state === 'loading',
    checkAgain: () => {
      void revalidator.revalidate();
    },
  };
}
