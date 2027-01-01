export const manifest = (() => {
function __memo(fn) {
	let value;
	return () => value ??= (value = fn());
}

return {
	appDir: "_app",
	appPath: "_app",
	assets: new Set(["apple-touch-icon.png","favicon.png","icon-192.png","icon-512.png","icon-maskable-192.png","icon-maskable-512.png","manifest.webmanifest","pwa-service-worker.js","splash.webp"]),
	mimeTypes: {".png":"image/png",".webmanifest":"application/manifest+json",".js":"text/javascript",".webp":"image/webp"},
	_: {
		client: {start:"_app/immutable/entry/start.Di1HhOyp.js",app:"_app/immutable/entry/app.BYcxNBcH.js",imports:["_app/immutable/entry/start.Di1HhOyp.js","_app/immutable/chunks/B8ikiGKg.js","_app/immutable/chunks/ED9XvYFo.js","_app/immutable/chunks/fJgp3PFe.js","_app/immutable/entry/app.BYcxNBcH.js","_app/immutable/chunks/ED9XvYFo.js","_app/immutable/chunks/CR-7WxTP.js","_app/immutable/chunks/DI1X1Rby.js","_app/immutable/chunks/DQPIx_wX.js","_app/immutable/chunks/DBZWSmno.js"],stylesheets:[],fonts:[],uses_env_dynamic_public:false},
		nodes: [
			__memo(() => import('./nodes/0.js')),
			__memo(() => import('./nodes/1.js')),
			__memo(() => import('./nodes/2.js')),
			__memo(() => import('./nodes/3.js')),
			__memo(() => import('./nodes/4.js')),
			__memo(() => import('./nodes/5.js')),
			__memo(() => import('./nodes/6.js')),
			__memo(() => import('./nodes/7.js'))
		],
		remotes: {
			
		},
		routes: [
			{
				id: "/",
				pattern: /^\/$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 2 },
				endpoint: null
			},
			{
				id: "/gallery",
				pattern: /^\/gallery\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 3 },
				endpoint: null
			},
			{
				id: "/shield",
				pattern: /^\/shield\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 4 },
				endpoint: null
			},
			{
				id: "/slideshow",
				pattern: /^\/slideshow\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 5 },
				endpoint: null
			},
			{
				id: "/videos",
				pattern: /^\/videos\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 6 },
				endpoint: null
			},
			{
				id: "/wall",
				pattern: /^\/wall\/?$/,
				params: [],
				page: { layouts: [0,], errors: [1,], leaf: 7 },
				endpoint: null
			}
		],
		prerendered_routes: new Set([]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();
