# Opens every tool page in real Firefox at desktop and phone width: page loads, tool heading shown,
# no uncaught page error, no sideways scroll. Run: nix shell nixpkgs#firefox -c python3 scripts/audit-firefox-all-tools.py
# (needs pip install selenium, a served build at BASE, and tests/reports/tool-slugs.json from scripts/toolInputKind.mjs)
import json, os, sys, time
from selenium import webdriver
from selenium.webdriver.firefox.options import Options
from selenium.webdriver.firefox.service import Service
BASE=os.environ.get("BASE","http://localhost:4173")
tools=json.load(open("tests/reports/tool-slugs.json"))
o=Options(); o.add_argument("-headless")
d=webdriver.Firefox(options=o, service=Service("/usr/bin/geckodriver"))
d.set_page_load_timeout(40)
out={}
HOOK="window.__errs=[];window.addEventListener('error',e=>window.__errs.push(String(e.message)));window.addEventListener('unhandledrejection',e=>window.__errs.push('rej:'+String(e.reason)));"
for label,(w,h) in {"desktop":(1280,900),"phone":(400,800)}.items():
    d.set_window_size(w,h); bad=[]
    for i,t in enumerate(tools):
        try:
            d.get(f"{BASE}/{t['slug']}")
            d.execute_script(HOOK)
            h1=""; end=time.time()+15
            while time.time()<end:
                hs=[e.text.strip() for e in d.find_elements("css selector","h1") if e.is_displayed()]
                if hs and hs[0]: h1=hs[0]; break
                time.sleep(0.2)
            time.sleep(0.4)
            errs=d.execute_script("return window.__errs||[]")
            over=d.execute_script("return document.documentElement.scrollWidth-document.documentElement.clientWidth")
            nf=d.execute_script("return /page not found|404/i.test(document.title)")
            p=[]
            if not h1: p.append("no heading")
            if nf: p.append("not found")
            if errs: p.append("errors:"+"; ".join(errs)[:200])
            if over>2: p.append(f"sideways scroll {over}px")
            if p: bad.append((t['slug'],p))
        except Exception as e:
            bad.append((t['slug'],["exception "+str(e)[:150]]))
        if i%50==0: print(label,i,len(bad),flush=True)
    out[label]={"total":len(tools),"clean":len(tools)-len(bad),"issues":bad}
    print(label,"clean",len(tools)-len(bad),"of",len(tools),bad[:10],flush=True)
out["firefox"]=d.capabilities.get("browserVersion"); d.quit()
json.dump(out,open("tests/reports/tool-firefox-audit.json","w"),indent=1)
