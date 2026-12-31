import { useLocation, useNavigate } from 'react-router';

export interface BuySheetState {
  isOpen: boolean;
  /** Back from paying: which purchase to wait for. */
  purchaseId: string | null;
  open: () => void;
  close: () => void;
}

/** Stays where it is, without loading the guide again. */
const SAME_PAGE = { preventScrollReset: true, defaultShouldRevalidate: false };

/**
 * The address says whether the sheet is open: `?buy=1`, also after signing in, or `?purchase=<id>`
 * after paying. So "back" closes it on a phone.
 */
export function useBuySheet(): BuySheetState {
  const search = new URLSearchParams(useLocation().search);
  const navigate = useNavigate();
  const purchaseId = search.get('purchase');

  return {
    isOpen: search.has('buy') || purchaseId !== null,
    purchaseId,
    open: () => void navigate('?buy=1', SAME_PAGE),
    close: () => void navigate('?', { ...SAME_PAGE, replace: true }),
  };
}
