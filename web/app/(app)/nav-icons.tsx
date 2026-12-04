'use client';

import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faChartLine,
  faCircleCheck,
  faCircleQuestion,
  faCreditCard,
  faFileLines,
  faGauge,
  faHouse,
  faStore,
  faUser,
  faTags,
  faUserShield,
} from '@fortawesome/free-solid-svg-icons';

const ICONS = {
  dashboard: faGauge,
  confirm: faCircleCheck,
  prices: faTags,
  reports: faFileLines,
  competitors: faStore,
  rank: faChartLine,
  billing: faCreditCard,
  help: faCircleQuestion,
  admin: faUserShield,
  site: faHouse,
  profile: faUser,
} as const;

export type NavIconName = keyof typeof ICONS;

/** Small, fixed-width so the labels stay aligned. */
export function NavIcon({ name }: { name: NavIconName }) {
  return <FontAwesomeIcon icon={ICONS[name]} className="h-3.5 w-3.5" fixedWidth aria-hidden />;
}
