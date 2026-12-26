"""Read-only audit of the actual build output, not registry predictions."""
import argparse
import json
from collections import Counter, defaultdict
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
import xml.etree.ElementTree as ET

ORIGIN = "https://thedoctools.lovable.app"
class Page(HTMLParser):
    def __init__(self, source):
        super().__init__(convert_charrefs=True)
        self.titles=[]; self.descriptions=[]; self.canonicals=[]; self.robots=[]
        self.links=[]; self.h1=0; self.jsonld=[]; self.text=[]; self.current=None; self.buffer=[]; self.skip=0; self.forwards=False
        self.feed(source)
    def handle_starttag(self, tag, attrs):
        a=dict(attrs)
        if tag == 'title' or (tag == 'script' and a.get('type') == 'application/ld+json'):
            self.current=tag; self.buffer=[]
        if tag in ('script','style'): self.skip+=1
        if tag == 'h1': self.h1+=1
        if tag == 'a' and a.get('href'): self.links.append((a['href'], 'nofollow' in a.get('rel','').lower().split()))
        if tag == 'meta' and a.get('http-equiv','').lower() == 'refresh': self.forwards=True
        if tag == 'meta' and a.get('name') == 'description': self.descriptions.append(a.get('content',''))
        if tag == 'meta' and a.get('name') == 'robots': self.robots.append(a.get('content',''))
        if tag == 'link' and a.get('rel') == 'canonical': self.canonicals.append(a.get('href',''))
    def handle_endtag(self, tag):
        if tag == self.current:
            (self.titles if tag == 'title' else self.jsonld).append(''.join(self.buffer).strip())
            self.current=None; self.buffer=[]
        if tag in ('script','style'): self.skip=max(0,self.skip-1)
    def handle_data(self, text):
        if self.current: self.buffer.append(text)
        elif not self.skip and text.strip(): self.text.append(text.strip())

def audit(root):
    ns={'s':'http://www.sitemaps.org/schemas/sitemap/0.9'}
    files=[urlsplit(n.text).path.lstrip('/') for n in ET.parse(root/'sitemap.xml').findall('s:sitemap/s:loc',ns)]
    urls=[n.text for f in files for n in ET.parse(root/f).findall('s:url/s:loc',ns)]
    issues=[]; pages={}; incoming=defaultdict(set); links=0; coverage=[]; other_pages={}
    def issue(path,code,details,severity='P2'): issues.append(dict(path=path,code=code,details=details,severity=severity))
    for u,count in Counter(urls).items():
        if count>1: issue(urlsplit(u).path,'duplicate_sitemap',f'{count} entries')
    for u in urls:
        path=urlsplit(u).path
        file=root/path.lstrip('/')/'index.html'
        if not file.exists(): issue(path,'missing_html','Sitemap URL has no generated HTML','P1');continue
        p=Page(file.read_text());pages[path]=p
        if len(p.titles)!=1 or not p.titles[0]: issue(path,'title','Expected exactly one nonempty title')
        if len(p.descriptions)!=1 or not p.descriptions[0]: issue(path,'description','Expected exactly one nonempty description')
        if p.canonicals != [u]: issue(path,'canonical','Expected one self-canonical matching the sitemap','P1')
        if p.h1 != 1: issue(path,'h1',f'Found {p.h1} H1 headings')
        if any('noindex' in r.lower() for r in p.robots): issue(path,'noindex_sitemap','Noindex URL is in sitemap','P1')
        for block in p.jsonld:
            try:
                data=json.loads(block)
                entities=data if isinstance(data,list) else data.get('@graph',[data]) if isinstance(data,dict) else []
                for entity in entities:
                    if not isinstance(entity,dict): issue(path,'invalid_schema','Schema entity is not an object');continue
                    kind=entity.get('@type')
                    if kind in ('Article','BlogPosting'):
                        if not entity.get('headline'): issue(path,'article_headline','Article headline is missing')
                        if entity.get('mainEntityOfPage') != u: issue(path,'article_canonical','Article page reference does not match canonical')
                    if kind == 'BreadcrumbList':
                        items=entity.get('itemListElement',[])
                        if not items or [x.get('position') for x in items] != list(range(1,len(items)+1)): issue(path,'breadcrumb_positions','Breadcrumb positions are not consecutive')
                    if kind in ('Organization','WebSite','SoftwareApplication') and not entity.get('name'): issue(path,'schema_name','Schema name is missing')
            except ValueError: issue(path,'invalid_jsonld','JSON-LD does not parse')
        if len(' '.join(p.text))<300: issue(path,'short_content','Less than 300 visible text characters; editorial review, not a ranking score','P3')
    for label,field in [('title','titles'),('description','descriptions')]:
        groups=defaultdict(list)
        for path,p in pages.items():
            values=getattr(p,field)
            if len(values)==1: groups[values[0]].append(path)
        for value,paths in groups.items():
            if len(paths)>1:
                for path in paths: issue(path,'duplicate_'+label,'Shared by '+', '.join(x for x in paths if x!=path))
    for path,p in pages.items():
        outgoing=set(); unverified=0; forwarding=0
        page_nofollow=any('nofollow' in r.lower().replace(',', ' ').split() for r in p.robots)
        for href,link_nofollow in p.links:
            target=urlsplit(urljoin(ORIGIN+path,href))
            if target.scheme not in ('http','https') or target.netloc != urlsplit(ORIGIN).netloc: continue
            target_path=target.path.rstrip('/') or '/';links+=1
            if target_path != path:
                outgoing.add(target_path)
                if not link_nofollow and not page_nofollow: incoming[target_path].add(path)
            file=root/target_path.lstrip('/')/'index.html'
            if not file.exists():
                unverified+=1
                issue(path,'unverified_link',f'{target_path} has no generated HTML; runtime route needs review')
            elif target_path not in pages:
                if target_path not in other_pages: other_pages[target_path]=Page(file.read_text())
                other=other_pages[target_path]
                if other.forwards and other.canonicals and other.canonicals[0] != ORIGIN+target_path:
                    forwarding+=1
                    issue(path,'redirect_link',f'{target_path} forwards to {other.canonicals[0]}')
        coverage.append(dict(path=path,incomingPages=0,outgoingPages=len(outgoing),unverifiedLinks=unverified,forwardingLinks=forwarding))
    for row in coverage: row['incomingPages']=len(incoming[row['path']])
    for path in pages:
        if path != '/' and not incoming[path]: issue(path,'orphan','No incoming link from the generated sitemap pages','P3')
    return dict(source='Local production build HTML, not live indexing data',testedAt=datetime.now(timezone.utc).isoformat(),urlsChecked=len(pages),sitemapUrls=len(urls),internalLinks=links,counts=dict(Counter(i['code'] for i in issues)),issues=issues,linkCoverage=coverage)

if __name__ == '__main__':
    args=argparse.ArgumentParser();args.add_argument('--root',default='dist');args.add_argument('--output',required=True);a=args.parse_args()
    result=audit(Path(a.root));out=Path(a.output);out.parent.mkdir(parents=True,exist_ok=True);out.write_text(json.dumps(result,indent=2))
    print(json.dumps({k:v for k,v in result.items() if k not in ('issues','linkCoverage')},indent=2))