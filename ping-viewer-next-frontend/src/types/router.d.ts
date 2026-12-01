/**
 * The unplugin-vue-router and vite-plugin-vue-layouts-next virtual modules are generated during
 * the build, so they are declared here for the typechecker.
 */
declare module 'virtual:generated-layouts' {
  import type { RouteRecordRaw } from 'vue-router';

  export function setupLayouts(routes: RouteRecordRaw[]): RouteRecordRaw[];
}

declare module 'vue-router/auto' {
  export * from 'vue-router';
}

declare module 'vue-router/auto-routes' {
  import type { RouteRecordRaw } from 'vue-router';

  export const routes: RouteRecordRaw[];
}
