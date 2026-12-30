import { createContext, useContext } from 'react';
import { idMessages, type Locale, type Messages } from '@/i18n/id';

export interface I18nContextValue {
  locale: Locale;
  messages: Messages;
}

export const I18nContext = createContext<I18nContextValue>({
  locale: 'id',
  messages: idMessages,
});

export function useTranslation() {
  return useContext(I18nContext);
}
