import type { ReactNode } from 'react';
import { I18nContext } from '@/i18n/context';
import { idMessages } from '@/i18n/id';

/**
 * Provides primary Indonesian UI copy while allowing future locales without rewriting components.
 */
export function I18nProvider({ children }: { children: ReactNode }) {
  return (
    <I18nContext.Provider value={{ locale: 'id', messages: idMessages }}>
      {children}
    </I18nContext.Provider>
  );
}
