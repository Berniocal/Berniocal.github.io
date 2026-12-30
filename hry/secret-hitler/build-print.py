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
c=canvas.Canvas(str(P/'secret-hitler-tisk-A4-v2.pdf'),pagesize=A4,pageCompression=1,invariant=1)
c.setTitle('Secret Hitler – česká tisková sada A4 | Bernio')
c.setAuthor('Bernio – neoficiální nekomerční adaptace')
W,H=A4; ink='#182b39'; muted='#56636e'; lib='#236786'; fas='#9c4c30'; paleL='#edf6fa'; paleF='#faf0ea'; grey='#d7dee2'; gold='#986c2b'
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
    line(13,32,197,32)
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
y=section(y,'Zdroj a licence','Původní hra: Mike Boxleiter, Tommy Maranges, Max Temkin, Mac Schubert. Česká parafráze, vlastní tisková grafika a rozložení pro Bernio. Neoficiální, pouze nekomerční užití. <link href="https://www.secrethitler.com/" color="#236786">secrethitler.com</link> • <link href="https://www.secrethitler.com/assets/Secret_Hitler_Rules.pdf" color="#236786">Originální pravidla</link> • <link href="https://creativecommons.org/licenses/by-nc-sa/4.0/" color="#236786">CC BY-NC-SA 4.0</link>.')
assert y<282,(page,y);end()

# Boards. Each slot is exactly the same size as a law card.
def slot(x,y,n,label,color):
    rect(x,y,CW,CH,None,color,False,1.3);text(x+CW/2,y+12,str(n),21,'Bold',color,'center')
    for i,ln in enumerate(label.split('|')):text(x+CW/2,y+21+i*5,ln,9.3,'Bold',color,'center')
def deckslot(x,y,label):
    rect(x,y,CW,CH,None,muted,True);text(x+CW/2,y+17,label,10,'Bold',muted,'center');text(x+CW/2,y+24,'Lícem dolů',9,'Regular',muted,'center')
start('HERNÍ DESKA','Liberální zákony','Tato deska se používá při každé hře.')
for i in range(5):slot(XS[i%3],41+45*(i//3),i+1,'Vítězství' if i==4 else 'Zákon',lib)
text(13,148,'Neúspěšné volby / veto',13,'Bold')
for i in range(4):
    x=33+48*i; c.setStrokeColor(col(gold));c.setLineWidth(1.2);c.circle(x*mm,H-166*mm,8*mm,stroke=1,fill=0);text(x,168.5,str(i),14,'Bold',gold,'center')
text(33,183,'Začátek',8,'Regular',muted,'center');text(177,183,'Vrchní zákon',8,'Regular',muted,'center')
para(13,189,184,'Po třetím neúspěchu přijmi vrchní zákon bez pravomoci; počítadlo vrať na nulu a zruš omezení kandidátů.',10.2,13.7)
deckslot(13,215,'Balíček zákonů');deckslot(76,215,'Odložené zákony')
text(139,222,'Žeton voleb',10,'Bold');para(139,226,58,'Vystřihni z archu zákonů (str. 8), nebo použij minci.',9,12)
end()
start('HERNÍ DESKA','Fašistické zákony','Společná deska pro 5–10 hráčů. Pravomoci podle tabulky dole.')
labels=['Podle tabulky','Podle tabulky','Podle tabulky','Vyřazení','Vyřazení|Veto','Vítězství']
for i,label in enumerate(labels):
    x=XS[i%3]; yy=41+45*(i//3);slot(x,yy,i+1,label,fas)
    text(x+CW/2,yy+43,str(i+1)+'.  '+label.replace('|',' / '),8.1,'Bold',fas,'center')
rect(13,138,184,22,paleF,fas);text(19,146,'PO TŘETÍM ZÁKONU',10,'Bold',fas);para(19,149,172,'Pokud je od této chvíle Hitler zvolen kancléřem, hra okamžitě končí.',10.2,13)
text(13,170,'Pravomoci podle počátečního počtu hráčů',12,'Bold')
# First three privileges vary; 4/5/6 are common to every group.
cols=[13,43,91,139,197]
rows=[('Hráčů','1. zákon','2. zákon','3. zákon'),('5–6','—','—','Nahlédnutí'),('7–8','—','Prověření','Mimořádná volba'),('9–10','Prověření','Prověření','Mimořádná volba')]
for i,row in enumerate(rows):
    yy=174+i*9;rect(13,yy,184,9,paleF if i==0 else '#ffffff',grey)
    for j,value in enumerate(row):text((cols[j]+cols[j+1])/2,yy+6,str(value),9.2,'Bold' if i==0 or j==0 else 'Regular',fas if i==0 else ink,'center')
para(13,213,184,'<b>4. zákon:</b> vyřazení. <b>5. zákon:</b> vyřazení a odemčení veta. <b>6. zákon:</b> vítězství.',10,13)
y=224
for a,b in [('Prověření','Tajně zjisti pouze stranické členství živého hráče.'),('Nahlédnutí','Prohlédni horní tři zákony, vrať je ve stejném pořadí.'),('Mimořádná volba','Urči příštího prezidentského kandidáta, poté obnov původní pořadí.'),('Vyřazení','Vyber živého hráče; dál už nehlasuje ani nediskutuje.')]:
    y=para(13,y,184,f'<b>{a}:</b> {b}',10,13)+3
assert y<280;end()

# Cards share uniform size; color is confined to the front, so the backs must be opaque.
def card(i,kind,title,sub,color,pale,initial):
    x=XS[i%3];y=36+(i//3)*42
    rect(x,y,CW,CH,None,'#78838b',True);rect(x+2,y+2,CW-4,CH-4,pale,color,False,.85)
    text(x+CW/2,y+8,kind,8,'Bold',color,'center');text(x+CW/2,y+19,initial,22,'Bold',color,'center')
    text(x+CW/2,y+27,title,12,'Bold',color,'center');text(x+CW/2,y+32,sub,7.8,'Regular',color,'center')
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
    rect(x,y,w,h,None,'#78838b',True);rect(x+1.5,y+1.5,w-3,h-3,pale,color,False,.85)
    text(x+w/2,y+7,'ČLENSTVÍ',7.4,'Bold',color,'center')
    text(x+w/2,y+17,'L' if l else 'F',19,'Bold',color,'center')
    text(x+w/2,y+24,'Liberální' if l else 'Fašistické',9.3,'Bold',color,'center')
    text(x+w/2,y+28,'Stranická karta',6.9,'Regular',color,'center')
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
