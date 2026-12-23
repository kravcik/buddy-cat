# buddy-cat

ASCII kočička vedle promptu v Claude Code. Když Claude pracuje, vrtí ocasem, po deseti minutách nečinnosti usne a občas něco řekne. Reaguje i na chyby, konflikty v gitu a docházející kontext.

```
             ______
           />      7
           |  _  _ |
   _      /\_= x =/
  | |    /        |
  | |   /   \    /
  | |  |    | | |
  | \__|    | | |
   \___\_____\_)_)
```

## Instalace

Potřebuješ Claude Code 2.1.275 nebo novější (`claude --version`, aktualizace přes `claude update`). Vyzkoušeno na 2.1.355.

V terminálu spusť `claude` a do promptu napiš:

```
/plugin install kravcik-buddy-cat --marketplace kravcik/buddy-cat
```

1. Na dotaz `Add marketplace?` odpověz `y`.
2. Rozsah nech na **user** a potvrď Enterem. Kočka pak bude ve všech projektech.

Kočka naskočí hned, restart není potřeba.

Totéž jde i přímo ze shellu, kočka se pak objeví v nově spuštěném Claude Code:

```
claude plugin install kravcik-buddy-cat --marketplace kravcik/buddy-cat
```

**Desktopová aplikace:** **+** vedle promptu → **Plugins** → **Add marketplace** → `kravcik/buddy-cat` → **Add plugin**.

## Používání

`/kocka` – kočka hned něco řekne. Jinak se ozve sama jednou za 3 až 8 minut.

## Aktualizace

```
claude plugin marketplace update buddy-cat
claude plugin update kravcik-buddy-cat@buddy-cat
```

Potom restartuj Claude Code.

## Vypnutí a odinstalace

```
claude plugin disable kravcik-buddy-cat@buddy-cat
claude plugin enable kravcik-buddy-cat@buddy-cat
claude plugin uninstall kravcik-buddy-cat@buddy-cat
```

## Když něco nefunguje

- **Kočka není vidět:** v terminálu se kreslí jen ve fullscreen režimu Claude Code. Ověř také, že `claude plugin list` ukazuje `kravcik-buddy-cat@buddy-cat` jako `enabled`. V moc úzkém okně se kočka nekreslí, rozšiř ho.
- **Je vidět jen horní část kočky:** okno je nízké, zvětši ho.
- **Místo kočky je na chvíli text:** bublina se vedle ní nevešla, zvětši okno.
- **Instalace hlásí chybu přístupu:** je-li repozitář soukromý, musíš do něj mít na GitHubu přístup a v počítači nastavené přihlášení ke Gitu. Ověříš to příkazem `git ls-remote https://github.com/kravcik/buddy-cat`.

## Úpravy

Hlášky jsou v `hooks/quotes.ts`. Rozpracovanou verzi spustíš z naklonované složky:

```
claude --plugin-dir .
claude plugin test .
```

Před vydáním zvyš `version` v `.claude-plugin/plugin.json`, jinak se změna k ostatním přes aktualizaci nedostane.
