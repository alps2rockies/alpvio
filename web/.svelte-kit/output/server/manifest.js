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
			__memo(() => import('./nodes/1.js'))
		],
		remotes: {
			
		},
		routes: [
			
		],
		prerendered_routes: new Set(["/","/gallery","/shield","/slideshow","/videos","/wall"]),
		matchers: async () => {
			
			return {  };
		},
		server_assets: {}
	}
}
})();
