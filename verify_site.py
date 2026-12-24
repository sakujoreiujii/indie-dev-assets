import asyncio, threading, http.server, functools, os, json
from playwright.async_api import async_playwright
ROOT='/workspace/itch-assets/showcase-site'
H=functools.partial(http.server.SimpleHTTPRequestHandler, directory=ROOT)
srv=http.server.ThreadingHTTPServer(('127.0.0.1',8765),H); srv.RequestHandlerClass.log_message=lambda *a,**k:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1280,'height':900})
        errs=[]; fails=[]
        pg.on('console', lambda m: errs.append(m.type+': '+m.text) if m.type in ('error','warning') else None)
        pg.on('pageerror', lambda e: errs.append('pageerror: '+str(e)))
        pg.on('requestfailed', lambda r: fails.append(r.url+' '+str(r.failure)))
        pg.on('response', lambda r: fails.append(r.url+' HTTP '+str(r.status)) if r.status>=400 else None)
        await pg.goto('http://127.0.0.1:8765/', wait_until='networkidle')
        await pg.evaluate('window.scrollTo(0, document.body.scrollHeight)'); await pg.wait_for_timeout(800)
        await pg.evaluate('window.scrollTo(0,0)')
        broken=await pg.evaluate("[...document.images].filter(i=>!i.complete||i.naturalWidth===0).map(i=>i.src)")
        nimg=await pg.evaluate("document.images.length")
        # click every sfx button and check playback advances
        res=[]
        btns=await pg.query_selector_all('.sfx-btn')
        await pg.evaluate("""() => { window.__audios=[]; const OA=window.Audio; window.Audio=function(...a){const x=new OA(...a); window.__audios.push(x); return x;}; }""")
        for i,btn in enumerate(btns):
            await btn.click(); await pg.wait_for_timeout(250)
            st=await pg.evaluate("(()=>{const a=window.__audios[window.__audios.length-1]; return a? {src:a.currentSrc.split('/').pop(), t:a.currentTime, paused:a.paused, err:a.error?a.error.code:null, playing: document.querySelectorAll('.sfx-btn.playing').length}:null})()")
            res.append(st)
        played=sum(1 for s in res if s and s['t']>0 and not s['paused'] and s['err'] is None)
        np_=await pg.text_content('#now-playing')
        # zoom
        w2=await pg.evaluate("document.querySelector('.icon-grid img').getBoundingClientRect().width")
        await pg.click('.zoom-btn[data-zoom="4"]')
        w4=await pg.evaluate("document.querySelector('.icon-grid img').getBoundingClientRect().width")
        links=await pg.evaluate("[...document.querySelectorAll('a[href^=\"https://samueluzandev.itch.io\"]')].map(a=>a.href)")
        print(json.dumps({'console':errs,'failed_requests':fails,'images':nimg,'broken_images':broken,'sfx_buttons':len(btns),'sfx_played_ok':played,'sfx_detail':res,'now_playing':np_,'icon_width_2x':w2,'icon_width_4x':w4,'itch_links':sorted(set(links))},indent=1))
        await pg.evaluate('window.scrollTo(0,0)'); await pg.wait_for_timeout(300)
        await pg.screenshot(path=ROOT+'/preview.png', full_page=False)
        await pg.screenshot(path='/tmp/full.png', full_page=True)
        # mobile check
        m=await b.new_page(viewport={'width':390,'height':844})
        merr=[]; m.on('pageerror', lambda e: merr.append(str(e)))
        await m.goto('http://127.0.0.1:8765/', wait_until='networkidle')
        ov=await m.evaluate("document.documentElement.scrollWidth > window.innerWidth")
        await m.screenshot(path='/tmp/mobile.png', full_page=True)
        print('mobile errors',merr,'horizontal overflow',ov)
        await b.close()
asyncio.run(main())
srv.shutdown()
