const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const frontend = path.resolve(__dirname, '..');
const prototype = path.resolve(frontend, '../prototype');
const mode = process.argv[3] || 'dev';
const port = Number(process.argv[2] ?? 0);

if (!['dev', 'prod'].includes(mode) || !Number.isInteger(port) || port < 0 || port > 65535) {
	throw new Error('Usage: node preview/checkup.cjs [port] [dev|prod]');
}

const build = path.resolve(frontend, '../builds', mode);
const types = {
	'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
	'.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon',
	'.gif': 'image/gif', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
	'.woff': 'font/woff', '.woff2': 'font/woff2',
};

// На сайте шрифты Gilroy и Fontello и глобальные стили подключает общий бандл index
// (style/layout/base.scss, block/common/*). Предпросмотр подключает собранный index.css,
// как на живом сайте; ?site=0 — без него (только стили чек-апа и шрифты).
const siteFonts = [['Gilroy', 'GilroyRegular', 400], ['Gilroy', 'GilroyMedium', 500], ['Gilroy', 'GilroySemiBold', 600], ['Fontello', 'fontello', 400]]
	.map(([family, file, weight]) => `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;font-display:swap;src:url("/font/${file}.woff2") format("woff2")}`)
	.join('');

function page(withSite = true) {
	const manifest = JSON.parse(fs.readFileSync(path.join(frontend, 'assets', mode + '.json'), 'utf8'));
	const entry = manifest.checkup;
	const site = withSite && manifest.index?.css ? `<link rel="stylesheet" href="${manifest.index.css}">` : '';
	if (!entry?.js || !entry.css) throw new Error('Run yarn build-' + mode + ' first.');
	const body = '<div data-checkup=\'{"demo":true,"offerUrl":"#offer"}\'></div>';
	let header = '', footer = '', shellHead = '', shellScript = '';
	if (fs.existsSync(path.join(prototype, 'checkup-quiz-v5.html'))) {
		const reference = fs.readFileSync(path.join(prototype, 'checkup-quiz-v5.html'), 'utf8');
		header = reference.match(/<div class="ss" id="siteHeader">[\s\S]*?<\/header>\s*<\/div>/)?.[0] || '';
		footer = reference.match(/<div class="ss" id="siteFooter">[\s\S]*?<\/footer>\s*<\/div>/)?.[0] || '';
		const shellStyle = reference.match(/\/\* v4: шапка сайта[\s\S]*?(?=body\.s1)/)?.[0] || '';
		const brandStyle = reference.match(/\/\* шапка: логотип МАРС[\s\S]*?(?=<\/style>)/)?.[0] || '';
		// Шапка и подвал прототипа живут в теневом DOM: глобальные стили сайта (index.css) их не задевают,
		// а чек-ап при этом получает index.css как на живом сайте.
		const shadow = markup => `<div class="ss-host"><template shadowrootmode="open">`
			+ `<link rel="stylesheet" href="/site-shell/site-shell.shadow.css">`
			+ `<style>:host{all:initial;display:block;width:100%;flex:none}${shellStyle}${brandStyle}</style>`
			+ `${markup}</template></div>`;
		header = shadow(header);
		footer = shadow(footer);
		shellHead = '<link rel="stylesheet" href="/site-shell/site-shell.page.css">';
		shellScript = '<script src="/site-shell/site-shell.js" defer></script>';
	}

	return `<!doctype html>
<html lang="ru">
<head>
	<meta charset="utf-8">
	<meta name="viewport" content="width=device-width, initial-scale=1">
	<title>Конструктор чек-апа на Vue</title>
	<style>body{margin:0;overflow-x:clip}${site ? '' : siteFonts}</style>
	${site}
	${shellHead}
	<link rel="stylesheet" href="${entry.css}">
	<script src="${entry.js}" defer></script>
	${shellScript}
</head>
<body>${header}<main>${body}</main>${footer}</body>
</html>`;
}

// site-shell.css делится на две части: @font-face и правила для body остаются на странице
// (в теневом DOM они не работают), остальное подключается внутри теневых корней шапки и подвала.
function shellCss(part) {
	const postcss = require('postcss');
	const tree = postcss.parse(fs.readFileSync(path.join(prototype, 'site-shell', 'site-shell.css'), 'utf8'));
	const page = postcss.root();
	tree.each(node => {
		const forPage = (node.type === 'atrule' && node.name === 'font-face') || (node.type === 'rule' && /^body/.test(node.selector));
		if (forPage) page.append(node.clone());
		if (forPage === (part === 'shadow')) node.remove();
	});
	return (part === 'shadow' ? tree : page).toString();
}

// site-shell.js ищет шапку и подвал в document; в предпросмотре они внутри теневых корней.
function shellScriptSource() {
	const source = fs.readFileSync(path.join(prototype, 'site-shell', 'site-shell.js'), 'utf8');
	const hosts = "const shellRoots = [...document.querySelectorAll('.ss-host')].map(host => host.shadowRoot);\n";
	return source
		.replace("(() => {", "(() => {\n  " + hosts)
		.replace("$('#siteHeader .b-header')", "$('#siteHeader .b-header', shellRoots[0])")
		.replace("$('#siteFooter')", "$('#siteFooter', shellRoots[1])");
}

function sendFile(response, root, relative) {
	const filename = path.resolve(root, relative);
	if (!filename.startsWith(root + path.sep) || !types[path.extname(filename)]) {
		response.writeHead(404).end();
		return;
	}
	const stream = fs.createReadStream(filename);
	stream.once('error', () => response.writeHead(404).end());
	stream.once('open', () => {
		response.writeHead(200, { 'Content-Type': types[path.extname(filename)] });
		stream.pipe(response);
	});
}

const server = http.createServer((request, response) => {
	try {
		const url = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
		if (url === '/' || url === '/checkup') {
			const html = page(new URL(request.url, 'http://localhost').searchParams.get('site') !== '0');
			response.writeHead(200, { 'Content-Type': types['.html'] }).end(html);
			return;
		}
		const buildPrefix = '/local/templates/olymp/builds/' + mode + '/';
		if (url.startsWith(buildPrefix)) sendFile(response, build, url.slice(buildPrefix.length));
		else if (url === '/site-shell/site-shell.shadow.css' || url === '/site-shell/site-shell.page.css') {
			response.writeHead(200, { 'Content-Type': types['.css'] }).end(shellCss(url.includes('shadow') ? 'shadow' : 'page'));
		} else if (url === '/site-shell/site-shell.js') {
			response.writeHead(200, { 'Content-Type': types['.js'] }).end(shellScriptSource());
		} else if (/^\/(site-shell|logo|img)\//.test(url)) sendFile(response, prototype, url.slice(1));
		else if (url.startsWith('/font/')) sendFile(response, path.join(frontend, 'font'), url.slice(6));
		else response.writeHead(404).end();
	} catch (error) {
		console.error(error.message);
		response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Run yarn build-' + mode + ' and reload.');
	}
});

server.listen(port, '127.0.0.1', () => {
	console.log('Check-up preview at http://127.0.0.1:' + server.address().port + '/checkup');
});
