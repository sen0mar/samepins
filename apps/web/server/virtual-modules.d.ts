// The app's server build, provided by React Router's Vite plugin.
declare module 'virtual:react-router/server-build' {
  import type { ServerBuild } from 'react-router';

  const build: ServerBuild;

  export = build;
}
