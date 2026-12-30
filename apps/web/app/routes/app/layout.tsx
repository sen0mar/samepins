import { Outlet } from 'react-router';
import { checkLanguage } from '~/lib/i18n';
import type { Route } from './+types/layout';

export const loader = checkLanguage;

export function clientLoader({ params }: Route.ClientLoaderArgs): Promise<null> {
  return Promise.resolve(checkLanguage({ params }));
}

export default function AppLayout() {
  return <Outlet />;
}
