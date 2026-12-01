import type { Ref } from 'vue';
import { watch } from 'vue';

export interface MenuTransition {
  from: string | undefined;
  to: string[];
}

export interface MenuCoordinationOptions {
  allowTransitions?: MenuTransition[];
}

/**
 * Closes every menu but the one just opened, unless that opening is an allowed transition from the
 * menu that was open before it.
 */
export function useMenuCoordination(
  menus: Record<string, Ref<boolean>>,
  options: MenuCoordinationOptions = {}
): void {
  const { allowTransitions = [] } = options;

  for (const [currentMenu, currentRef] of Object.entries(menus)) {
    watch(currentRef, (newValue) => {
      if (newValue) {
        const lastOpenMenu = Object.entries(menus).find(
          ([, ref]) => ref.value && ref !== currentRef
        )?.[0];

        for (const [otherMenu, otherRef] of Object.entries(menus)) {
          if (otherMenu !== currentMenu) {
            const shouldAllowTransition = allowTransitions.some(
              (transition) =>
                transition.from === lastOpenMenu && transition.to.includes(currentMenu)
            );

            if (!shouldAllowTransition) {
              otherRef.value = false;
            }
          }
        }
      }
    });
  }
}
