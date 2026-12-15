# AJ Hub

Studijní portál na písemku z angličtiny (2AJ212, Business English) ve stylu hry:
testy ve formátu Moodlu generované Claudem, slovíčka s rozestupovým opakováním,
příručka, pokrok, XP, levely, denní úkoly, odznaky a boss fight.

Pokrok se ukládá jen v prohlížeči (localStorage), není tu databáze ani účty.

## Spuštění lokálně

```bash
npm install
cp .env.example .env.local   # doplň ANTHROPIC_API_KEY
npm run dev
```

## Nasazení na Vercel

1. Na vercel.com se přihlas přes GitHub a zvol **Add New → Project**, importuj toto repo.
2. V **Environment Variables** nastav:
   - `ANTHROPIC_API_KEY` – klíč z Anthropic Console
   - `ACCESS_CODE` – libovolný kód, kterým odemkneš generování nových úloh
   - volitelně `CLAUDE_MODEL`, `DAILY_TASK_LIMIT`
3. **Deploy**. Každý další push do `main` web sám přenasadí.

Slovíčka, příručka a hra fungují bez kódu. Nové úlohy od Claude se generují jen po
zadání `ACCESS_CODE` (Testy → pole nahoře). Kód se pamatuje v prohlížeči.

Na Vercelu není trvalý disk, denní limit se proto počítá jen v paměti běžící instance
a je orientační. Hlavní ochrana je přístupový kód. V Anthropic Console si nastav
i měsíční limit výdajů.

## Zásoba předgenerovaných úloh

`data/pool/*.json` je zásoba úloh, ze které se test skládá zdarma, bez volání Claude.
V repu je prázdná. Naplníš ji lokálně (s běžícím `npm run dev` a vyplněným klíčem):

```bash
npm run pool -- --count 6
```

Soubory pak commitni, ať je má i nasazený web.
