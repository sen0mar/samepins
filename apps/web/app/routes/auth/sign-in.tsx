interface MetaArgs {
  matches: object[];
  loaderData: { i18n: { auth: { title: string } } };
}

export const headers = () => ({ 'Cache-Control': 'not built yet' });

export const meta: (args: MetaArgs) => object[] = () => [];

export default function SignIn() {
  return null;
}
