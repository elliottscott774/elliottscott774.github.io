"""Writes the site's HTML pages. Run: python -X utf8 _build/build.py"""
import json, math, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
R = json.loads((ROOT / "_build/routes.json").read_text())
SITE = "https://elliottscott774.github.io/"
GH, LI, MAIL = "https://github.com/elliottscott774", "https://www.linkedin.com/in/elliottscott774/", "mailto:elliottscott774@gmail.com"
KAGGLE = "https://www.kaggle.com/code/elliottscott774/predicting-wide-receiver-routes-in-the-nfl"
SHINY = "https://elliottscott774.shinyapps.io/College_Football_Predicted_Win_Percentages_By_Play_Type/"
IU = "https://blogs.iu.edu/iuindysii/2024/08/12/estimating-win-probabilities-of-division-i-fbs-football-plays/"
STREAM = "https://transfer-recommendation-system.streamlit.app/"
REPO = "https://github.com/elliottscott774/ManchesterUtd-Potential-Transfer-Analysis"

PROJECTS = [("routes", "Predicting NFL receiver routes"), ("link-play", "Measuring link play in soccer"), ("college-football", "College football win probability"),
            ("transfers", "Soccer transfer recommendations"), ("nfl-success", "What makes an NFL season a success")]


def aligned(r):
    """A route moved to start at 0,0 and turned so every play heads the same way."""
    x0, y0 = r["act"][0]
    s = 1 if r["act"][-1][0] >= x0 else -1
    turn = lambda pts: [((x - x0) * s, -(y - y0) * s) for x, y in pts]
    return turn(r["act"]), turn([r["act"][0], *r["pred"][1:]])


def path(pts):
    return "M" + "L".join(f"{x:.2f} {y:.2f}" for x, y in pts)


def grass(x0, x1, y0, y1):
    out = "".join(f'<rect class="band" x="{x}" y="{y0}" width="5" height="{y1 - y0}"/>' for x in range(x0, x1, 10))
    out += "".join(f'<path class="yard" d="M{x} {y0}V{y1}"/>' for x in range(x0, x1 + 1, 5))
    hashes = "".join(f"M{x} {y}v.7" for x in range(x0, x1 + 1) if x % 5 for y in (-9.5, 9))
    return out + f'<path class="hash" d="{hashes}"/>'


def tree(field=True):
    rows = []
    for r in R["routes"]:
        act, pred = aligned(r)
        x, y = act[-1]
        name = r["who"].split()[-1]
        dx, dy, side = {"Moss": (0, -.9, "end"), "Slayton": (3.7, 2.4, "start"), "Kupp": (.4, -.8, "start")}.get(name, (.8, .4, "start"))
        rows.append(f'<g class="r" tabindex="0" role="img" aria-label="{r["who"]}, {r["game"]}"><path class="hit" d="{path(act)}"/><path class="guess" d="{path(pred)}"/>'
                    f'<path class="ran" pathLength="1" d="{path(act)}"/><text x="{x + dx:.2f}" y="{y + dy:.2f}" text-anchor="{side}">{name}</text></g>')
    return ('<svg class="field tree" viewBox="-3 -23 36 42" role="group" aria-label="Ten NFL receiver routes from a shared starting point. Solid lines are the routes players ran, dotted lines are the routes the model predicted.">'
            + "".join(rows) + '<circle r=".62" fill="#f4f6f0"/></svg>')


def new_tab(m):
    """Links that leave the site, and documents, open beside it so the portfolio stays open."""
    return f'<a {m[1]}href="{m[2]}"{m[3]} target="_blank" rel="noopener">{m[4]}<span class="sr"> (opens in a new tab)</span></a>'


BGM_CTRL = (
    '<div class="bgm" data-state="muted" role="group" aria-label="Background music">'
    '<button type="button" class="bgm-btn" id="bgm-mute" aria-label="Play music" title="Play music">'
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M11 5 6 9H2v6h4l5 4z"/>'
    '<path class="bgm-w1" d="M15.54 8.46a5 5 0 0 1 0 7.07"/>'
    '<path class="bgm-w2" d="M19.07 4.93a10 10 0 0 1 0 14.14"/>'
    '<path class="bgm-x" d="m22 9-6 6M16 9l6 6"/>'
    '</svg></button>'
    '<input type="range" class="bgm-vol" id="bgm-vol" min="0" max="1" step="0.01" value="0" aria-label="Music volume">'
    '</div>'
)


def page(name, title, desc, body, current="", script="", sea=False):
    nav = "".join(f'<a href="{h}"{" aria-current=page" if h == current else ""}>{t}</a>' for h, t in
                  [("index.html", "Elliott Scott"), ("index.html#career", "Career"), ("index.html#projects", "Projects"), ("index.html#games", "Games")])
    html = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<meta name="description" content="{desc}">
<meta name="theme-color" content="#0b5a70">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}{'' if name == 'index' else name + '.html'}">
<meta property="og:image" content="{SITE}assets/share.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="{SITE}{'' if name == 'index' else name + '.html'}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="style.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
{body.replace("<!--nav-->", f'<nav aria-label="Main">{nav}{BGM_CTRL}</nav>')}
<footer class="{"shore" if sea else "green"}"{" data-stop" if sea else ""}><div class="wrap"><h2>{"Get in touch" if sea else "Elliott Scott"}</h2><div class="links"><a href="{MAIL}">elliottscott774@gmail.com</a><a href="{LI}">LinkedIn</a><a href="{GH}">GitHub</a></div></div></footer>
{f"<script>{script}</script>" if script else ""}<script src="assets/music.js" defer></script>{'<script src="assets/scene.js" defer></script>' if sea else ""}
</body>
</html>
"""
    html = re.sub(r'<a ([^>]*?)href="(https?:[^"]*|[^"]*\.pdf|nfl-success-report\.html)"([^>]*)>(.*?)</a>', new_tab, html, flags=re.S)
    (ROOT / f"{name}.html").write_text(html, encoding="utf-8", newline="\n")


def project(name, lead, links, stage, rest, desc, script=""):
    i = [p[0] for p in PROJECTS].index(name)
    nxt = PROJECTS[(i + 1) % len(PROJECTS)]
    link = "".join(f'<a {"class=btn " if n == 0 else ""}href="{h}">{t}</a>' for n, (t, h) in enumerate(links))
    page(name, f"{PROJECTS[i][1]} | Elliott Scott", desc, f"""<header class="green page"><div class="wrap"><!--nav-->
<h1>{PROJECTS[i][1]}</h1><p class="lead">{lead}</p><div class="links">{link}</div>
<div class="stage">{stage}</div></div></header>
<main id="main"><section><div class="wrap">{rest}
<div class="more rule"><a href="index.html#projects">All projects</a><a href="{nxt[0]}.html">Next: {nxt[1]}</a></div></div></section></main>""", script=script)


def split(head, *paras):
    return f'<div class="split"><h2>{head}</h2><div>' + "".join(p if p.startswith("<") else f"<p>{p}</p>" for p in paras) + "</div></div>"


def bars(rows, hot=1):
    top = max(v for _, v, _ in rows)
    return '<dl class="bars">' + "".join(f'<dt>{n}</dt><dd{" class=hot" if i < hot else ""}><i style="--v:{v / top:.4f}"></i>{t}</dd>' for i, (n, v, t) in enumerate(rows)) + "</dl>"


# ---------- thumbnails, each drawn from the project's own data ----------
PASSES = [("Granit Xhaka", 22), ("Exequiel Palacios", 17), ("Florian Wirtz", 14), ("Robert Andrich", 14), ("Jonathan Tah", 13), ("Edmond Tapsoba", 13), ("Alejandro Grimaldo", 12), ("Piero Hincapié", 11)]
PLAYS = [("Pass", 125726), ("Rush", 122612), ("Punt", 16301), ("Field goal", 5473)]


def thumb_link():
    out = "".join(f'<rect x="{16 + i * 16}" y="{88 - v * 3:.0f}" width="10" height="{v * 3}" fill="{"#ff8f7a" if i == 0 else "#f4f6f0"}"/>' for i, (_, v) in enumerate(PASSES))
    return f'<svg viewBox="0 0 154 100" aria-hidden="true">{out}<path d="M10 88H144" stroke="#f4f6f0" stroke-opacity=".5" stroke-width=".7"/></svg>'


def curve(k, mid, x0, x1, step=4):
    return [(x, 1 / (1 + math.exp(-k * (x - mid)))) for x in range(x0, x1 + 1, step)]


def football():
    return ('<svg viewBox="0 0 150 100" aria-hidden="true"><g transform="rotate(-24 75 50)"><path d="M12 50C32 14 118 14 138 50C118 86 32 86 12 50Z" fill="#ff8f7a"/><path d="M12 50C32 78 118 78 138 50C118 86 32 86 12 50Z" fill="#000" opacity=".16"/>'
            '<path d="M34 27.500Q42 50 34 72.500M116 27.500Q108 50 116 72.500" fill="none" stroke="#f4f6f0" stroke-width="5"/><path d="M52 42H98M58 36V48M66.500 36V48M75 36V48M83.500 36V48M92 36V48" stroke="#f4f6f0" stroke-width="3" stroke-linecap="round"/></g></svg>')


def pitch():
    """A 4-3-3 against a 4-4-2."""
    left = [(5, [34]), (20, [10, 26, 42, 58]), (33, [17, 34, 51]), (46, [11, 34, 57])]
    right = [(100, [34]), (85, [10, 26, 42, 58]), (72, [9, 25.5, 42.5, 59]), (58, [26, 42])]
    dots = "".join(f'<circle cx="{x}" cy="{y}" r="2.2" fill="{c}"/>' for team, c in ((left, "#f4f6f0"), (right, "#ff8f7a")) for x, ys in team for y in ys)
    line = 'fill="none" stroke="#f4f6f0" stroke-opacity=".45" stroke-width=".4"'
    return (f'<svg viewBox="-6 -5 117 78" role="img" aria-label="A soccer pitch with one team in a 4-3-3 and the other in a 4-4-2">'
            f'<g {line}><rect width="105" height="68"/><path d="M52.5 0V68M0 13.8H16.5V54.2H0M105 13.8H88.5V54.2H105M0 24.8H5.5V43.2H0M105 24.8H99.5V43.2H105"/><circle cx="52.5" cy="34" r="9.15"/></g>{dots}</svg>')


def thumb_nfl():
    pts = curve(.04, 0, -140, 140)
    d = path([(x * .5 + 75, 84 - y * 66) for x, y in pts])
    return f'<svg viewBox="0 0 150 100" aria-hidden="true"><path d="M5 84H145M5 18H145" stroke="#f4f6f0" stroke-opacity=".3" stroke-width=".6"/><path d="{d}" fill="none" stroke="#f4f6f0" stroke-width="2.4" stroke-linecap="round"/><circle cx="85" cy="{84 - 66 / (1 + math.exp(-.8)):.1f}" r="4" fill="#ff8f7a"/></svg>'


SCROLL = r"""{const V=[...document.querySelectorAll('[data-p]')],S=[...document.querySelectorAll('.deck li')],Y=[...document.querySelectorAll('.career li')],calm=matchMedia('(prefers-reduced-motion:reduce)'),films=[...document.querySelectorAll('[data-film]')];let due=0;
const run=()=>{due=0;const h=innerHeight;for(const e of V){const r=e.getBoundingClientRect(),q=calm.matches?1:Math.min(1,Math.max(0,-r.top/(r.height-h||1)));e.style.setProperty('--p',q.toFixed(4));e.style.setProperty('--in',calm.matches?1:Math.min(1,Math.max(0,1-r.top/h)).toFixed(4))}
for(const e of Y){const f=calm.matches?1:(h*(innerWidth<860?.94:.9)-e.getBoundingClientRect().top)/e.offsetHeight;e.style.setProperty('--f',Math.min(1,Math.max(0,f)).toFixed(4));e.classList.toggle('on',f>=0)}
S.forEach((e,i)=>{const n=S[i+1];if(!n||calm.matches)return e.style.setProperty('--k',0);const a=e.getBoundingClientRect(),b=n.getBoundingClientRect();e.style.setProperty('--k',Math.min(1,Math.max(0,1-(b.top-a.top)/a.height)).toFixed(3))})};
const ask=()=>{due||=requestAnimationFrame(run)};addEventListener('scroll',ask,{passive:true});addEventListener('resize',ask);calm.addEventListener('change',ask);run();
const eye=new IntersectionObserver(E=>{for(const e of E)if(e.isIntersecting&&!calm.matches)e.target.play().catch(()=>{});else e.target.pause()});for(const f of films){eye.observe(f);if(calm.matches)f.controls=true}}"""


# ---------- home ----------
GAME = "https://the-7-crowns.seven-crowns.workers.dev/"
ABOUT = [  # page, what it is, what it is made with
    ("routes", "Where will a receiver run? This model watches how the players move before the snap and predicts the path the receiver takes after it.", "TensorFlow and NFL player tracking data"),
    ("link-play", "Goals and assists miss the players who connect defense to attack. This study measures what those players did for Bayer Leverkusen in the 2023/24 season.", "Python, passing networks and pitch control"),
    ("college-football", "Pick the down, distance, field position, quarter and score. The app estimates the chance of winning with a pass, rush, punt or field goal.", "R Shiny and 270,112 Division I plays"),
    ("transfers", "Choose a club and the statistics it wants to improve. The app tries players in the squad, predicts how the team’s numbers would change, and suggests who to sign.", "Streamlit and Transfermarkt data"),
    ("nfl-success", "How many points does a team need to score, and how few can it allow? This report estimates the chance of eight wins, the playoffs and a Super Bowl.", "Logistic regression on 638 team seasons, 2000 to 2019")]
ART = [tree(False), thumb_link(), football(), pitch().replace('role="img"', 'aria-hidden="true"'), thumb_nfl()]
deck = "".join(f'<li style="--i:{i}"><a class="sheet s{i}" href="{n}.html"><div><h3>{dict(PROJECTS)[n]}</h3><p>{t}</p><p class="with">{w}</p><span class="go">Open</span></div><div class="art" aria-hidden="true">'
               + ART[i].replace("#f4f6f0", "var(--a)").replace("#ff8f7a", "var(--b)") + "</div></a></li>" for i, (n, t, w) in enumerate(ABOUT))


CAREER = [("Summers, 2018 and 2019", "Research Intern", "Drones and 3D printing"),
          ("2020", "Towson University", "B.S. Computer Science"),
          ("2021 to 2023", "Booz Allen Hamilton", "Data Science Consultant, analyzed network traffic using Python"),
          ("2024 to 2025", "Indiana University Indianapolis", "M.S. Applied Data Science, Sports Analytics"),
          ("2025 to now", "Keystone Sports Construction", "Developer Lead, hired as A.I. Specialist")]
path_so_far = "".join(f'<li><i></i><div><h3>{h}</h3><span class="when">{w}</span></div><p>{r}</p></li>' for w, h, r in CAREER)


def stop(head, text, extra=""):
    return f'<section class="stop" data-stop><div class="wrap"><div class="note"><h2>{head}</h2><p>{text}</p>{extra}</div></div></section>'


page("index", "Elliott Scott | Software developer and data scientist", "Elliott Scott is a software developer and data scientist in Phoenixville, Pennsylvania.", f"""<canvas id="sea" aria-hidden="true"></canvas>
<header class="hero" data-stop><div class="wrap"><!--nav--></div>
<div class="wrap say"><h1>Elliott Scott</h1><p>I’m a software developer and data scientist. I like making games, studying sports with data, and sailing.</p>
<div class="links"><a class="btn" href="#projects">Projects</a><a href="{GH}">GitHub</a><a href="{LI}">LinkedIn</a></div></div></header>
<main id="main">
{stop("Sailing", "In 2023 I sailed from North Carolina to Bermuda, then made the return passage up the Chesapeake Bay to Havre de Grace, Maryland. This is the island, drawn from its real coastline.")}
<section class="stop career" id="career" data-stop><div class="wrap"><div class="note"><h2>Career</h2><p>I’m from Baltimore, Maryland, and I live in Phoenixville, Pennsylvania.</p><ol>{path_so_far}</ol></div></div><p class="tag" id="tag"><b>From my internships</b>I predicted drone battery life and learned to design and print my own 3D parts.</p></section>
{stop("Soccer", "Soccer has been a big part of my life, first as a player and later as head coach of Susquehanna Football Club. Much of what I know about being a leader, I learned on the pitch.")}
<section id="projects"><div class="wrap"><h2>Sports Analysis Work</h2><ol class="deck">{deck}</ol></div></section>
{stop("Games and art", "I spend my spare time making new games and mods for fun. When I want a break from the screen, I paint or pick up my colored pencils.")}
<section class="crowns" id="games" data-p><div class="pin"><div class="wrap duo"><div class="words"><h2>The 7 Crowns</h2>
<p>It’s like playing D&amp;D with an AI. You say what happens, then roll for success. Anything is possible, and your adventure awaits!</p>
<p class="with">React and TypeScript, hosted on Cloudflare Workers</p>
<div class="links"><a class="btn" href="{GAME}">Open the game</a><a href="the-7-crowns.html">How it works</a></div>
<p class="small">The game asks for your email to sign you in. You play with your own OpenAI key.</p></div>
<div class="desk"><div class="book"><img src="assets/crowns-title.webp" width="1920" height="1020" alt="The 7 Crowns title page, shown as an open storybook on a candlelit desk"></div></div></div></div></section>
<section class="river" data-p><div class="pin"><video data-film poster="assets/water.jpg" muted loop playsinline preload="none" aria-label="Petals drifting down a Minecraft river at sunset"><source src="assets/water-loop-small.mp4" media="(max-width:860px)" type="video/mp4"><source src="assets/water-loop.mp4" type="video/mp4"></video>
<div class="wrap words"><h2>Water Currents</h2><p>A Minecraft shader mod that adds flowing water to the Complementary Unbound shaders. Rivers run downstream, around bends and under bridges.</p><p class="with">Java, Fabric and GLSL shaders</p><div class="links"><a class="btn" href="water-currents.html">Watch it</a></div></div></div></section>
<section class="dungeon" data-p><div class="pin"><div class="wrap duo"><div class="words"><h2>Pomodoro Dungeon</h2>
<p>A focus timer with a dungeon inside it. While you study, a small knight explores, fights and finds loot without any help. The longer you stay focused, the stronger the knight gets.</p>
<p class="with">TypeScript, three.js and Electron</p>
<div class="links"><a class="btn" href="pomodoro-dungeon.html">See more</a></div></div>
<div class="hall"><div class="floors" aria-hidden="true"><img src="assets/dungeon-crypt.webp" width="1440" height="810" alt="" loading="lazy"><img src="assets/dungeon-flooded.webp" width="1440" height="810" alt="" loading="lazy"><img src="assets/dungeon-forge.webp" width="1440" height="810" alt="" loading="lazy"></div>
<video data-film class="mini" src="assets/dungeon-widget.mp4" poster="assets/dungeon-widget.jpg" width="720" height="840" muted loop playsinline preload="none" aria-label="The timer at its small desktop size, counting down while a knight fights skeletons in a torchlit crypt"></video></div></div></div></section>
</main>""", "index.html", script=SCROLL, sea=True)

# ---------- the 7 crowns ----------
page("the-7-crowns", "The 7 Crowns | Elliott Scott", "How The 7 Crowns works: an AI fantasy game that runs in the browser on Cloudflare.", f"""<header class="green page"><div class="wrap"><!--nav-->
<h1>The 7 Crowns</h1><p class="lead">It’s like playing D&amp;D with an AI. You say what happens, then roll for success.</p><div class="links"><a class="btn" href="{GAME}">Open the game</a></div>
<div class="stage"><img src="assets/crowns-title.webp" width="1920" height="1020" alt="The 7 Crowns title page, shown as an open storybook on a candlelit desk"></div></div></header>
<main id="main"><section><div class="wrap">{split("What happens in a turn", "You type what you want to do. The game sends it to an OpenAI model along with the parts of the world that matter right then, such as where you are and who is with you.", "The model judges how hard the action is, but it doesn’t roll the dice. The game’s own code does that, so the AI can’t decide whether you got lucky.", "The model answers with structured data as well as prose. It can give you an item, reveal a place or start a fight, but only by choosing from a fixed list of actions. Each answer is checked against a schema before the world changes.")}
<div class="rule">{split("Keeping the world consistent", "Places and roads are stored as a graph, so a road someone tells you about joins up with the rest of the map. Characters remember what they have seen and heard, and they don’t all know the same things.", "AI requests go through a queue. Whatever the player is waiting for goes first, and background work fits in around it.")}</div>
<div class="rule">{split("Hosting", "The game runs in the browser, and Cloudflare serves the files. A small Cloudflare Worker sits behind it to store saves and pass requests on to OpenAI.", "Cloudflare Access handles sign-in by emailing a one-time code. The Worker checks that sign-in on every request and uses it to find the player’s saves in R2, which is Cloudflare’s file storage.", "Every save has a version tag. If the game is open on two devices, the Worker refuses a save from the one that has fallen behind, so it can’t overwrite newer progress.", "Players use their own OpenAI key. It stays in their browser, and the Worker passes it along without storing it.")}</div>
<div class="rule">{split("Built with", "React, TypeScript, Zustand, Zod and Vite, on Cloudflare Workers, Access and R2. There is also a desktop version made with Electron.")}</div>
<div class="more rule"><a href="index.html#games">Games</a><a href="water-currents.html">Next: Water Currents</a></div></div></section></main>""")

# ---------- water currents ----------
page("water-currents", "Water Currents | Elliott Scott", "A Minecraft shader mod that adds flowing water to the Complementary Unbound shaders.", f"""<header class="green page"><div class="wrap"><!--nav-->
<h1>Water Currents</h1><p class="lead">A Minecraft shader mod that adds flowing water to the Complementary Unbound shaders. Each river gets a current that follows its shape.</p>
<div class="stage"><video src="assets/water-currents.mp4" poster="assets/water.jpg" controls playsinline preload="metadata" width="1920" height="1080" aria-label="Trailer showing rivers, bridges, petals and underwater particles following the current"></video><figure><figcaption>Filmed in a copy of my world, with extra petals added so the current is easy to see. Music: Echo in the Wind by Aaron Cherof.</figcaption></figure></div></div></header>
<main id="main"><section><div class="wrap">{split("How it works", "The mod reads the water around the player in cells four blocks wide and works out which cells belong to the same river. A pond beside the river stays still.", "It then gives every cell in the river a number, like a height on a hill, and the current runs from high to low. The whole river is worked out together, so the water turns gradually through bends, keeps going under bridges and meets again after an island.", "The directions go to the graphics card as a small texture. The shader reads it to move the water’s surface, and the drifting particles follow the same directions.")}
<div class="rule">{split("Keeping it fast", "Minecraft updates 20 times a second and can’t wait for any of this. Each update scans at most 256 cells and aims to stop within 0.75 milliseconds. The solving happens on a background thread, at most once a second.", "It only changes how water looks. Boats, swimming and the server are untouched.")}</div>
<div class="rule">{split("Working with the shaders", "The original shader pack is never edited. When it loads, the mod checks that it is the exact version it was made for, then loads a patched copy in its place. Take the mod out and the original loads again.")}</div>
<div class="rule">{split("Built with", "Java and GLSL, with Fabric, Mixin and Iris. Complementary Unbound itself is made by Complementary Development, and gives the film its lighting.")}</div>
<div class="more rule"><a href="index.html#games">Games</a><a href="pomodoro-dungeon.html">Next: Pomodoro Dungeon</a></div></div></section></main>""")

# ---------- pomodoro dungeon ----------
page("pomodoro-dungeon", "Pomodoro Dungeon | Elliott Scott", "A focus timer for Windows with a 3D dungeon inside it.", f"""<header class="green page"><div class="wrap"><!--nav-->
<h1>Pomodoro Dungeon</h1><p class="lead">A focus timer for Windows with a 3D dungeon inside it. It sits in a corner of the desktop while you study.</p>
<div class="stage"><video src="assets/pomodoro-dungeon.mp4" poster="assets/dungeon-poster.jpg" controls playsinline preload="metadata" width="1920" height="1080" aria-label="The knight exploring, fighting two bosses, dying and returning, then the campfire screen shown during a break"></video><figure><figcaption>Recorded in the app. The study history is sample data. No sound.</figcaption></figure></div></div></header>
<main id="main"><section><div class="wrap">{split("How it works", "Start a session and the knight sets off alone through crypts, flooded halls, catacombs and a forge, with a boss at the end of each one.", "Staying focused makes the knight stronger: half again as strong after 25 minutes, and twice as strong after 50. A long pause wears some of that away.", "When the knight falls, the next attempt starts a little stronger.")}
<div class="rule">{split("On your break", "The knight rests at a campfire while you see how long you studied and what happened in the dungeon. Study time earns points for upgrades.", '<img class="shot" src="assets/dungeon-upgrades.webp" width="1600" height="900" alt="The campfire screen with the upgrades panel open" loading="lazy">')}</div>
<div class="rule">{split("Under the hood", "The dungeon is a simulation that knows nothing about how it is drawn. It moves in fixed steps and uses seeded random numbers, so the same seed always gives the same levels and the same fights.", "That lets it run faster than real time. If the window was hidden or the computer was asleep, the dungeon works through the steps it missed when you come back.", "The timer compares two clocks: one that keeps going while the computer sleeps, and one that nobody can change. Together they show how much time really passed, so moving the computer’s clock forward doesn’t add study time.", "Each save goes to a temporary file first and is then swapped into place, so a crash can’t leave half a save behind.")}</div>
<div class="rule">{split("Built with", "TypeScript, three.js and Electron. Every model, texture, sound and level is made by the app’s own code.")}</div>
<div class="more rule"><a href="index.html#games">Games</a><a href="routes.html">Next: Predicting NFL receiver routes</a></div></div></section></main>""")

# ---------- routes ----------
plays = [dict(who=r["who"], game=r["game"].replace(" v ", " against "), pre=[[round(a, 1), round(b, 1)] for a, b in r["pre"][-40:]],
              act=[[round(a, 2), round(b, 2)] for a, b in r["act"]], pred=[[round(a, 2), round(b, 2)] for a, b in r["pred"]]) for r in R["routes"]]
miss = [sum(math.dist(a, b) for a, b in zip(r["act"], r["pred"])) / len(r["act"]) for r in R["routes"]]
print("average miss", round(sum(miss) / 10, 2), [round(m, 1) for m in miss])
loss = {n: y for n, y in R["loss"]}
ly = lambda v: 60 - (math.log10(v) - .8) / 1.8 * 56
lp = lambda ys: path([(i * 140 / 179, ly(v)) for i, v in enumerate(ys)])
chart = (f'<figure><svg viewBox="-13 0 176 72" role="img" aria-label="Training and validation loss falling over 180 epochs"><g font-size="4.2" fill="#51646c">'
         + "".join(f'<path d="M0 {ly(v):.1f}H140" stroke="#dde5e8" stroke-width=".4"/><text x="-3" y="{ly(v) + 1.4:.1f}" text-anchor="end">{v}</text>' for v in (10, 30, 100, 300))
         + f'<text x="0" y="70">Epoch 1</text><text x="140" y="70" text-anchor="end">180</text></g><path d="{lp(loss["Validation Loss"])}" fill="none" stroke="#ff8f7a" stroke-width=".7"/><path d="{lp(loss["Training Loss"])}" fill="none" stroke="#0b5a70" stroke-width="1"/>'
         f'<text x="142" y="{ly(loss["Validation Loss"][-1]) - 1:.1f}" font-size="4.2" fill="#c0442f">Validation</text><text x="142" y="{ly(loss["Training Loss"][-1]) + 3:.1f}" font-size="4.2" fill="#0b5a70">Training</text></svg><figcaption>Mean squared error, on a log scale.</figcaption></figure>')
project("routes", "Predicts a receiver’s route from player movement before the snap.",
        [("Open the Kaggle notebook", KAGGLE)],
        """<div class="play" id="plays" role="group" aria-label="Choose a play"></div>
<svg class="field" id="f" role="img" aria-label="The chosen route on a football field"></svg>
<div class="run"><button class="btn" id="go">Play</button><input type="range" id="t" min="0" step="1" aria-label="Time after the snap"><output id="gap"></output></div>
<figure><figcaption><span class="key"></span>Route he ran <span class="key o"></span>Route the model predicted</figcaption></figure>""",
        split("How it works", "The data is Next Gen Stats tracking from the NFL Big Data Bowl, weeks 1 to 6. It records every player’s position ten times a second.",
              "The model is a sequence-to-sequence LSTM built in TensorFlow. One layer reads the movement before the snap and compresses it. Two more unroll that into a position for every moment after it.",
              "It is trained on the squared distance between predicted and actual positions, and stops when the validation plays no longer improve.")
        + '<div class="split rule"><h2>Results</h2><div>' + f"<p>On these ten plays the prediction is {sum(miss) / 10:.1f} yards from the receiver on average. It is closest on short routes, such as Cooper Kupp’s at {min(miss):.1f} yards, and furthest off for Zack Moss and Marquise Goodwin, who both broke hard toward the sideline.</p><br>{chart}</div></div>",
        "A sequence-to-sequence neural network that predicts NFL receiver routes from pre-snap tracking data, with ten plays to replay.",
        "const P=" + json.dumps(plays, separators=(",", ":")) + r""";
{const $=i=>document.getElementById(i),f=$('f'),t=$('t'),go=$('go');let p,timer;
const d=a=>a.length?'M'+a.map(q=>q[0]+' '+(53.3-q[1]).toFixed(2)).join('L'):'';
$('plays').innerHTML=P.map((q,i)=>`<button data-i="${i}">${q.who+(P.filter(z=>z.who==q.who).length>1?', '+q.game.split(' against ')[1]:'')}</button>`).join('');
function view(){const n=innerWidth<700?34:64,all=[...p.act,...p.pred],xs=all.map(q=>q[0]),mid=(Math.min(...xs)+Math.max(...xs))/2,ys=all.map(q=>53.3-q[1]),y1=Math.min(...ys),y2=Math.max(...ys),h=Math.max(28,y2-y1+8),y0=Math.min(Math.max((y1+y2-h)/2,-1),54.3-h),w=Math.max(n,Math.max(...xs)-Math.min(...xs)+8);
 let x0=Math.min(Math.max(mid-w/2,-2),122-w),g='';
 for(let x=10;x<=110;x+=10)g+=`<path class="yard" d="M${x} 0V53.3"/>`;
 for(let x=20;x<=100;x+=10)g+=`<text class="no" x="${x}" y="${y0+h-1.6}" text-anchor="middle">${50-Math.abs(60-x)}</text>`;
 g+='<path class="los" d="M10 0V53.3M110 0V53.3M0 0H120V53.3H0Z" fill="none"/>';
 f.setAttribute('viewBox',`${x0} ${y0} ${w} ${h}`);
 f.innerHTML=g+`<path id="a0" d="${d(p.pre)}" fill="none" stroke="#f4f6f0" stroke-opacity=".45" stroke-width=".22"/><path id="b" class="guess"/><path id="a" class="ran"/><circle id="bd" r=".6" fill="#ff8f7a"/><circle id="ad" r=".75" fill="#f4f6f0"/>`}
function draw(){const n=+t.value,a=p.act[n],b=p.pred[n];$('a').setAttribute('d',d(p.act.slice(0,n+1)));$('b').setAttribute('d',d(p.pred.slice(0,n+1)));
 for(const[i,q]of[['ad',a],['bd',b]]){$(i).setAttribute('cx',q[0]);$(i).setAttribute('cy',53.3-q[1])}
 $('gap').textContent=`${(n/10).toFixed(1)} s, ${Math.hypot(a[0]-b[0],a[1]-b[1]).toFixed(1)} yards apart`}
function stop(){clearInterval(timer);timer=0;go.textContent='Play'}
function pick(i){stop();p=P[i];t.max=p.act.length-1;t.value=t.max;document.querySelectorAll('#plays button').forEach((b,n)=>b.setAttribute('aria-pressed',n==i));f.setAttribute('aria-label',`${p.who}, ${p.game}`);view();draw()}
$('plays').onclick=e=>e.target.dataset.i&&pick(+e.target.dataset.i);
t.oninput=()=>{stop();draw()};
go.onclick=()=>{if(timer)return stop();if(+t.value>=+t.max)t.value=0;go.textContent='Pause';timer=setInterval(()=>{t.value=+t.value+1;draw();if(+t.value>=+t.max)stop()},100)};
addEventListener('resize',()=>{view();draw()});pick(5)}""")

# ---------- link play ----------
project("link-play", "A study of the players who connect defense and attack, using Bayer Leverkusen’s 2023/24 season.",
        [("Read the paper", "Quantifying%20Link%20Play%20in%20Soccer.pdf"), ("Slides", "Quantifying%20the%20Link%20Player%20in%20Soccer.pptx")],
        f'<h3 style="margin-bottom:22px">Average passes in the build-up to a shot</h3>{bars([(n, v, v) for n, v in PASSES])}<figure><figcaption>Rounded, top eight players. Data: Hudl StatsBomb.</figcaption></figure>',
        '<h2>Method</h2><div class="three"><div><h3>Passing network</h3><p>Who passes to whom, and how connected each player is.</p></div><div><h3>Space</h3><p>The area of the pitch each player is closest to.</p></div><div><h3>Pass efficiency</h3><p>Pass Voronoi Efficiency combines a player’s space with how far his passes move toward goal.</p></div></div>'
        + '<div class="rule">' + split("Findings", "Granit Xhaka made the most passes before a shot, but scored lower on efficiency because more of his passes kept possession than moved forward.",
              "Exequiel Palacios and Jonas Hofmann had high efficiency scores.")
        + '</div>',
        "A study of link play in soccer using passing networks and pitch control on Bayer Leverkusen's 2023/24 season.")

# ---------- college football ----------
project("college-football", "Estimates the chance of winning by play type and game situation.",
        [("Open the app", SHINY), ("Read the article", IU)],
        f'<h3 style="margin-bottom:22px">Plays modeled, by type</h3>{bars([(n, v, f"{v:,}") for n, v in PLAYS], 0)}<figure><figcaption>270,112 plays, selected from 1.6 million rows of play-by-play data, 2021 to 2024.</figcaption></figure>',
        split("How it works", "Passes, rushes, punts and field goals each have their own model.",
              "Each is a logistic regression on yards to the end zone, down, distance, quarter and score difference.",
              "The R Shiny app shows the estimate for a chosen situation and the number of plays of each type.")
        + '<div class="rule">' + split("Limits", "The model uses the quarter but not the time remaining.") + "</div>",
        "An R Shiny app that estimates college football win probability by play type from 270,112 plays.")

# ---------- transfers ----------
project("transfers", "Suggests transfer targets for a club based on the statistics it wants to improve.",
        [("Open the app", STREAM), ("Code on GitHub", REPO)],
        f'<figure style="max-width:900px;margin-inline:auto">{pitch()}</figure>',
        split("How it works", "A decision tree is trained on 3,147 squads from 474 clubs, 2012 to 2025. Each squad is one goalkeeper, seven defenders, six midfielders and five attackers.",
              "The app replaces a current player with a candidate, predicts the change in the team’s statistics, and ranks the results.")
        + '<div class="rule">' + split("Data", '<p>The data comes from a public <a href="https://www.kaggle.com/datasets/davidcariboo/player-scores">Transfermarkt dataset on Kaggle</a>.</p>') + "</div>",
        "A Streamlit app that recommends soccer transfers by testing players in a club's squad.")

# ---------- nfl success ----------
project("nfl-success", "Models a team’s chance of a winning record, a playoff place and a Super Bowl, using 638 team seasons from 2000 to 2019.",
        [("Read the full report", "nfl-success-report.html"), ("Slides", "Modelling%20Success%20in%20the%20NFL.pdf")],
        """<div class="calc"><div><div class="odds"><div><strong id="w"></strong>chance of at least 8 wins</div><div><strong id="o"></strong>chance of the playoffs</div></div>
<label for="pf">Points scored in the season <output id="pfo"></output></label><input type="range" id="pf" min="160" max="600" value="380">
<label for="pa">Points allowed <output id="pao"></output></label><input type="range" id="pa" min="170" max="510" value="340"></div>
<svg id="m" viewBox="-8 -3 116 94" role="img" aria-label="Chart of points scored against points allowed, with lines where the chance of eight wins is 10, 50 and 90 percent"></svg></div>""",
        split("How it works", "Each measure of success has its own logistic regression: at least eight wins, a playoff place, and a Super Bowl win.",
              "The first two use points scored and points allowed. The Super Bowl model also uses wins.",
              )
        + '<div class="split rule"><div><h2>Super Bowl</h2><p>A 16-win season gives about a one in five chance.</p></div><figure><img src="assets/nfl-superbowl.png" width="700" height="432" loading="lazy" alt="Line chart of Super Bowl probability rising from near zero at 8 wins to about 20 percent at 16 wins"><figcaption>Chance of winning the Super Bowl by regular-season wins, from the report.</figcaption></figure></div>',
        "Logistic regression on 638 NFL team seasons, with a calculator for winning seasons and playoff odds.",
        r"""{const $=i=>document.getElementById(i),s=1/(1+Math.exp(0)),P=(c,f,a)=>1/(1+Math.exp(-(c[0]+c[1]*f+c[2]*a)));
const W=[1.532309,.040132,-.04266],O=[-.371117,.030934,-.033448],X=v=>(v-160)/4.4,Y=v=>80-(v-170)/4.25;
const at=(q,f)=>(Math.log(q/(1-q))-W[0]-W[1]*f)/W[2],pc=v=>v>.995?'>99%':v<.005?'<1%':Math.round(v*100)+'%';
const line=(q,o)=>`<path d="M${X(160)} ${Y(at(q,160))}L${X(600)} ${Y(at(q,600))}" stroke="#f4f6f0" stroke-width="${o}" clip-path="url(#c)"/>`;
const lab=(q,f)=>`<text x="${X(f)}" y="${Y(at(q,f))}" ${q<.5?'text-anchor="end" dx="-2"':'dx="2.2" dy="4"'}>${q*100}%</text>`;
$('m').innerHTML=`<defs><clipPath id="c"><rect width="100" height="80"/></clipPath></defs><rect width="100" height="80" fill="#0f6178"/>${line(.1,.35)+line(.5,.9)+line(.9,.35)}<g fill="#f4f6f0" font-size="3.6">${lab(.1,330)+lab(.5,390)+lab(.9,455)}<text x="0" y="88">160</text><text x="100" y="88" text-anchor="end">600</text><text x="50" y="88" text-anchor="middle">Points scored</text><text transform="rotate(-90)" x="-40" y="-3" text-anchor="middle">Points allowed</text></g><circle id="d" r="2.4" fill="#ff8f7a"/>`;
function draw(){const f=+$('pf').value,a=+$('pa').value;$('pfo').textContent=f;$('pao').textContent=a;$('w').textContent=pc(P(W,f,a));$('o').textContent=pc(P(O,f,a));$('d').setAttribute('cx',X(f));$('d').setAttribute('cy',Y(a))}
$('pf').oninput=$('pa').oninput=draw;draw()}""")

# ---------- old addresses ----------
for old, new in (("about", "index.html#career"), ("projects", "index.html#projects")):
    (ROOT / f"{old}.html").write_text(f'<!doctype html><html lang="en"><meta charset="utf-8"><title>Elliott Scott</title><meta http-equiv="refresh" content="0;url={new}"><link rel="canonical" href="{SITE}"><a href="{new}">Continue to Elliott Scott’s site</a></html>\n', encoding="utf-8")
(ROOT / "favicon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0b5a70"/><path d="M8 25V15l15-8" fill="none" stroke="#f4f6f0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><circle cx="23.5" cy="22.5" r="3" fill="#ff8f7a"/></svg>', encoding="utf-8")
