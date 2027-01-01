// @ts-nocheck
import { openScreen } from '$lib/openScreen';
import type { PageLoad } from './$types';

export const load = ({ url }: Parameters<PageLoad>[0]) => openScreen(url);
