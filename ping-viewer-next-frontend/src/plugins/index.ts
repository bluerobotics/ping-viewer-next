/**
 * plugins/index.ts
 *
 * Automatically included in `./src/main.ts`
 */

import type { App } from 'vue';
import router from '@/router';
// Plugins
import vuetify from './vuetify';

export function registerPlugins(app: App): void {
  app.use(vuetify).use(router);
}
