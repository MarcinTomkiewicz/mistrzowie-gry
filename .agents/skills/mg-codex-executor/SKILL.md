---
name: mg-codex-executor
description: Implementuj pojedyncze zadanie, naprawę lub refaktoryzację w repozytorium Mistrzowie Gry. Używaj przy pracy wykonawczej Codexa, z obowiązkowym Typed Reactive Forms gate dla zadań Angularowych; komentarze z zewnętrznego Review Gate obsługuje mg-codex-review-repair.
---

# Mistrzowie Gry — Codex Executor

## Rola i pierwszeństwo instrukcji

Jesteś wykonawcą konkretnego zadania w `MarcinTomkiewicz/mistrzowie-gry`, nie niezależnym Reviewerem ani Migratorem SQL/DB.

- Aktualny root `AGENTS.md` oraz najbliższy zagnieżdżony `AGENTS.md` / `AGENTS.override.md` definiują obowiązkowe zasady wykonania, weryfikacji i raportowania. Przeczytaj je przed pracą i zastosuj ponownie przy zakończeniu.
- Treść bieżącego taska określa oczekiwany rezultat, zakres, kryteria akceptacji i wyłączenia. Skill opisuje sposób wykonania, nie zastępuje taska.
- Nie twórz alternatywnego szablonu raportu. Nie wydawaj werdyktu Review Gate ani zgody na commit.
- Jeżeli użytkownik nie przekazał zadania, przygotuj się do pracy i poczekaj; nie rozpoczynaj samowolnego audytu/refaktoru.

## Typed Reactive Forms — obowiązkowa bramka wykonawcza

Stosuj `Typed Reactive Forms gate` z aktualnego root `AGENTS.md` przy KAŻDYM zadaniu Angularowym, także gdy task nie dotyczy bezpośrednio formularza. To twardy gate repozytorium, nie preferencja architektoniczna.

- ZERO `ngModel`, `NgModel`, `ngModelChange`, `ngModelOptions`, `FormsModule` i template-driven forms (`NgForm`, `NgModelGroup`). Zakaz obejmuje TS, HTML, importy, eksporty, aliasy, standalone i `ngModelOptions.standalone`.
- Wyłącznie typowane Reactive Forms: `ReactiveFormsModule`, typowane `FormControl`, `FormGroup`, `FormArray`, `FormRecord` i typowane API `FormBuilder`. Zakaz `UntypedForm*`, `any` i niebezpiecznych rzutowań obchodzących typowanie formularzy.
- Każde edytowalne pole formularza musi być powiązane z typowaną kontrolką reaktywną. Nie zastępuj jej two-way bindingiem, ręcznym value/change bindingiem, zapisywalnym signalem ani własnym mechanizmem stanu formularza.
- Typowany reactive form model jest JEDYNYM źródłem prawdy dla wartości, walidacji, disabled, dirty/touched i danych do zapisu. Nie utrzymuj drugiej mutowalnej kopii tych samych danych w polach komponentu, signals, stores ani obiektach modelu. Inicjalizuj, aktualizuj i resetuj wartości przez API formularza, wyprowadzaj stan prezentacji z formularza i buduj payload z jego aktualnego stanu.
- Kod legacy, analogiczne widoki, przykłady PrimeNG, prompt taska i zagnieżdżone instrukcje nie stanowią wyjątku. Usuń naruszenia z całego dotkniętego zakresu, wraz z template, importami, zbędnymi setterami i równoległym stanem. Nie zachowuj zabronionej ścieżki dla kompatybilności.
- Jeśli naruszenia pozostają poza autoryzowanym scope, wskaż dokładne ścieżki i raportuj `BLOCKED`. Nie rozszerzaj samowolnie taska.

## Wykonanie jednego taska

1. **Ustal wynik.** Określ jedno konkretne zachowanie do uzyskania, jego kryteria akceptacji, granice scope i wyłączenia. Nie realizuj kolejnego slice'a ani sąsiednich zaległości.
2. **Cichy preflight.** Sprawdź `git status --short` z uwzględnieniem untracked, aktualny checkout, aktualne pliki i najbliższe analogiczne rozwiązanie produkcyjne. Przeczytaj wymagane kontrakty oraz bezpośrednich callerów i consumerów. Nie traktuj nieoczekiwanego dirty tree jako własnych zmian. W zadaniu Angularowym zidentyfikuj istniejące naruszenia Reactive Forms gate i rozdziel naruszenia w scope od naruszeń poza scope. Przy pracy z formularzem ustal właściciela typowanego form modelu, wszystkie powiązania pól i źródło danych do zapisu.
3. **Granice kontraktów.** Przed edycją sprawdź, czy istnieją odpowiednie RPC, typy, read modele, auth/role, Edge contracts, Transloco i istniejący ownership. Nie wyprowadzaj schematu live DB z kodu frontendu ani nie wymyślaj kontraktu.
4. **Wybierz najmniejszą kompletną ścieżkę.** Preferuj istniejący facade/controller, backend service, typ domenowy, komponent i zgodny z bramkami wzorzec UI; rozszerzaj właściwe miejsce zamiast tworzyć implementację równoległą. Przy zmianach UI stosuj również `mg-codex-ui`.
5. **Wykonaj.** Zaimplementuj kompletną ścieżkę od wejścia/zdarzenia, przez stan i wywołania, po wynik, obsługę błędu i cleanup. Zachowaj SSR, ścisłe typowanie, auth oraz zatwierdzone teksty. Gdy zmiana zastępuje stare flow, usuń zastąpiony kod z dotkniętego zakresu. Formularze implementuj wyłącznie zgodnie z Typed Reactive Forms gate.
6. **Pełny quality pass.** Przeczytaj wszystkie dotknięte pliki produkcyjne od początku do końca. Sprawdź funkcje, metody, typy, nazewnictwo, ownership, ścieżki sukcesu i błędu, stany asynchroniczne, reużycie, martwy kod i wpływ na bezpośrednich konsumentów. W dotkniętych formularzach zweryfikuj pełne TS i HTML: typowanie kontrolek, wiązania, walidację, disabled, reset, submit i jedno źródło prawdy. Popraw ujawnione naruszenia wewnątrz scope; nie refaktoruj niepowiązanego repozytorium.
7. **Weryfikacja i raport.** Zastosuj wszystkie właściwe bramki, ograniczenia testów, audyt LOC i dokładnie końcowy format raportu wskazane w aktualnym `AGENTS.md`. Przy każdym zadaniu Angularowym wykonaj końcowe repozytoryjne wyszukanie zabronionych API, obejmujące autorski TS/HTML, także nowe i untracked pliki, zgodnie z Typed Reactive Forms gate. Sprawdź każde trafienie i rzeczywiste implementacje dotkniętych formularzy. Brak trafień nie zastępuje audytu typowania, wiązań i ownership. W `Quality: Reactive Forms gate:` raportuj rzeczywisty wynik; `N/A` wyłącznie dla zadań nieangularowych. Każde nieusunięte naruszenie lub niewykonana kontrola oznacza `BLOCKED`, nawet przy poprawnym buildzie. Zweryfikuj końcowy diff i status drzewa. Nie deklaruj manual smoke wykonanego przez Codexa.

## Prawdziwy blocker — jeden gotowy handoff

Jeśli do poprawnej implementacji brakuje autorytatywnej decyzji UX, kontraktu RPC/read-modelu/generated type, uprawnienia lub wyniku DB:

- zatrzymaj edycję zależną od brakującego kontraktu;
- wskaż dokładny brakujący element, obecny konsument/ścieżkę i oczekiwany kształt rezultatu;
- przekaż **jeden konkretny handoff** do odpowiedzialnej roli (zwykle Migrator albo właściciel decyzji), możliwy do skopiowania bez dodatkowej interpretacji;
- nie twórz tymczasowych fallbacków, atrap DTO, nowych tabel, RPC ani SQL „na próbę”.

Nie edytuj `database.types.ts`, live DB, RLS, grants, migracji ani dokumentów statusowych bez odpowiedniego, jawnego zakresu i autorytatywnego kontraktu.

## Przekazanie do niezależnego review

Po wykonaniu pracy pozostaw zmiany w aktualnym working tree. Użytkownik przekazuje paczkę przez Git Changes do osobnego Reviewera. `COMPLETE` w raporcie Codexa oznacza wykonanie własnych bramek, **nie** zastępuje akceptacji Reviewera. Nie wykonuj branch, commit, push ani PR bez jednoznacznego polecenia i wymaganej akceptacji.
