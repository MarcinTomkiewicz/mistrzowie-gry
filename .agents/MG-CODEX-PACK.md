# Mistrzowie Gry - Codex Pack 1.3.3 (2026-12-31)

Repozytoryjny pakiet dla MarcinTomkiewicz/mistrzowie-gry. Punkt odniesienia:
zatwierdzony Pack 1.3.2, Angular 22, PrimeNG 22. Inspiracja: Affaan Mustafa i
współtwórcy, Everything Claude Code (https://github.com/affaan-m/everything-claude-code),
rewizja analizowana wcześniej 292c2a2396ab88bf441be853fc5fbcd9a6ac6714.
Nie kopiujemy ECC, nie instalujemy pluginu, nie zmieniamy konfiguracji
globalnej ani nie przekazujemy kodu do usług zewnętrznych.

## Instalacja (Marcin)

Na czystej, uzgodnionej lokalnej bazie między etapami uruchom plik MJS
w root repozytorium (push nie jest wymagany):

    node "$HOME\Downloads\MG-Codex-Pack-Update-1.3.3.mjs"

Instalator sprawdza dokładne hashe aktualizowanych plików 1.3.2 (ignoruje tylko
BOM i CRLF/LF), odmawia zapisu przy konflikcie, aktualizuje pakiet i uruchamia
testy polityk oraz doctor. Sprawdza i instaluje trzy prompty startowe
w docs/prompts (tworzy brakujące, nie nadpisuje nieznanej wersji). Bez zmian
zależności: zatwierdzone lokalne narzędzia z 1.2 są wymagane. Nie pobiera
pakietów ani nie zmienia lockfile, aplikacji, Git, deploymentu lub config.toml.
--plan bez zapisu, --list manifest, --show <path> treść. Ponowne użycie
idempotentne. W przypadku niepowodzenia testu/doctor pliki pozostają
zainstalowane; BLOCKED, po usunięciu przyczyny ponów ten sam instalator.
Nie wymuszaj nadpisania własnych zmian.

Przejrzyj Git Changes i zatwierdź ręcznie osobny commit pakietu. Push
pozostaje odrębną decyzją Marcina. Otwórz
nową sesję Codex w repo, w obsługiwanym hoście zaufaj wyłącznie znanym
hookom po sprawdzeniu ich treści. Nie rozszerzaj uprawnień.

## Podział odpowiedzialności

AGENTS.md: jedyny nadrzędny kontrakt, twarde bramki, routing i format raportu.
Skille: jedna procedura na odpowiedzialność, bez powielania definicji SRP.
Skrypty: mechaniczne dowody, nie semantyczna akceptacja.

- executor obejmuje także naprawy po review (dawny review-repair).
- search-first obejmuje także analizę wpływu (dawny change-impact).
- verification obejmuje także format/lint (dawny format-lint).
- gateguard: preflight i plan weryfikacji, nie automatyczne przekazywanie zadań.
- contract-first, angular, ui, i18n, security, seo: szczegółowe bramki domenowe.
- regression: projektowanie małego testu realnego zachowania.
- context, learning, rule-maintenance, evidence-agent: odrębne operacje
  wspierające, bez automatycznych zmian instrukcji lub niezależnej akceptacji.

Dwie opcjonalne role read-only mg_evidence i mg_quality_reader pozostają.
Nie zastępują Reviewera. Stałe zakazy zachowane, Git wyłącznie manualny,
Supabase CLI i operacje live niedozwolone; lokalne offline typecheck dozwolone
w autoryzowanym zakresie.

## Mechaniczne bramki i nowe wymagania 1.3

- Preflight wymaga rzeczywistych ścieżek przeczytanych plików w tym
  AGENTS.md i stosownych SKILL.md, oraz konkretnych ścieżek zakresu.
  Hash nie dowodzi przeczytania ani rozumienia. Nie zapisuje promptów.
- Przed edycją preflight wymaga --regression required --test <exact.spec.ts>
  (powtarzalne) albo --regression none --regression-reason "<powód>".
  To ustalenie nie może zostać osłabione w tym samym tickecie.
  Zmieniony istniejący/nowy spec musi zostać wykonany; verify dziedziczy
  plan i może go rozszerzyć. Framework upgrade wymusza SSR na podstawie
  porównania manifestu/lockfile; brak porównania dla zmiany tych plików
  wymusza SSR ostrożnościowo. angular.json i scripts/build-ssr.mjs też.
  Dodatkowe SSR wymagane przez zadanie rejestruj przez --ssr.
- Gate wykonuje npm run build, wymagane build:ssr i celowane Karma/Jasmine
  w finalnym stanie. Niezgodność z przypiętymi zainstalowanymi wersjami
  blokuje uruchamianie builda/testów i receipt. Nie duplikuj tych samych finalnych uruchomień.
  Wymagany test/build zablokowany przez środowisko nadal oznacza BLOCKED,
  nawet jeśli implementacja jest kompletna. Nie ma obejścia przez akceptację.
- 300 fizycznych LOC, recheck SRP, AST declaration ownership, Forms gate
  (nowe formularze Signal Forms, typed Reactive Forms wyłącznie legacy),
  i18n Search & Ownership, naming, scope, whitespace, format/lint bez
  osłabienia. Limit dotyczy także legacy w zmienionych plikach; testy
  są wyjątkiem tylko od LOC. Gate wyświetla wstępny structure na preflight,
  aby naprawa nie była odkładana na koniec. Ścieżki >300 wymagają rzeczywistej
  rewizji, eliminacji, potem ewentualnego podziału, nie samooceny.
- Receipt wiąże finalny snapshot dirty paths, HEAD, revision 1.3.3,
  plan weryfikacji, hashe konfiguracji/polityki i wersje narzędzi.
  receipt zwraca niezerowy kod przy niefresh/nie-PASS. Stop używa tej samej
  funkcji i sprawdza sekcje ukończonego raportu. Nowy HEAD/revision =
  nowy preflight. Stare receipts nie są ważnym dowodem 1.3.3.
- Hook SessionStart wskazuje AGENTS. UserPromptSubmit może nadać techniczny
  identyfikator tury, nie przekazuje zadania. PreToolUse blokuje rozpoznane
  zakazane polecenia i patch poza zakresem. Jeśli rzeczywiście aktywny hook
  nie ma zarejestrowanego zakresu, zwraca konkretny ticket (gdy dostępny).
  Stop może zażądać najwyżej jednej kontynuacji. Hook nie jest sandboxem
  ani pełnym parserem Bash/PowerShell. Nie omijaj jego odmowy. Gdy host nie
  wykonuje hooków, jawny preflight/format/verify/receipt są obowiązkowe.
- .mg-codex-state: ignorowany lokalny stan, temp/cache; nie modyfikuj go
  ręcznie. Bez zmian globalnej polityki zgód. Doctor to diagnostyka zapisu i
  wersji, nie build/test ani dowód dostarczania hostowych zdarzeń.
- Stosowanie skilli, rzeczywiste SRP/DRY/SoC/KISS,
  odpowiedzialność domenowa, znaczenie i18n,
  kompatybilność kontrolek, auth i UI muszą być zweryfikowane niezależnie.
  Mechaniczny PASS nie dowodzi żadnego z tych semantycznych warunków.

Komendy i argumenty: mg-codex-gateguard i mg-codex-verification. Dokładna
procedura i18n: mg-codex-i18n. Nie powtarzaj AGENTS.md w triggerach.

## Zmiana 1.3.2 - historyczny dług i18n

Pełny skan pozostaje obowiązkowy. Zawsze napraw nowe, zmienione, relokowane,
ponownie użyte i bezpośrednio powiązane duplikaty oraz złą własność. Wyłącznie
niezwiązane z rzeczywistą deltą pary z niezmienionymi obydwoma kluczami i
wartościami względem HEAD można odroczyć do istniejącego CR i18n z uprzednią
decyzją PO, dokładnymi dowodami i linkiem do komentarza. Nie używaj distinct
jako odroczenia. Mechaniczny gate sprawdza dowody strukturalne, nie autoryzację
Trello i semantykę; niezależny Reviewer obowiązkowo sprawdza obie kwestie.
Szczegóły i argumenty: mg-codex-i18n. Pozostałe bramki niezmienione.

## Handoff 1.3.2

Marcin jako jedyny przygotowuje paczkę Git Changes. Codex nie uruchamia
copy:changes, nie dotyka .gitchanges, nie tworzy osobnych kopii, raportów
ani eksportów receipt. Polecenie receipt zwraca krótki JSON będący projekcją
rzeczywistego lokalnego dowodu (statusy, fingerprint, identity, fresh,
stable, hash pełnego receipt i wynik regresji). Zwróć dokładnie ten wynik
inline w jednym ustalonym raporcie; --full tylko do lokalnej diagnostyki.
Stop przy COMPLETE sprawdza zgodność skrótu z aktualnym receipt, gdy host
dostarcza hook. Pozostałe bramki i semantyczne review bez zmian. GateGuard
odrzuca .gitchanges jako ścieżkę edycji, hook blokuje rozpoznane polecenia
eksportu; nie jest to pełny sandbox ani dowód działania hooków w hoście.

## Zmiana 1.3.3 - lokalna baza i ręczne wydania

Zaakceptowany lokalny commit i czyste drzewo wystarczają do następnego
zadania. Nie wymagamy równości HEAD i origin ani pushu bez rzeczywistej
zależności. COMMIT GO, PUSH i DEPLOYMENT to odrębne decyzje. Gdy wymagany
jest deployment Edge Functions, Reviewer podaje Marcinowi ręczne kroki
commit, push, dokładne komendy dla konkretnych funkcji i sposób potwierdzenia,
a w tej samej odpowiedzi warunkowy trigger kolejnego gotowego zadania.
Marcin wykonuje wymagane kroki przed przekazaniem triggera Codexowi. Codex
weryfikuje warunki read-only i nie przejmuje operacji. Release guard pozostaje.
Nowa rewizja unieważnia stare receipts; bez zmian mechaniki Quality Gate,
hooków, buildów, testów ani uprawnień. Prompty w docs/prompts są lokalne
i nadal ignorowane przez Git. Migrator zachowuje dotychczasową procedurę.

## Po instalacji: realny host, nie symulacja

Instalator wykonuje lokalne testy polityk oraz doctor. Przy pierwszym
rzeczywistym tasku obserwuj preflight, format, verify, receipt i doctor
--ticket; po zakończeniu tury sprawdź marker Stop. Raportuj faktyczne
UserPromptSubmit/PreToolUse/Stop i dokładne odmowy/uprawnienia. Brak eventu
nie potwierdza działania hooka; jego brak nie wstrzymuje read-only tasków.
Jeśli host odmawia wymaganego polecenia, podaj je użytkownikowi i oznacz
ENVIRONMENT/BLOCKED. Nie zmieniaj globalnych uprawnień, Chrome sandbox,
zaufania ani zabezpieczeń. Faktycznie wykonany lokalny wynik dostarczony
przez Marcina może być dowodem dla Reviewera, ale nie zastępuje receipt
wygenerowanego dla finalnego stanu przez gate.
