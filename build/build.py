# Baut index.html (MINERVA 6, Hauptversion) aus style.css + markup.html + icons.js + app.js + modules.js (alles in diesem Ordner).
# Aufruf: python3 build/build.py
import os
d=os.path.dirname(os.path.abspath(__file__))
r=lambda n:open(os.path.join(d,n),encoding='utf-8').read()
head='''<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#0C2B25">
<title>MINERVA</title>
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap" rel="stylesheet">
'''
icons=r('icons.js').split('\n',1)[1]
out=head+'<style>\n'+r('style.css')+'\n</style>\n</head>\n<body>\n'+r('markup.html')+'<script>\n{\n'+icons+'\n'+r('app.js').replace('/* ---------- Laden ---------- */',r('modules.js')+r('finanz.js')+r('import.js')+'\n/* ---------- Laden ---------- */',1)+'\n}\n</script>\n</body>\n</html>\n'
open(os.path.join(d,'..','index.html'),'w',encoding='utf-8').write(out)
print('index.html gebaut,',len(out),'Zeichen')
