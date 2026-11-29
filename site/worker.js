// Runs for paths with no exact static file: the PostHog reverse proxy (was the /relay rewrites in
// vercel.json) and Vercel's URL handling.
const RELAY = [
	['/relay/static/', 'https://us-assets.i.posthog.com/static/'],
	['/relay/array/', 'https://us-assets.i.posthog.com/array/'],
	['/relay/', 'https://us.i.posthog.com/'],
];

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		// www.telestrator.tv sends visitors to telestrator.tv (308), as Vercel's domain setting did.
		if (url.hostname === 'www.telestrator.tv') {
			url.hostname = 'telestrator.tv';
			return Response.redirect(url.toString(), 308);
		}
		const route = RELAY.find(([prefix]) => url.pathname.startsWith(prefix));
		if (route) {
			const target = route[1] + url.pathname.slice(route[0].length) + url.search;
			const headers = new Headers(request.headers);
			const ip = request.headers.get('CF-Connecting-IP');
			if (ip) headers.set('X-Forwarded-For', ip);
			return fetch(target, { method: request.method, headers, body: request.body, redirect: 'manual' });
		}
		// Vercel serves "/" as index.html and a file with one trailing slash (/og.png/) as the file.
		if (url.pathname === '/') return env.ASSETS.fetch(new Request(new URL('/index.html', url), request));
		if (url.pathname.endsWith('/') && !url.pathname.endsWith('//')) {
			const file = await env.ASSETS.fetch(new Request(new URL(url.pathname.slice(0, -1) + url.search, url), request));
			if (file.ok) return file;
		}
		return new Response('Not Found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } });
	},
};
