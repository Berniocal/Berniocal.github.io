"""Build the Czech, noncommercial A4 print-and-play PDF. Requires ReportLab and DejaVu Sans."""
from pathlib import Path
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.colors import HexColor, white
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph

P=Path(__file__).parent
for name,file in [('Regular','DejaVuSans.ttf'),('Bold','DejaVuSans-Bold.ttf')]:
    pdfmetrics.registerFont(TTFont(name,'/usr/share/fonts/truetype/dejavu/'+file))
pdfmetrics.registerFontFamily('Regular',normal='Regular',bold='Bold',italic='Regular',boldItalic='Bold')
c=canvas.Canvas(str(P/'secret-hitler-tisk-A4-v3.pdf'),pagesize=A4,pageCompression=1,invariant=1)
c.setTitle('Secret Hitler – česká tisková sada A4 | Bernio')
c.setAuthor('Bernio – neoficiální nekomerční adaptace')
W,H=A4; ink='#182b39'; muted='#56636e'; lib='#17465d'; fas='#76251f'; paleL='#c4e6ed'; paleF='#f3b18d'; grey='#d7dee2'; gold='#986c2b'
page=0; CW=58; CH=39; XS=[13,76,139]
def col(v): return HexColor(v)
def text(x,y,s,size=10,font='Regular',color=ink,align='left'):
    c.setFont(font,size);c.setFillColor(col(color));get={'left':c.drawString,'center':c.drawCentredString,'right':c.drawRightString}[align];get(x*mm,H-y*mm,s)
def rect(x,y,w,h,fill=None,stroke=grey,dotted=False,weight=.65):
    c.setStrokeColor(col(stroke));c.setLineWidth(weight);c.setDash(2,2) if dotted else c.setDash();
    if fill: c.setFillColor(col(fill))
    c.rect(x*mm,H-(y+h)*mm,w*mm,h*mm,fill=bool(fill),stroke=1);c.setDash()
def line(x1,y1,x2,y2,color=grey,dotted=False):
    c.setLineWidth(.7);c.setStrokeColor(col(color));c.setDash(2,2) if dotted else c.setDash();c.line(x1*mm,H-y1*mm,x2*mm,H-y2*mm);c.setDash()
def para(x,y,w,s,size=11.2,leading=15,color=ink):
    st=ParagraphStyle('p',fontName='Regular',fontSize=size,leading=leading,textColor=col(color),spaceAfter=0)
    p=Paragraph(s,st);_,h=p.wrap(w*mm,1000);p.drawOn(c,x*mm,H-y*mm-h);return y+h/mm

def start(k,title,sub):
    global page
    page+=1
    text(13,11,'SECRET HITLER  /  '+k,8,'Bold',muted)
    text(13,22,title,22,'Bold');text(13,29,sub,9,'Regular',muted)
    line(13,31.7,197,31.7,gold);line(13,32.7,197,32.7,gold)
def end():
    line(13,285,197,285);text(13,290,'BERNIO  •  Neoficiální nekomerční adaptace  •  CC BY-NC-SA 4.0',7,'Regular',muted);text(197,290,str(page),8,'Bold',muted,'right');c.showPage()
def section(y,title,body):
    text(13,y,title,12,'Bold');return para(13,y+2,184,body)+5

start('NÁVOD  1/2','Příprava a cíl hry','5–10 hráčů  •  30–60 minut  •  tajné role, volby a dedukce')
y=39
y=section(y,'1. Co vytisknout','Strany 1–8: návod, obě desky a všechny karty. Tiskni na A4, <b>skutečná velikost / 100 %</b>, jednostranně. Kartičky vystřihni po obrysu. Použij neprůsvitný karton nebo stejně neprůhledné obaly; rub nesmí prozrazovat obsah. Připrav jednu neprůhlednou obálku pro každého hráče (šablona na str. 9, nebo vlastní obálky).')
y=section(y,'2. Rozdělení rolí','Do každé obálky vlož kartu tajné role, odpovídající členství ve straně a jednu kartu ANO i NE. Liberál má liberální členství, běžný fašista i Hitler mají fašistické členství. Přebytečné role a členství odlož mimo hru. Obálky zamíchej a náhodně rozdej.')
# table
rowh=7.6;cols=[13,55,96,150,197];names=['Hráčů','Liberálové','Fašisté','Hitler'];rows=[(5,3,1,1),(6,4,1,1),(7,4,2,1),(8,5,2,1),(9,5,3,1),(10,6,3,1)]
for i,r in enumerate([names]+rows):
    yy=y+i*rowh;rect(13,yy,184,rowh,'#eef2f4' if i==0 else '#ffffff',grey)
    for j,v in enumerate(r):text((cols[j]+cols[j+1])/2,yy+5.25,str(v),10,'Bold' if i==0 else 'Regular',ink,'center')
y+=rowh*7+6
y=section(y,'3. Tajné seznámení','Každý si prohlédne vlastní roli a zase ji zakryje. Všichni zavřou oči. <b>5–6 hráčů:</b> fašista a Hitler otevřou oči a poznají se; poté oči zavřou. <b>7–10 hráčů:</b> běžní fašisté otevřou oči, Hitler oči neotvírá a zvedne palec; fašisté si ho zapamatují. Hitler palec sklopí, fašisté zavřou oči. Nakonec všichni otevřou oči. Liberálové neznají nikoho kromě sebe.')
y=section(y,'4. Herní desky','Polož liberální i fašistickou desku. Na tabulce pravomocí fašistické desky se řiď řádkem podle počátečního počtu hráčů. Zamíchej 6 liberálních a 11 fašistických zákonů do jednoho balíčku lícem dolů. Počítadlo neúspěšných voleb nastav na nulu. Náhodně urči prvního kandidáta na prezidenta.')
y=section(y,'5. Podmínky vítězství','<b>Liberálové:</b> pět liberálních zákonů, nebo vyřazení Hitlera. <b>Fašisté:</b> šest fašistických zákonů, nebo Hitler zvolený kancléřem v okamžiku, kdy už platí alespoň tři fašistické zákony. Po splnění některé podmínky hra okamžitě končí.')
assert y<282,(page,y);end()
start('NÁVOD  2/2','Jak probíhá kolo','Kandidatura → hlasování → legislativa → případná pravomoc')
y=39
y=section(y,'1. Volby','Prezidentský kandidát předá označení kancléře jednomu jinému živému hráči. Kancléřem nesmí být poslední skutečně zvolený prezident ani poslední zvolený kancléř; pokud zbývá nejvýše pět hráčů, omezuje se pouze poslední kancléř. Každý živý hráč položí tajně ANO nebo NE, všichni otočí současně. Je třeba více než poloviny hlasů. Při zamítnutí posuň počítadlo o jedno, prezidentem kandiduje další živý hráč po směru hodinových ručiček. Třetí neúspěch: ihned otoč a přijmi vrchní zákon bez jeho zvláštní pravomoci, vynuluj počítadlo i omezení kandidátů. Po každém přijetí zákona ověř vítězství. Po úspěšných volbách při třech či více fašistických zákonech ověř, zda novým kancléřem není Hitler; pokud ano, hra končí.')
y=section(y,'2. Přijímání zákonů','Zvolený prezident tajně vezme tři vrchní zákony, jeden odloží lícem dolů a dva předá kancléři. Kancléř tajně odloží jeden a druhý vyloží na první volné pole příslušné desky. Během tohoto výběru spolu nesmí komunikovat o kartách. Odložené zákony nikomu neukazují, ani po skončení legislativy. Mohou později o svých kartách tvrdit cokoli. Přijetí zákona vynuluje počítadlo; pokud zbývají méně než tři karty, zamíchej odložené karty se zbytkem balíčku. Po přijetí zkontroluj vítězství a případnou pravomoc.')
y=section(y,'3. Prezidentské pravomoci','Povinnou jednorázovou pravomoc určuje tabulka na fašistické desce podle počátečního počtu hráčů a čísla právě přijatého zákona. <b>Prověření:</b> prezident tajně uvidí stranickou kartu vybraného živého hráče, ne jeho roli; každého lze prověřit jen jednou. <b>Nahlédnutí:</b> prohlédne si horní tři zákony, vrátí je ve stejném pořadí. <b>Mimořádná volba:</b> určí jiného živého hráče jako dalšího prezidentského kandidáta; po tomto kole se běžná kandidatura vrátí k nástupci původního prezidenta. <b>Vyřazení:</b> zvolený hráč opustí hru a už nehlasuje ani nemluví do hry. Svoji roli neodhalí, pokud není Hitler. Vyřazení Hitlera znamená okamžitou výhru liberálů.')
y=section(y,'4. Veto po pátém fašistickém zákonu','Po předání dvou zákonů může kancléř navrhnout veto. Pokud prezident souhlasí, odlož oba zákony a posuň počítadlo neúspěchů o jedno (třetí spouští automatický zákon). Pokud nesouhlasí, kancléř musí jeden zákon přijmout. Po kole pokračuje kandidatura dalším živým hráčem. Pokud zbývají méně než tři zákony, znovu zamíchej odložené se zbytkem balíčku.')
y=section(y,'Zdroj a licence','Původní hra: Mike Boxleiter, Tommy Maranges, Max Temkin, Mac Schubert. Česká parafráze, vlastní tisková grafika a rozložení pro Bernio. Neoficiální, pouze nekomerční užití. <link href="https://www.secrethitler.com/" color="#236786">secrethitler.com</link> • <link href="https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf" color="#236786">Originální pravidla</link> • <link href="https://www.secrethitler.com/assets/Secret_Hitler_Print_and_Play.pdf" color="#236786">Print &amp; Play – vizuální předloha</link> • <link href="https://creativecommons.org/licenses/by-nc-sa/4.0/" color="#236786">CC BY-NC-SA 4.0</link>.')
assert y<282,(page,y);end()

# Original retro board design: individual 58 × 39 mm slots in one continuous lane.
# A4 portrait fits six card-sized slots with no seam.
BLUE='#17465d'; CYAN='#a9dce6'; BLUE2='#d4eef1'; RED='#76251f'; CORAL='#ec7957'; CREAM='#ffe1a5'; BLACK='#24221d'; PAPER='#f1e7cd'
def circle(x,y,r,stroke,fill=None,w=.85):
    c.setStrokeColor(col(stroke));c.setLineWidth(w)
    if fill:c.setFillColor(col(fill))
    c.circle(x*mm,H-y*mm,r*mm,stroke=1,fill=bool(fill))
def mark(x,y,size,kind,color):
    # glyphs drawn as original vector strokes, independent from the official illustrations.
    k=size/48
    def l(a,b,d,e):
        c.setStrokeColor(col(color));c.setLineWidth(1.35);c.line((x+(a-24)*k)*mm,H-(y+(b-24)*k)*mm,(x+(d-24)*k)*mm,H-(y+(e-24)*k)*mm)
    def circ(a,b,r):circle(x+(a-24)*k,y+(b-24)*k,r*k,color,None,1.3)
    def poly(pts):
        for a,b in zip(pts,pts[1:]):l(*a,*b)
    if kind=='law':
        poly([(12,5),(31,5),(37,11),(37,43),(12,43),(12,5)]);poly([(31,5),(31,13),(37,13)])
        for py in (20,27,34):l(18,py,31,py)
    elif kind=='peace':
        poly([(5,40),(13,35),(22,28),(30,18),(43,5)])
        for a,b in [(11,35),(21,27),(29,18)]:
            poly([(a,b),(a-5,b-7),(a-4,b-14),(a+2,b-8),(a,b)])
            poly([(a,b),(a+7,b-1),(a+13,b+2),(a+7,b+5),(a,b)])
    elif kind=='inspect':
        circ(20,18,11);poly([(28,26),(41,39),(38,42),(25,29)])
    elif kind=='peek':
        poly([(3,24),(12,14),(24,10),(36,14),(45,24),(36,34),(24,38),(12,34),(3,24)]);circ(24,24,7)
    elif kind=='special':
        poly([(38,18),(32,9),(20,6),(9,14),(6,26),(12,37),(25,42),(38,35)]);poly([(38,7),(38,19),(26,19)])
    elif kind=='execute':
        circ(24,24,19);l(12,12,36,36);l(12,36,36,12)
    elif kind=='warning':
        poly([(24,3),(46,43),(2,43),(24,3)]);l(24,16,24,29);circ(24,35,1)
    elif kind=='lock':
        poly([(11,21),(37,21),(37,42),(11,42),(11,21)])
        poly([(16,21),(16,12),(21,6),(27,6),(32,12),(32,21)]);l(24,30,24,35)
    elif kind=='vote':
        poly([(8,24),(19,35),(41,12)])
    elif kind=='cross':
        l(12,12,36,36);l(12,36,36,12)
def rail(x,y,h,color,theme):
    # Left/right ornamental strip, inside the cutting boundary.
    for i in range(int(h/5.4)):
        yy=y+i*5.4+2.7
        if theme=='L':
            line(x,yy-2,x,yy+2,color);line(x,yy,x-2,yy-1.6,color);line(x,yy,x+2,yy-1.6,color)
        else:
            c.setStrokeColor(col(color));c.setLineWidth(1)
            c.roundRect((x-1.5)*mm,H-(yy+2.1)*mm,3*mm,4.2*mm,.9*mm,stroke=1,fill=0)
            line(x,yy+1.6,x,yy+3.1,color)
def plate(x,y,w,h,bg,fg):
    rect(x,y,w,h,bg,BLACK,False,1.3)
    rect(x+1.4,y+1.4,w-2.8,h-2.8,None,fg,False,.9)
    rect(x+3,y+3,w-6,h-6,None,fg,False,.5)
def board(theme):
    n=5 if theme=='L' else 6
    bg=BLUE if theme=='L' else RED
    accent=BLUE2 if theme=='L' else CREAM
    face=CYAN if theme=='L' else CORAL
    x,y,w=13,35,72
    title='LIBERÁLNÍ' if theme=='L' else 'FAŠISTICKÉ'
    th=8; bottom=5
    h=th+CH*n+bottom
    plate(x,y,w,h,bg,accent)
    # A solid title plate interrupts the double border cleanly.
    c.setFillColor(col(bg));c.rect((x+4)*mm,H-(y+7.5)*mm,(w-8)*mm,5.6*mm,stroke=0,fill=1)
    text(x+w/2,y+6.0,title+' ZÁKONY',11,'Bold',accent,'center')
    sx=x+(w-CW)/2; sy=y+th
    for i in range(n):
        yy=sy+i*CH;dark=i==n-1 or (theme=='F' and i>=3)
        f=bg if i==n-1 else '#a53d2f' if dark else face
        color=accent if dark else bg
        rect(sx,yy,CW,CH,f,accent if dark else bg,False,.85)
        if not dark:
            # Fine printed dots at margins, avoiding text and symbols.
            c.setFillColor(col('#e0f2f4' if theme=='L' else '#f7a58c'))
            for px in range(3,56,3):
                for py in range(3,37,3):
                    if px<12 or px>46 or py<7 or py>32:
                        c.circle((sx+px)*mm,H-(yy+py)*mm,.31*mm,stroke=0,fill=1)
        circle(sx+6,yy+6,3,color,None,1.1);text(sx+6,yy+7.5,str(i+1),8,'Bold',color,'center')
        if theme=='L':kind='peace' if i==4 else 'law';label='VÍTĚZSTVÍ' if i==4 else 'ZÁKON'
        else:
            kind=['law','law','law','execute','execute','warning'][i]
            label=['PODLE TABULKY','PODLE TABULKY','PODLE TABULKY','VYŘAZENÍ','VYŘAZENÍ • VETO','VÍTĚZSTVÍ'][i]
        mark(sx+CW/2,yy+16,20,kind,color)
        text(sx+CW/2,yy+32,label,10,'Bold',color,'center')
    for i in range(1,n):circle(sx+CW/2,sy+i*CH,1.8,bg,accent,.8)
    rail(x+4,y+th,CH*n,accent,theme);rail(x+w-4,y+th,CH*n,accent,theme)
    # end decoration does not consume any slot area
    # Bottom border is intentionally unobstructed.
    return h
def deckslot(x,y,label):
    plate(x,y,CW,CH,BLUE,BLUE2)
    mark(x+CW/2,y+14,16,'law',BLUE2)
    text(x+CW/2,y+27,label,10,'Bold',BLUE2,'center')
    text(x+CW/2,y+33,'Lícem dolů',8,'Regular',BLUE2,'center')
start('HERNÍ DESKA','Liberální zákony','Vystřihni desku po vnějším obrysu. Každé pole má rozměr 58 × 39 mm.')
board('L')
text(94,42,'NEÚSPĚŠNÉ VOLBY / VETO',11,'Bold',BLUE)
plate(93,46,104,27,BLUE,BLUE2)
for i in range(4):
    x=106+i*25.8
    circle(x,59,5.4,BLUE2,CYAN,1.4);text(x,61,str(i),12,'Bold',BLUE,'center')
    if i<3:text(x+13,61,'›',16,'Bold',BLUE2,'center')
text(106,69,'ZAČÁTEK',6.8,'Bold',BLUE2,'center');text(183.4,69,'VRCHNÍ ZÁKON',6.8,'Bold',BLUE2,'center')
para(94,80,103,'Po třetím neúspěchu přijmi vrchní zákon bez pravomoci; počítadlo vrať na nulu a zruš omezení kandidátů.',10.2,13.7)
deckslot(116,116,'BALÍČEK ZÁKONŮ');deckslot(116,161,'ODLOŽENÉ ZÁKONY')
text(94,213,'ŽETON VOLEB',11,'Bold',BLUE);para(94,217,103,'Vystřihni z archu zákonů (str. 8), nebo použij minci. Ukazatel a oba balíčky můžeš vystřihnout zvlášť.',10,13)
end()
start('HERNÍ DESKA','Fašistické zákony','Jedna společná deska pro 5–10 hráčů, první tři pravomoci viz tabulka.')
board('F')
rect(94,39,103,34,RED,RED);rect(95.5,40.5,100,31,None,CREAM)
text(99,47,'PO TŘETÍM ZÁKONU',10,'Bold',CREAM)
para(99,50,93,'Pokud je od této chvíle Hitler zvolen kancléřem, hra okamžitě končí.',10.4,13.5,CREAM)
text(94,84,'PRAVOMOCI PODLE POČTU HRÁČŮ',10.7,'Bold',RED)
cols=[94,112,140,168,197]
rows=[('Hráčů','1. zákon','2. zákon','3. zákon'),('5–6','—','—','Nahlédnutí'),('7–8','—','Prověření','Mim. volba'),('9–10','Prověření','Prověření','Mim. volba')]
for i,row in enumerate(rows):
    yy=88+i*10;rect(94,yy,103,10,RED if i==0 else paleF if i%2 else '#fff7ed',RED)
    for j,value in enumerate(row):text((cols[j]+cols[j+1])/2,yy+6.6,str(value),8.2,'Bold' if i==0 or j==0 else 'Regular',CREAM if i==0 else RED,'center')
para(94,132,103,'<b>4. zákon:</b> vyřazení. <b>5. zákon:</b> vyřazení a odemčení veta. <b>6. zákon:</b> vítězství.',10,13)
y=153
for k,a,b in [('inspect','Prověření','Tajně zjisti pouze stranické členství živého hráče.'),('peek','Nahlédnutí','Prohlédni horní tři zákony, vrať je ve stejném pořadí.'),('special','Mimořádná volba','Urči příštího prezidentského kandidáta, poté obnov původní pořadí.'),('execute','Vyřazení','Vyber živého hráče; dál už nehlasuje ani nediskutuje.')]:
    mark(100,y+6,10,k,RED);y=para(109,y,88,f'<b>{a}:</b> {b}',10,13)+6
assert y<280;end()

# Cards share uniform size; color is confined to the front, so the backs must be opaque.
def card(i,kind,title,sub,color,pale,initial):
    x=XS[i%3];y=36+(i//3)*42
    # Same cut dimensions and unmarked back for every full-sized card.
    rect(x,y,CW,CH,None,'#78838b',False,.55)
    if kind=='TAJNÉ HLASOVÁNÍ':
        bg= '#faf2dc' if title=='ANO' else BLACK;fg=BLACK if title=='ANO' else PAPER
        plate(x+1,y+1,CW-2,CH-2,bg,fg)
        text(x+CW/2,y+10,'TAJNÉ HLASOVÁNÍ',7,'Bold',fg,'center')
        text(x+CW/2,y+24,title,28,'Bold',fg,'center')
        text(x+CW/2,y+32,'JA!' if title=='ANO' else 'NEIN!',10,'Bold',fg,'center')
    else:
        bg=BLUE if color==lib else RED if color==fas else '#c79b61'
        fg=BLUE2 if color==lib else CREAM if color==fas else BLACK
        plate(x+1,y+1,CW-2,CH-2,bg,fg)
        text(x+CW/2,y+8,kind,7.8,'Bold',fg,'center')
        if kind=='ZÁKON':mark(x+CW/2,y+17.5,13,'law',fg)
        elif kind=='TAJNÁ ROLE':mark(x+CW/2,y+17.5,13,'peace' if initial=='L' else 'lock' if initial=='F' else 'warning',fg)
        else:text(x+CW/2,y+21,initial,22,'Bold',fg,'center')
        text(x+CW/2,y+28,title.upper(),12,'Bold',fg,'center')
        text(x+CW/2,y+33,sub,7.8,'Regular',fg,'center')
start('KARTY  1/4','Tajné role a členství','10 rolí, 2 veřejné funkce a 10 menších stranických karet dole. Vystřihni.')
for i in range(6):card(i,'TAJNÁ ROLE','Liberál','Liberální tým',lib,paleL,'L')
for i in range(6,9):card(i,'TAJNÁ ROLE','Fašista','Fašistický tým',fas,paleF,'F')
card(9,'TAJNÁ ROLE','Hitler','Fašistický tým',fas,paleF,'H')
card(10,'VEŘEJNÁ FUNKCE','Prezident','Kandidát / zvolený',gold,'#fbf7ed','P')
card(11,'VEŘEJNÁ FUNKCE','Kancléř','Kandidát / zvolený',gold,'#fbf7ed','K')
# 10 detachable party membership cards use empty lower area of role sheet.
text(13,207,'Členství ve straně – při prověření předávej pouze tuto menší kartu',9,'Bold',muted)
for i in range(10):
    l=i<6; color=lib if l else fas; pale=paleL if l else paleF
    x=13+(i%5)*37.5; y=211+(i//5)*36.5; w=34; h=32
    rect(x,y,w,h,None,'#78838b',False,.55)
    bg=BLUE if l else RED;fg=BLUE2 if l else CREAM
    plate(x+0.8,y+0.8,w-1.6,h-1.6,bg,fg)
    text(x+w/2,y+7,'ČLENSTVÍ',7.4,'Bold',fg,'center')
    mark(x+w/2,y+14,11,'peace' if l else 'lock',fg)
    text(x+w/2,y+24,'Liberální' if l else 'Fašistické',9.3,'Bold',fg,'center')
    text(x+w/2,y+28,'Stranická karta',6.9,'Regular',fg,'center')
end()
for p,word,sign,color,pale in [(2,'ANO','+','#307052','#eff7f0'),(3,'NE','−','#805040','#faf0ec')]:
    start(f'KARTY  {p}/4','Hlasování: '+word,'10 stejných hlasovacích karet. Každý hráč obdrží jednu ANO a jednu NE.')
    for i in range(10):card(i,'TAJNÉ HLASOVÁNÍ',word,'Volba vlády',color,pale,sign)
    end()
start('KARTY  4/4','Zákony a žeton','6 liberálních + 11 fašistických zákonů. Vše zamíchej do jednoho balíčku.')
for i in range(17):
    l=i<6;card(i,'ZÁKON','Liberální' if l else 'Fašistický','Přijatý zákon',lib if l else fas,paleL if l else paleF,'L' if l else 'F')
x=XS[2];y=36+5*42;rect(x,y,CW,CH,None,'#78838b',True);c.setStrokeColor(col(gold));c.setFillColor(col('#fbf7ed'));c.circle((x+CW/2)*mm,H-(y+15)*mm,7*mm,stroke=1,fill=1);text(x+CW/2,y+17,'V',12,'Bold',gold,'center');text(x+CW/2,y+30,'Žeton voleb',10,'Bold',gold,'center')
end()

start('VOLITELNÁ ŠABLONA','Obálky na tajné role','Čtyři obálky na arch. Pro 5–10 hráčů vytiskni tento arch 2–3× na neprůsvitný papír.')
def envelope(x,y):
    # rectangle 64 x 45 pocket, flap 16, side glue flaps 8, back panel 45, turn over to fold
    a=x+8;b=y+16;w=64;h=45
    # outline in mm coordinates; upper flap, front, side flaps, rear panel
    points=[(a,b),(a+7,y),(a+w-7,y),(a+w,b),(a+w+8,b+5),(a+w+8,b+h-5),(a+w,b+h),(a+w,b+2*h),(a,b+2*h),(a,b+h),(a-8,b+h-5),(a-8,b+5),(a,b)]
    for q,r in zip(points,points[1:]):line(*q,*r,muted)
    for q,r in [((a,b),(a+w,b)),((a,b+h),(a+w,b+h)),((a,b),(a,b+h)),((a+w,b),(a+w,b+h))]:line(*q,*r,muted,True)
    text(a+w/2,b-5,'ZAVŘÍT',8,'Bold',muted,'center');text(a+w/2,b+21,'TAJNÉ KARTY',11,'Bold',muted,'center');text(a+w/2,b+27,'Stejná obálka pro každého',7.4,'Regular',muted,'center');text(a+w/2,b+h+20,'Zadní stěna',9,'Regular',muted,'center');text(a+w/2,b+h+26,'Přilepit k bočním chlopním',7.4,'Regular',muted,'center')
for j in range(2):
    for i in range(2):envelope(15+i*96,38+j*116)
text(13,276,'Plná čára = střih. Přerušovaná = ohyb. Chlopně přilep k zadní stěně; horní nech otevírací.',7.8,'Regular',muted)
end();assert page==9;c.save()
