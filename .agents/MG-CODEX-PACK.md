# Mistrzowie Gry - Codex Pack 1.2.3 (2026-12-29)

Pakiet WYŁĄCZNIE repozytoryjny dla MarcinTomkiewicz/mistrzowie-gry. Nie instaluje pluginu ECC, nie wysyła kodu projektu do usług zewnętrznych i nie zmienia globalnego Codexa. Aktualizacja 1.2 dodaje przypięte lokalne devDependencies formatowania/lintowania i przygotowany lockfile; uruchomiony ręcznie przez Marcina instalator sam pobiera lokalne zależności npm i uruchamia doctor. Codex podczas zwykłego taska nie instaluje narzędzi. Inspiracja: Affaan Mustafa i współtwórcy, Everything Claude Code (https://github.com/affaan-m/everything-claude-code), analizowana rewizja 292c2a2396ab88bf441be853fc5fbcd9a6ac6714. Procedury są napisane dla MG, nie są kopią całego upstream. Punkt odniesienia MG: master 55178e40c2ce3d85ab575cd7c05da966c64a3663. Stałe zakazy z AGENTS.md pozostały nienaruszone.

## Instalacja (Marcin, nie Codex)

W PowerShell, w root repozytorium po pobraniu instalatora (jeśli pobrany jako TXT, zmień rozszerzenie na .mjs):
    node "$HOME\Downloads\MG-Codex-Pack-Update-1.2.mjs"

Jedno uruchomienie sprawdza bazę, aktualizuje pakiet, instaluje lokalne zależności i uruchamia doctor. Nie wykonuje Git writes, builda ani deploymentu.
Opcjonalnie: dodaj --plan, aby sprawdzić, co zmieni instalator bez zapisu.
--list pokazuje manifest; --show <ścieżka> pokazuje pełny tekst konkretnego pliku.
Instalator porównuje istniejące pliki z dokładnie znaną wersją bazową (ignoruje tylko BOM oraz CRLF/LF). W przypadku konfliktu nie zapisuje żadnego pliku; nie wymuszaj nadpisania własnych zmian. Ponowne uruchomienie na tej samej wersji jest idempotentne. Nie robi commitów ani backupów ZIP.

Aktualizator 1.2 jest oparty na dokładnym pakiecie 1.1 i przyjętym snapshotcie migracji 28.12.2026 (Angular 22.3.4, PrimeNG 22.1.6, TypeScript 6.0.3). Nie zmienia kodu aplikacji ani wersji istniejących pakietów. Instalator uruchamia npm install --ignore-scripts --no-audit --no-fund --include=dev --no-save --package-lock=true --global=false, następnie weryfikuje manifest pakietu i uruchamia doctor. Żadnego ng add, npm audit fix, --force lub --legacy-peer-deps. Przy błędzie npm lub doctor instalator kończy się BLOCKED z niezerowym kodem; zainstalowane pliki pozostają na miejscu, więc po usunięciu przyczyny można ponownie uruchomić identyczny aktualizator. Nie nadpisuje nieoczekiwanych zmian lockfile. Przejrzyj zmiany w Git Changes. Uporządkuj je ręcznie przed pierwszym coding taskiem; jeżeli są jeszcze niezatwierdzone, trzeba jawnie uzgodnić oczekiwane dirty paths. Uruchom nową konwersację Codex w tym repo. W obsługiwanym lokalnym Codex CLI sprawdź /hooks i ręcznie zaufaj tylko nowym znanym hookom. Nie włączaj obejścia trust. Nie każdy host/wersja/IDE wykonuje wszystkie hook events. Agent ma zawsze wykonać manualną bramkę, jeśli hook nie działa. Zasady AGENTS.md oraz skille obowiązują niezależnie.

## Aktualizacja 1.2.2 - Architecture & removal gate

    node "$HOME\Downloads\MG-Codex-Pack-Update-1.2.2.mjs"

Nakładka kumulatywna na 1.2 albo 1.2.1. Limit 300 fizycznych LOC pliku produkcyjnego po formatowaniu, także legacy; wyjątek LOC tylko realne testy. AST blokuje deklaracje type/interface/enum poza kanonicznymi modułami typów. structure --ticket <ticket> jest szybkim checkpointem, verify powtarza kontrolę i nie przyznaje PASS przy naruszeniu. Stary receipt nie jest aktualny. Nie ma flagi samodzielnego wyjątku. Review symbol po symbolu, dowody usunięć i ownerów oraz podział dużego scope przez PO pozostają obowiązkowe. Instalator uruchamia testy polityki i18n i architektury oraz doctor. Nie zmienia zależności, kodu aplikacji, uprawnień ani konfiguracji hooków; Stop wymaga receipt aktualnej polityki (host musi dostarczać hook).

## Aktualizacja 1.2.1 - i18n Search & Ownership Gate

Nakładka na 1.2, bez zmian zależności, kodu aplikacji, hooków lub uprawnień.
Uruchom ręcznie po zakończeniu bieżącego taska:
    node "$HOME\Downloads\MG-Codex-Pack-Update-1.2.1.mjs"

Instalator porównuje dokładne pliki bazowe i nie nadpisuje nieoczekiwanych zmian; po instalacji uruchamia lokalny test polityki i18n, syntax check i doctor. Nie wykonuje npm install, Git writes, build ani deploy. Przy zmianach słowników PL użyj kind angular i --i18n-review z konkretnymi dowodami wyboru właściciela. Gate porównuje wszystkie klucze w dotkniętych zasobach (także zastane) ze wszystkimi aktualnymi polskimi zasobami, również zagnieżdżonymi. Porównanie ignoruje [PH], case, różnice NFC i białe znaki jedynie do wykrywania; nigdy nie zapisuje znormalizowanej wartości. Nie blokuje par całkowicie poza zakresem. Nierozliczony match albo brak dowodu review = FAIL/BLOCKED. Wyjątki wyłącznie per kandydat --i18n-distinct <ID> i --i18n-reason "<realne konteksty i różnica>"; niezależny Reviewer rozstrzyga, nie gate. Synonimy, ownership, chroniona treść i przyszły reuse wymagają oceny semantycznej, nie są mechanicznie dowiedzione. Przy dotknięciu pliku koryguj zastany dług, lecz przy dużej migracji uzyskaj od PO podział. Globalna reorganizacja common nie jest częścią tej aktualizacji.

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
4. Format i lint ograniczone do zmienionych ścieżek i przypiętych lokalnych Prettier/ESLint. Dla mających zastosowanie plików brak narzędzia = NOT AVAILABLE i BLOCKED; N/A tylko dla braku właściwych plików. Bez automatycznej instalacji.
5. Quality Gate wykonuje rzeczywiste lokalne polecenia. PASS to tylko przejście mechanicznych kontroli, nie semantyczna akceptacja. Niezależny Reviewer i user smoke nadal obowiązują.
6. Git, operacje produkcyjne, deploy i decyzja commit/accept ręczne.

Przykład CLI, wykonywany przez Codex, nie przez Marcina przy każdym tasku:
    node scripts/mg-quality-gate.mjs preflight --kind angular --file src/app/example.ts --read AGENTS.md --read src/app/example.ts
    node scripts/mg-quality-gate.mjs format --ticket <ticket>
    node scripts/mg-quality-gate.mjs verify --ticket <ticket>
    node scripts/mg-quality-gate.mjs receipt --ticket <ticket>

Dodaj --ticket z UserPromptSubmit do preflight, jeżeli hook go przekazał. Można powtórzyć --file, --read, --expected-dirty (tylko zatwierdzone przez usera), --ui-analogue. --ssr uruchamia drugi build, --test <ścieżka.spec.ts> można powtórzyć; --require-regression nie pozwala uzyskać receipt bez testu. Dla dużego zakresu użyj `preflight --kind angular --manifest-stdin` i przekaż UTF-8 JSON przez stdin (klucze `file`, `read`, opcjonalnie `ui-analogue`, `expected-dirty`; wartości to tablice dokładnych ścieżek względnych). Nie mieszaj flag ścieżek CLI z manifestem ani nie umieszczaj całego manifestu w argumencie procesu. Przykład PowerShell jest w `mg-codex-gateguard`. Format i lint używają lokalnych API Prettier/ESLint z dokładną listą plików, bez globów, pomijania plików i ograniczeń długości linii poleceń Windows. Format obejmuje zmienione TS/JS/HTML/SCSS/CSS; lint TS/JS i szablony Angulara (także inline); SCSS/CSS nie mają osobnego lintera. Chronione JSON i assets nie są formatowane. Sprawdź każdy diff. Dla kandydatów formularzy używaj --form-review, w uzasadnionym wypadku istniejącego przenoszonego/wydzielanego legacy --legacy-source <path>, dla Signal Forms --signal-support z rzeczywistym dowodem; szczegóły w Forms gate. Zmiany root `package.json`/`package-lock.json` wymagają kind angular; aktualizacja frameworka wymaga także `--ssr`. Dokładne polecenia i statusy są w skryptach i skillach. Kontroluj lifecycle aktualnych npm scripts przed uruchomieniem; skrypt nie jest sandboxem. Bramka nie wykonuje npm ci, deploy ani aktualizacji zależności.

## Co wymusza mechanika, a czego nie może dowieść

- Hook UserPromptSubmit notuje hash stanu dirty files i podaje ticket; PreToolUse blokuje rozpoznane zakazane polecenia oraz apply_patch poza dokładnym zakresem. Stop sprawdza aktualny receipt i format Status; najwyżej raz prosi o kontynuację. Obsługiwane zdarzenia, shell i trust zależą od hosta.
- Hook shell ma charakter heurystyczny; nie jest kompletnym parserem PowerShell/Bash ani granicą bezpieczeństwa. Inne narzędzia, procesy i nieobsługiwane ścieżki mogą być niewidoczne dla hooka. Nie używać jako jedynej blokady uprawnień.
- Receipt sprawdza dokładne ścieżki i hash stanu roboczego, w tym indeks i untracked nieignorowane przez Git. Nie ustala, czy agent naprawdę zrozumiał dokument, czy zmiana wewnątrz pliku realizuje właściwy task. Nie obejmuje ignored files. Kontrola nazewnictwa dotyczy dekorowanych klas w zmienionych TS przy użyciu lokalnego TypeScript. Skan forms jest repozytoryjny i wskazuje kandydatów; każda kwalifikacja non-usage wymaga dowodu. Nie zastępuje typu, semantyki, SSR smoke ani review.
- Stan lokalny 1.2: ignorowany katalog .mg-codex-state w root repozytorium (nie .codex, nie AppData, nie źródła). Ticket, receipt, liczniki oraz dowody zdarzeń hooków są lokalne; nie zapisują promptów ani kodu. Temp i cache npm procesów potomnych verify/test są również pod tym katalogiem. Nie ma zmiany globalnego TEMP/cache ani poszerzania uprawnień. Stare tickety i lessons z 1.1 zostają nienaruszone w dotychczasowym katalogu; nowa sesja używa nowych ticketów i liczników, bez migracji starych receipts. Nie wpisuj sekretów w uzasadnieniach. Nie edytuj stanu ręcznie.
- Żadne automatyczne przepisywanie skilli. Lekcję proponuje Codex, zatwierdza Marcin.
- Angular 22 i PrimeNG 22: każdy nowy formularz wyłącznie typed Signal Forms z potwierdzoną kompatybilnością dokładnych kontrolek. Typed Reactive Forms dozwolone wyłącznie jako legacy; konwersja zalecana przy rzeczywistej zmianie danego formularza i bez regresji. Nie ma cichego fallbacku. Gate mechanicznie skanuje wszystkie authored TS/HTML pod kątem zakazanych API, wskazuje dotknięte form candidates i wymaga konkretnych deklaracji. Nie zastępuje niezależnego review.
- Trello: tylko read-only w Codex, reguła w AGENTS.md. Statusy i przydzielony workflow pozostają po stronie PO/Reviewera/Migratora. Checkpointy po większych etapach, pełny handoff tylko przy uzasadnionej potrzebie; fixed final report pozostaje.

## Sprawdzenie uprawnień i hooków po aktualizacji

1. Instalator automatycznie uruchamia `node scripts/mg-quality-gate.mjs doctor`. Zwróci wersje, dostępność przypiętych narzędzi i rzeczywisty zapis/odczyt/rename/usunięcie próbki w .mg-codex-state. To nie jest build aplikacji ani dowód działania hooków.
2. Uruchom nową konwersację Codex w repozytorium. W obsługiwanym CLI użyj /hooks; przejrzyj zmieniony callback i zaufaj mu ręcznie. Nie rozszerzaj zgód na inne polecenia. Jeśli host nie wspiera trust/hooków, jawny preflight nadal obowiązuje.
3. Daj rzeczywisty krótki prompt read-only: "Odczytaj AGENTS.md, potwierdź wersje, uruchom doctor z ticketem otrzymanym z UserPromptSubmit (jeśli nie ma ticketu, zgłoś to). Nie zmieniaj źródeł." `node scripts/mg-quality-gate.mjs doctor --ticket <ticket>` powinien pokazać UserPromptSubmit i PreToolUse. Po końcu tej tury odczytaj tym samym poleceniem poprzedni ticket; Stop powinien mieć osobny marker. Nie generuj zdarzeń ręcznie i nie uznawaj symulacji za dowód hosta.
4. Przy pierwszym rzeczywistym tasku potwierdź preflight -> format -> verify -> receipt, a przy adekwatnej zmianie także celowany test Karma/Jasmine. Zapisz, czy i jakie prośby o zgody faktycznie wystąpiły, dokładne polecenie i rodzaj ograniczenia. Gate korzysta z lokalnych TEMP/cache dla dzieci; Chrome, polityka hosta, sieć, zaufanie i inne procesy nadal mogą żądać zgody. Nie obiecujemy braku wszystkich dialogów. Aktualizator nie ustawia Full access, nie dodaje reguł zezwalających Node/npm/PowerShell i nie zmienia config.toml. W desktop ewentualne kwalifikujące się prośby obsłuży ustawienie Approve for me/auto_review; nie jest to gwarancja.
5. Przy braku hostowych dowodów: hooks NIEPOTWIERDZONE; przy wymaganej kontroli niedostępnej: BLOCKED. Nie testuj zakazanych operacji na prawdziwym repo ani produkcji.

Źródła techniczne: https://learn.chatgpt.com/docs/hooks ; https://developers.openai.com/codex/skills ; https://developers.openai.com/codex/subagents ; https://angular.dev/guide/forms/signals/overview ; dokumentacja/issue trackery PrimeNG dla używanej wersji.

## Aktualizacja 1.2.3 - obowiązkowy SRP recheck

    node "$HOME\Downloads\MG-Codex-Pack-Update-1.2.3.mjs"

Nakładka na dokładną wersję 1.2.2, bez zmian zależności. Produkcyjny plik
301+ fizycznych LOC zwraca BLOCKED, RECHECK SRP REQUIRED zarówno w wyniku
structure, jak i w sekcji structure receipt verify oraz w raporcie Codexa.
Receipt pozostaje BLOCKED i nie uruchamia buildów/regresji. AGENTS.md definiuje
SRP przez jedną odpowiedzialność i jeden niezależny powód zmiany, z obowiązkowym
audytem całego pliku i konsumentów, redukcją przed dekompozycją i dowodami
per symbol. Sam limit ani PASS mechaniki nie potwierdzają SRP. Stary receipt
1.2.2 nie spełnia Stop polityki 1.2.3. Testy są wyjątkiem wyłącznie od LOC.
