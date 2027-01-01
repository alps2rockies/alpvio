import { openScreen } from '$lib/openScreen';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ url }) => openScreen(url);
