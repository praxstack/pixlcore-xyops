// xyOps Documentation Search Tests
// Copyright (c) 2019 - 2026 PixlCore LLC
// Released under the BSD 3-Clause License.
// See the LICENSE.md file in this repository.

const assert = require('node:assert/strict');
const marked = require('marked');

exports.tests = [
	
	async function test_api_docs_search_escapes_display_query(test) {
		// Exercise both routes through the real server. Echoed queries must stay
		// literal text even when rendered as Markdown with HTML enabled.
		const get = async (api, query) => {
			const prefix = (api == 'get_doc') ? '?doc=search&' : '?';
			const anchor = encodeURIComponent(encodeURIComponent(query));
			const { data } = await this.request.get(this.api_url + '/app/' + api + '/v1' + prefix + 'anchor=' + anchor);
			return JSON.parse(data.toString());
		};
		
		for (const api of ['get_doc', 'search_docs']) {
			for (const payload of [
				'[a](x"style="animation-name:loading"onanimationstart="void(0)")',
				'[a](javascript:alert(1))',
				'https://example.invalid/"onmouseover="void(0)',
				'`**[example](test)**` café 日本語 😀 & &#91;example&#93;'
			]) {
				const query = 'XY_DOCS_DISPLAY_TEST ' + payload;
				const result = await get(api, query);
				assert.equal(result.code, 0);
				assert.match(result.text, /No results found/);
				const display = result.text.match(/&ldquo;([\s\S]*?)&rdquo;/)[1];
				assert.equal(display.replace(/&#(\d+);/g, (match, code) => String.fromCodePoint(Number(code))), query, 'display preserves the original characters');
				
				// Catch any link or image token before a custom renderer could turn it into HTML.
				const renderer = new marked.Renderer();
				renderer.link = renderer.image = function() { assert.fail('search query became active Markdown'); };
				const html = marked.parse(result.text, { sanitize: false, renderer });
				assert.doesNotMatch(html, /<(?:a|img|script)\b/i);
			}
		}
		
		// Underscores must still participate in matching, and searching remains case-insensitive.
		const lower = await get('search_docs', 'run_event');
		const upper = await get('search_docs', 'RUN_EVENT');
		assert.equal(lower.code, 0);
		assert.equal(upper.code, 0);
		assert.match(lower.text, /&ldquo;run&#95;event&rdquo;/);
		assert.match(lower.text, /\]\([^\n)]+\.md(?:#[^\n)]*)?\)/);
		assert.equal(lower.text.replace(/&ldquo;.*?&rdquo;/, ''), upper.text.replace(/&ldquo;.*?&rdquo;/, ''), 'case-insensitive results are unchanged');
	}
	
];
