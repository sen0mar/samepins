interface LoaderArgs {
  params: { lang?: string; kind: string };
}

export const headers = () => ({ 'Cache-Control': 'not built yet' });

export const clientLoader: (args: LoaderArgs) => null = () => null;

export default function Legal() {
  return null;
}
