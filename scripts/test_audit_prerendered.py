import tempfile
import unittest
from pathlib import Path
import importlib.util

spec = importlib.util.spec_from_file_location("audit_prerendered", Path(__file__).with_name("audit-prerendered.py"))
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)
audit, ORIGIN = module.audit, module.ORIGIN


class LinkEvidenceTests(unittest.TestCase):
    def test_distinct_incoming_pages_ignore_self_nofollow_and_external_links(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            ns = 'http://www.sitemaps.org/schemas/sitemap/0.9'
            (root/'sitemap.xml').write_text(f'<sitemapindex xmlns="{ns}"><sitemap><loc>{ORIGIN}/sitemap-tools.xml</loc></sitemap></sitemapindex>')
            paths = ['/', '/target', '/orphan', '/nofollow-page']
            (root/'sitemap-tools.xml').write_text(f'<urlset xmlns="{ns}">'+''.join(f'<url><loc>{ORIGIN}{p}</loc></url>' for p in paths)+'</urlset>')
            def page(path, body, robots='index,follow', canonical=None, forwards=False):
                file = root/path.lstrip('/')/'index.html'; file.parent.mkdir(parents=True, exist_ok=True)
                file.write_text(f'<title>{path}</title><meta name="description" content="{path}"><link rel="canonical" href="{canonical or ORIGIN+path}"><meta name="robots" content="{robots}">'+('<meta http-equiv="refresh" content="0;url=/target">' if forwards else '')+f'<h1>{path}</h1>{body}')
            page('/', '<a href="/target">One</a><a href="/target?tracking=private">Two</a><a rel="nofollow" href="/orphan">No follow</a><a href="https://elsewhere.test/orphan">External</a><a href="/old">Forward</a><a href="/alternate">Canonical only</a><a href="/missing?token=private">Missing</a>')
            page('/target', '<a href="/target#heading">Self</a>')
            page('/orphan', '')
            page('/nofollow-page', '<a href="/orphan">No follow page</a>', robots='index, nofollow')
            page('/old', '', canonical=ORIGIN+'/target', forwards=True)
            page('/alternate', '', canonical=ORIGIN+'/target')
            result = audit(root)
            coverage = {r['path']: r for r in result['linkCoverage']}
            self.assertEqual(coverage['/target']['incomingPages'], 1)
            self.assertEqual(coverage['/orphan']['incomingPages'], 0)
            self.assertEqual(coverage['/target']['outgoingPages'], 0)
            self.assertEqual(coverage['/']['forwardingLinks'], 1)
            self.assertEqual(coverage['/']['unverifiedLinks'], 1)
            self.assertEqual(result['counts']['redirect_link'], 1)
            self.assertNotIn('token=private', str(result))
            self.assertEqual(result['counts']['orphan'], 2)


if __name__ == '__main__':
    unittest.main()