# Mistrzowie Gry - Codex Pack 1.1 (2026-12-28)

Pakiet WYŁĄCZNIE repozytoryjny dla MarcinTomkiewicz/mistrzowie-gry. Nie instaluje pluginu ECC, nic nie wysyła do usług zewnętrznych, nie instaluje zależności i nie zmienia globalnego Codexa. Inspiracja: Affaan Mustafa i współtwórcy, Everything Claude Code (https://github.com/affaan-m/everything-claude-code), analizowana rewizja 292c2a2396ab88bf441be853fc5fbcd9a6ac6714. Procedury są napisane dla MG, nie są kopią całego upstream. Punkt odniesienia MG: master 55178e40c2ce3d85ab575cd7c05da966c64a3663. Stałe zakazy z AGENTS.md pozostały nienaruszone.

## Instalacja (Marcin, nie Codex)

W PowerShell, w root repozytorium po pobraniu instalatora:
    node "$HOME\Downloads\MG-Codex-Pack.mjs"

Opcjonalnie: dodaj --plan, aby sprawdzić, co zmieni instalator bez zapisu.
--list pokazuje manifest; --show <ścieżka> pokazuje pełny tekst konkretnego pliku.
Instalator porównuje istniejące pliki z dokładnie znaną wersją bazową (ignoruje tylko BOM oraz CRLF/LF). W przypadku konfliktu nie zapisuje żadnego pliku; nie wymuszaj nadpisania własnych zmian. Ponowne uruchomienie na tej samej wersji jest idempotentne. Nie robi commitów ani backupów ZIP.

Przejrzyj zmiany w Git Changes. Uporządkuj je ręcznie przed pierwszym coding taskiem; jeżeli są jeszcze niezatwierdzone, trzeba jawnie uzgodnić oczekiwane dirty paths. Uruchom nową konwersację Codex w tym repo. W obsługiwanym lokalnym Codex CLI sprawdź /hooks i ręcznie zaufaj tylko nowym znanym hookom. Nie włączaj obejścia trust. Nie każdy host/wersja/IDE wykonuje wszystkie hook events. Agent ma zawsze wykonać manualną bramkę, jeśli hook nie działa. Zasady AGENTS.md oraz skille obowiązują niezależnie.

## Skille

| Skill | Kiedy |
|---|---|
| mg-codex-executor | Jeden task wykonawczy; routing, bez auto-review acceptance |
| mg-codex-review-repair | Zamknięta lista niezależnego review |
| mg-codex-gateguard | Dokładny zakres i dowody przed edycją |
| mg-codex-search-first | Szukanie istniejących właścicieli i API przed nowym kodem |
| mg-codex-change-impact | Callery, kontrakty, wpływ na zachowanie i granice |
| mg-codex-contract-first | RPC, Edge, typy, auth, blokery/handoff do Migratora |
| mg-codex-angular | Angular, PrimeNG, SSR, forms, naming |
| mg-codex-ui | Inherit Legacy Style, produkcyjne analogi, layout, dostępność |
| mg-codex-verification | Realny build, receipt i final audit |
| mg-codex-regression | Mały rzeczywisty regresyjny test, nie generowanie coverage |
| mg-codex-format-lint | Tylko zmienione pliki i istniejące lokalne narzędzia |
| mg-codex-learning | Liczniki lokalne i propozycja lekcji do zatwierdzenia |
| mg-codex-context | Kontekst i przeniesienie taska bez rozdmuchiwania rozmowy |
| mg-codex-security | Auth, wrażliwe dane, SSR, backend boundaries |
| mg-codex-i18n | Transloco i chronione copy |
| mg-codex-seo | Public pages, SSR i SEO według istniejących wzorców |
| mg-codex-rule-maintenance | Aktualizacja instrukcji tylko dla jawnego taska |
| mg-codex-evidence-agent | Opcjonalna jedna ograniczona pomoc read-only |

Repo ma dwie opcjonalne role lokalnych native subagents: mg_evidence i mg_quality_reader. Nie są dwiema stałymi konwersacjami, nie wykonują implementacji i nie zastępują osobnego Reviewera. Skille opisują procedurę, a nie odrębne stale działające procesy.

## Przepływ i prawdziwe bramki

1. Read-only preflight, Search First, Change Impact, Contract First, właściwy wzorzec UI; zakres dokładnych ścieżek przed pierwszą edycją.
2. Jeden executor, tylko żądany rezultat. Brak improwizacji, fallbacków i nadprogramowych funkcji.
3. Dla realnego błędu minimalny test regresyjny, jeśli można go sensownie wykonać. Zwykła implementacja nie generuje masowych speców.
4. Format i lint ograniczone do zmienionych ścieżek i zainstalowanych skonfigurowanych narzędzi. Brak narzędzia = NOT AVAILABLE, bez automatycznej instalacji.
5. Quality Gate wykonuje rzeczywiste lokalne polecenia. PASS to tylko przejście mechanicznych kontroli, nie semantyczna akceptacja. Niezależny Reviewer i user smoke nadal obowiązują.
6. Git, operacje produkcyjne, deploy i decyzja commit/accept ręczne.

Przykład CLI, wykonywany przez Codex, nie przez Marcina przy każdym tasku:
    node scripts/mg-quality-gate.mjs preflight --kind angular --file src/app/example.ts --read AGENTS.md --read src/app/example.ts
    node scripts/mg-quality-gate.mjs format --ticket <ticket>
    node scripts/mg-quality-gate.mjs verify --ticket <ticket>
    node scripts/mg-quality-gate.mjs receipt --ticket <ticket>

Dodaj --ticket z UserPromptSubmit do preflight, jeżeli hook go przekazał. Można powtórzyć --file, --read, --expected-dirty (tylko zatwierdzone przez usera), --ui-analogue. --ssr uruchamia drugi build, --test <ścieżka.spec.ts> można powtórzyć; --require-regression nie pozwala uzyskać receipt bez testu. Dla dużego zakresu użyj `preflight --kind angular --manifest-stdin` i przekaż UTF-8 JSON przez stdin (klucze `file`, `read`, opcjonalnie `ui-analogue`, `expected-dirty`; wartości to tablice dokładnych ścieżek względnych). Nie mieszaj flag ścieżek CLI z manifestem ani nie umieszczaj całego manifestu w argumencie procesu. Przykład PowerShell jest w `mg-codex-gateguard`. Format i lint dzielą długie listy dokładnych ścieżek na bezpieczne partie; błąd którejkolwiek blokuje PASS. Zmiany root `package.json`/`package-lock.json` wymagają kind angular; aktualizacja frameworka wymaga także `--ssr`. Dokładne polecenia i statusy są w skryptach i skillach. Kontroluj lifecycle aktualnych npm scripts przed uruchomieniem; skrypt nie jest sandboxem. Bramka nie wykonuje npm ci, deploy ani aktualizacji zależności.

## Co wymusza mechanika, a czego nie może dowieść

- Hook UserPromptSubmit notuje hash stanu dirty files i podaje ticket; PreToolUse blokuje rozpoznane zakazane polecenia oraz apply_patch poza dokładnym zakresem. Stop sprawdza aktualny receipt i format Status; najwyżej raz prosi o kontynuację. Obsługiwane zdarzenia, shell i trust zależą od hosta.
- Hook shell ma charakter heurystyczny; nie jest kompletnym parserem PowerShell/Bash ani granicą bezpieczeństwa. Inne narzędzia, procesy i nieobsługiwane ścieżki mogą być niewidoczne dla hooka. Nie używać jako jedynej blokady uprawnień.
- Receipt sprawdza dokładne ścieżki i hash stanu roboczego, w tym indeks i untracked nieignorowane przez Git. Nie ustala, czy agent naprawdę zrozumiał dokument, czy zmiana wewnątrz pliku realizuje właściwy task. Nie obejmuje ignored files. Kontrola nazewnictwa dotyczy dekorowanych klas w zmienionych TS przy użyciu lokalnego TypeScript. Skan forms jest repozytoryjny i wskazuje kandydatów; każda kwalifikacja non-usage wymaga dowodu. Nie zastępuje typu, semantyki, SSR smoke ani review.
- Stan lokalny poza repo (Windows: %LOCALAPPDATA%\MG-Codex\<hash projektu>; Unix: XDG_STATE_HOME lub ~/.local/state). Tickets zawierają ścieżki, hashe, statusy i ręcznie podane uzasadnienia, nie zapisują promptów ani kodu źródłowego. lessons.json przechowuje tylko kody zdarzeń, daty i liczniki. Nie używaj sekretów w uzasadnieniach. Dane nie są publikowane.
- Żadne automatyczne przepisywanie skilli. Lekcję proponuje Codex, zatwierdza Marcin.
- Angular 21 i PrimeNG 21: typed Reactive Forms. Signal Forms wolno wdrożyć w nowym formularzu po właściwym potwierdzeniu stabilności i obsługi dokładnych kontrolek, dowodzie regresyjnym oraz buildzie. ngModel nadal zakazane. Zmiana istniejącego formularza tylko w granicach taska i bez regresji.

Źródła techniczne: https://learn.chatgpt.com/docs/hooks ; https://developers.openai.com/codex/skills ; https://developers.openai.com/codex/subagents ; https://angular.dev/guide/forms/signals/overview ; dokumentacja/issue trackery PrimeNG dla używanej wersji.
