
// this file is generated — do not edit it


declare module "svelte/elements" {
	export interface HTMLAttributes<T> {
		'data-sveltekit-keepfocus'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-noscroll'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-preload-code'?:
			| true
			| ''
			| 'eager'
			| 'viewport'
			| 'hover'
			| 'tap'
			| 'off'
			| undefined
			| null;
		'data-sveltekit-preload-data'?: true | '' | 'hover' | 'tap' | 'off' | undefined | null;
		'data-sveltekit-reload'?: true | '' | 'off' | undefined | null;
		'data-sveltekit-replacestate'?: true | '' | 'off' | undefined | null;
	}
}

export {};


declare module "$app/types" {
	type MatcherParam<M> = M extends (param : string) => param is (infer U extends string) ? U : string;

	export interface AppTypes {
		RouteId(): "/" | "/gallery" | "/shield" | "/slideshow" | "/videos" | "/wall";
		RouteParams(): {
			
		};
		LayoutParams(): {
			"/": Record<string, never>;
			"/gallery": Record<string, never>;
			"/shield": Record<string, never>;
			"/slideshow": Record<string, never>;
			"/videos": Record<string, never>;
			"/wall": Record<string, never>
		};
		Pathname(): "/" | "/gallery" | "/shield" | "/slideshow" | "/videos" | "/wall";
		ResolvedPathname(): `${"" | `/${string}`}${ReturnType<AppTypes['Pathname']>}`;
		Asset(): "/apple-touch-icon.png" | "/favicon.png" | "/icon-192.png" | "/icon-512.png" | "/icon-maskable-192.png" | "/icon-maskable-512.png" | "/manifest.webmanifest" | "/pwa-service-worker.js" | "/splash.webp" | string & {};
	}
}