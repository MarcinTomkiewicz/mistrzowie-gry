---
name: mg-codex-ui
description: Odtwarzaj istniejące wzorce Angular 21 i PrimeNG w interfejsie Mistrzowie Gry, używając wyłącznie typowanych Reactive Forms dla formularzy. Używaj razem z mg-codex-executor lub mg-codex-review-repair przy zmianach stron, tabel, formularzy, dialogów, nawigacji, SCSS lub tekstów widocznych dla użytkownika.
---

# Mistrzowie Gry — UI Pattern Reuse

To uzupełnienie wykonawczego skilla Codexa dla **rzeczywistych zadań UI**, nie osobne zlecenie redesignu. Root `AGENTS.md` pozostaje źródłem twardych reguł, w tym istniejącego UI pattern gate, Typed Reactive Forms gate, naming gate oraz copy approval contract.

## Zanim powstanie template

1. Wskaż odpowiedzialność edytowanego widoku: strona, lista, tabela, edytor, formularz, dialog, shell, nawigacja, akcje albo empty/loading/error state.
2. Znajdź i **przeczytaj** najbliższy produkcyjny odpowiednik o podobnym modelu interakcji; sprawdź kompletny HTML, TS, SCSS i sposób osadzenia w rodzicu. Gdy nie istnieje wiarygodny odpowiednik, nazwij brak, zamiast twierdzić, że był reuse. Wzorzec legacy z zabronionym mechanizmem formularzy nie jest precedensem: reużyj wyłącznie jego zgodnej kompozycji i elementów, nie zabronionego stanu ani wiązań.
3. Zapisz dla siebie istniejący wzorzec: rodzic/shell, szerokości i overflow, taby, sekcje, nagłówki, CTA, footer akcji, responsywność, PrimeNG oraz loading/error/empty/retry. Przy formularzu ustal również właściciela typowanego form modelu, strukturę kontrolek, powiązanie wszystkich edytowalnych pól oraz przepływ initialize/update/reset/submit.
4. Sprawdź komponenty współdzielone, globalne SCSS i utilities **przed** wprowadzeniem nowych wrapperów, klas i selektorów. Pojedyncza podobna klasa nie wystarcza, jeśli cała kompozycja strony różni się od analogicznego widoku.

## Formularze — wyłącznie typed Reactive Forms

`Typed Reactive Forms gate` z aktualnego root `AGENTS.md` jest nadrzędny wobec reuse UI, przykładów PrimeNG i kodu legacy. Żadna instrukcja taska ani wcześniejsze zaakceptowanie widoku nie pozwala go ominąć.

- **ZERO** `ngModel`, `NgModel`, `ngModelChange`, `ngModelOptions`, `FormsModule`, `NgForm`, `NgModelGroup` i template-driven forms. Zakaz obejmuje importy, eksporty, aliasy i standalone. Nie korzystaj z `ngModelOptions.standalone`.
- Importuj `ReactiveFormsModule` tam, gdzie jest wymagany. Buduj typowane `FormControl`, `FormGroup`, `FormArray`, `FormRecord` lub używaj typowanego API `FormBuilder`. Zakaz `UntypedForm*`, `any` i rzutowań obchodzących typowanie. Dobieraj typy i nullability do faktycznego kontraktu pola.
- Każde edytowalne pole formularza, także filtry, selektory, checkboxy i pola w dialogach lub tabelach, gdy pełnią funkcję wejścia formularzowego, powiąż z typowaną kontrolką przez właściwe dyrektywy reaktywne (`formControl`, `formControlName`, `formGroup`, `formGroupName`, `formArrayName`). Stosuj kompatybilne kontrolki PrimeNG i współdzielone komponenty; własne kontrolki integruj z Angular Forms przez właściwy kontrakt, np. `ControlValueAccessor`, bez konkurencyjnego form modelu. Nie zastępuj wiązania reaktywnego ręcznymi value/change bindingami, two-way bindingiem ani writable signals.
- **JEDNO ŹRÓDŁO PRAWDY:** wartości, walidacja, disabled, dirty/touched oraz dane do zapisu należą do typowanego reactive form modelu. Nie przechowuj drugiej mutowalnej kopii w polach komponentu, signals, stores czy obiektach modelu. Nie synchronizuj dwóch niezależnych stanów formularza efektami lub setterami. Stan UI niebędący stanem formularza (np. loading, otwarcie dialogu) może pozostać w odpowiedniej istniejącej warstwie.
- Inicjalizuj, aktualizuj, resetuj i zmieniaj disabled przez API formularza. Wyprowadzaj błędy walidacji, stan kontrolek i dane prezentacyjne z tego samego modelu. Payload buduj z aktualnego formularza, z uwzględnieniem kontraktu i semantyki wyłączonych kontrolek. Nie zapisuj danych z równoległego DTO zamiast z formularza.
- W dotkniętym kodzie usuń zastąpione wiązania, importy, settery i równoległy stan. Jeśli naruszenia pozostają poza autoryzowanym scope, wskaż ich ścieżki i raportuj `BLOCKED` zgodnie z `AGENTS.md`. Nie rozszerzaj scope samodzielnie.

## Implementacja

- Zachowaj odpowiedni istniejący shell (`mg-section`, `mg-container`, `RouteTabShell` lub inny faktycznie używany w danym feature). Nie traktuj nowej trasy jako uzasadnienia dla nowego systemu layoutu.
- Dla tabel prześledź także wzorzec `mg-responsive-table`, układ mobilny, overflow, loading i akcje w wierszach. Dla formularzy sprawdź walidację, disabled/submitting state, footer i obsługę błędów; wszystkie wartości i stany formularza pochodzą z jednego typowanego reactive form modelu.
- Używaj PrimeNG i globalnych stylów zgodnie z istniejącą praktyką. Lokalny SCSS dodaj wyłącznie dla unikalnej odpowiedzialności, której nie pokrywa istniejący wzorzec; nie maskuj nim brakującego kontenera.
- Logikę dostępu, walidację domenową i operacje backendowe lokuj w istniejących warstwach, nie w widoku. Kontroluj SSR i brak layout shift przy stanach ładowanych asynchronicznie.
- Dla widocznych tekstów stosuj Transloco, zatwierdzone wartości oraz zasady `[PH]` i chronionego copy z `AGENTS.md`. Nie paraprazuj copy wyłącznie dlatego, że zmieniasz template/i18n.
- Zachowuj dostępność: etykiety pól, semantykę kontroli, focus, obsługę klawiatury i czytelny stan błędu. Nie wprowadzaj własnej konwencji konkurującej z istniejącym wzorcem.

## Odbiór własnej pracy

Prześledź cały finalny ekran na podstawie kodu: default, loading, sukces, błąd, brak danych, mobile i uprawnienia, jeśli dotyczą zakresu. Przeczytaj pełne dotknięte TS/HTML/SCSS; usuń martwy układ i nadmiarowe style.

W dotkniętych formularzach prześledź wszystkie kontrolki, wiązania, typowanie, walidację, disabled, reset i submit. Sprawdź jedno źródło prawdy oraz brak zabronionych API i zastąpionych ścieżek. W każdym zadaniu Angularowym wykonaj końcowe wyszukanie repozytoryjne autorskiego TS/HTML, także nowych i untracked plików, oraz audyt wymagany przez Typed Reactive Forms gate, również gdy nie zmieniasz formularza. Samo wyszukanie zabronionych symboli nie dowodzi poprawnej architektury formularza. Wynik negatywny lub niezweryfikowany oznacza `BLOCKED` nawet przy poprawnym buildzie; `N/A` jest zastrzeżone dla zadań nieangularowych.

W obowiązkowym raporcie `AGENTS.md` pole `Quality: reuse:` wskaż **konkretny** plik-wzorzec i rzeczywiście wykorzystane komponenty/globalne style. W `Quality: Reactive Forms gate:` podaj faktyczny wynik obowiązkowej kontroli. Nie deklaruj manual smoke ani akceptacji UI przez użytkownika.
