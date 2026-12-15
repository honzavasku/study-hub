# Procvičování na zkoušky pro VŠE (jako Umíme česky, ale pro VŠE)

## Co to je
Webovka pro studenty VŠE napojená na Claude. Testy ve stylu vzorových testů v Moodlu, ale Claude je pokaždé vygeneruje nové. Určeno hlavně na učení před zkouškami.

## Předměty
- Nejen angličtina: také mikroekonomie, španělština a další předměty VŠE
- Každý předmět má vlastní formát testů podle vzorových testů z Moodlu

## Funkce
- Generování nových testů ve stejném formátu jako vzorové testy z Moodlu
- Vyhodnocení a vysvětlení správných odpovědí
- Listening (angličtina, španělština): Claude vygeneruje text nahrávky a otázky, nahrávka se namluví přes ElevenLabs (text-to-speech) a student si ji přehraje v testu
- Vygenerované audio ukládat (cache), aby se za stejný test neplatilo znovu

## Stack
- Next.js + Claude API (nasazení např. na Vercel)
- ElevenLabs API pro namluvení listeningu

## První kroky
1. Vybrat první předmět (nejlépe angličtina, kvůli listeningu)
2. Sehnat vzorové testy z Moodlu jako předlohu formátu
3. Prototyp: vygenerovat jeden test a zobrazit ho na stránce

## Pravidla pro Claude
- Když máš nápad na projekt, zeptej se uživatele otázkou s možnostmi místo toho, abys rozhodl sám.
- Testy musí být nově vytvořené, nekopírovat materiály kurzů.
- Správnost obsahu (hlavně u ekonomie) musí jít ověřit; AI generované otázky mohou mít chybný klíč.
