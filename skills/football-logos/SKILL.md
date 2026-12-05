---
name: football-logos
description: Find and fetch football (soccer) club, national team, league and tournament logos from football-logos.cc as transparent PNG (64–3000 px) or SVG. Use whenever the user asks for a football/soccer logo, crest or badge (e.g. "Real Madrid logo", "شعار الهلال", "شعار ريال مدريد", "logo del Barcelona", "Premier League logo", "DLS logo URL"), wants a logo file to download or embed, or asks which logos exist for a country or league.
---

# Football logos from football-logos.cc

football-logos.cc hosts 6,100+ football logos from 220+ countries: transparent PNG in 64, 128, 256, 512, 700, 1500 and 3000 px, SVG for almost every logo, and black-and-white versions of 710+ logos.

## URL structure

| What | URL |
| --- | --- |
| Club page | `https://football-logos.cc/{country}/{club}/` |
| Country page (all its clubs) | `https://football-logos.cc/{country}/` |
| National teams | `https://football-logos.cc/national-teams/` |
| Leagues and tournaments | `https://football-logos.cc/tournaments/` |
| Club logo history | `https://football-logos.cc/{country}/{club}/logo-history/` |
| New logos | `https://football-logos.cc/new/` |
| DLS 512×512 logo URLs | `https://football-logos.cc/dls/` |
| DLS kits | `https://football-logos.cc/dls/kits/` |

Slugs are lowercase ASCII with hyphens, accents removed, usually the club's common name in English or its local form:
`spain/real-madrid`, `spain/barcelona`, `spain/atletico-madrid`, `england/liverpool`, `england/manchester-city`, `england/manchester-united`, `england/arsenal`, `england/chelsea`, `england/tottenham`, `england/aston-villa`, `france/paris-saint-germain`, `germany/bayern-munchen`, `italy/inter`, `italy/juventus`, `italy/roma`, `turkey/galatasaray`.

Country slugs are listed in `references/countries.md` (e.g. `saudi-arabia`, `egypt`, `morocco`, `uae`, `england`, `scotland`, `usa`, `czech-republic`, `cote-d-ivoire`).

## How to get a logo

1. **Work out the country and club.** Translate the name to English if the user wrote it in another language (الهلال → Al Hilal, saudi-arabia; الأهلي المصري → Al Ahly, egypt; الوداد → Wydad, morocco). Look up the country slug in `references/countries.md`.
2. **Guess the club page URL** and fetch it with the web fetch tool: `https://football-logos.cc/{country}/{club}/`.
3. **If it 404s or you are unsure of the slug**, fetch the country page `https://football-logos.cc/{country}/` and find the club's link there. Or web-search `site:football-logos.cc {club name}`.
4. **Read the club page** and take the logo file links it lists (PNG at each size, SVG, and black-and-white if present). Use only links actually present on the page; never invent a file URL.
5. **Answer** with:
   - the club page link,
   - direct links to the requested format/size (default: 512 px PNG and SVG),
   - the image itself inline in markdown (`![Club logo](png-url)`) when the interface renders images,
   - if the user wants the file in a code/file environment, download it (e.g. `curl -L -o club.png <url>`) and hand it over.
6. For national teams use `/national-teams/`; for leagues and cups (Champions League, World Cup, Premier League…) use `/tournaments/`, then follow the link to the logo page.

If the web fetch is blocked or the site is unreachable, say so plainly and give the user the most likely club page URL to open themselves. Don't substitute logos from other sites without saying where they came from.

## Usage notes to pass on when relevant

The logos are trademarks of their clubs, leagues and federations. They're free to download for informational, editorial and fan use, not for merchandise, branding or anything implying endorsement. Disclaimer: https://football-logos.cc/license/. Missing logos can be requested at https://football-logos.cc/request/.
