---
name: mg-codex-review-repair
description: Napraw bieżącą paczkę zmian Mistrzowie Gry według konkretnego Comment for Codex lub listy DO ZMIANY / DO USUNIĘCIA od Reviewera. Używaj wyłącznie przy poprawkach po zewnętrznym review, z obowiązkowym Typed Reactive Forms gate dla zadań Angularowych, bez projektowania nowych funkcji.
---

# Mistrzowie Gry — Review Repair

## Kontrakt

Wykonujesz poprawki do **już istniejącej paczki** ocenionej przez niezależnego Reviewera. `Comment for Codex` to zamknięta lista obowiązkowych korekt, nie nowy epic i nie zaproszenie do generalnego refaktoru.

Aktualny `AGENTS.md` i instrukcje najbliższego katalogu nadal obowiązują w całości. Komentarz Reviewera nie zastępuje ich procedur, weryfikacji ani formatu raportu. Zamknięta lista poprawek nie zwalnia z usunięcia naruszeń obowiązkowych bramek w dotkniętym zakresie, nawet gdy Reviewer nie wymienił ich w komentarzu. Nie rozszerzaj z tego powodu scope na niepowiązane pliki.

## Typed Reactive Forms — bez wyjątków po review

Przy KAŻDEJ poprawce Angularowej stosuj pełny `Typed Reactive Forms gate` z aktualnego root `AGENTS.md`, niezależnie od treści komentarza i wcześniej zaakceptowanych fragmentów paczki.

- ZERO `ngModel`, `NgModel`, `ngModelChange`, `ngModelOptions`, `FormsModule`, `NgForm`, `NgModelGroup` i template-driven forms. Zakaz dotyczy także importów, eksportów, aliasów i standalone.
- Wyłącznie typowane Reactive Forms. Zakaz `UntypedForm*`, `any`-based form types i rzutowań obchodzących typowanie.
- Każde edytowalne pole formularza ma być powiązane z typowaną kontrolką reaktywną. Nie zastępuj jej ręcznym value/change bindingiem, two-way bindingiem, signalem ani innym własnym mechanizmem stanu.
- Reactive form model jest jedynym źródłem prawdy dla wartości, walidacji, disabled, dirty/touched i danych do zapisu. Usuń drugą mutowalną kopię stanu, synchronizujące efekty/settery i inne obejścia z dotkniętego zakresu. Stan prezentacji oraz payload wyprowadzaj z aktualnego formularza.
- Nie zachowuj zabronionej implementacji dla kompatybilności, minimalizacji diffu ani dlatego, że Reviewer wcześniej jej nie wskazał. Nie wprowadzaj nowej zabronionej ścieżki w celu realizacji komentarza. Jeśli komentarz koliduje z gate, zastosuj `AGENTS.md` i odnotuj konflikt w jego raporcie.
- Usuń wszystkie naruszenia w zakresie paczki. Naruszenia poza autoryzowanym zakresem wskaż z dokładnymi ścieżkami i raportuj `BLOCKED`; nie wykonuj samowolnego refaktoru repozytorium.

## Przebieg

1. Przeczytaj aktualny komentarz, `git status --short`, cały bieżący dirty tree i konieczne pliki/kontrakty. Oddziel zmiany tej paczki od zmian starszych lub niezwiązanych. Przy poprawce Angularowej ustal naruszenia Reactive Forms gate i ich zakres.
2. Zamień każdy punkt `DO ZMIANY` / `DO USUNIĘCIA` na dokładny plik, symbol lub blok template i oczekiwany stan po poprawce. Pomijaj elementy już zaakceptowane, uwagi informacyjne i wcześniejsze zamknięte taski, ale nie pozostawiaj naruszeń obowiązkowych bramek w dotkniętym kodzie.
3. Konfrontuj komentarz ze stanem kodu. Jeśli wskazany symbol już nie istnieje albo poprawka wymaga nowego, brakującego kontraktu, nazwij **rzeczywisty** blocker; nie zgaduj ani nie wykonuj alternatywy obok zalecenia.
4. Wykonaj jedną spójną ścieżkę naprawy dla każdego punktu. Usuń przyczynę naruszenia, zastąpione fragmenty, niepotrzebne obejścia, aliasy i martwe referencje z zakresu paczki. Nie dodawaj nowych funkcji ani abstrakcji „na przyszłość”. Przy poprawkach UI stosuj również `mg-codex-ui`.
5. Po poprawce sprawdź cały zestaw plików, a nie tylko linie wymienione przez Reviewera. Zbadaj bezpośrednich konsumentów, nazwy, ownership, SRP/SoC/DRY/KISS, zachowanie runtime oraz brak regresji i pozostałości starej ścieżki. W dotkniętych formularzach sprawdź pełne TS/HTML, typy, wiązania wszystkich pól, walidację, reset, disabled, submit i jedno źródło prawdy. Sprawdź, czy nie pozostały stare wiązania, importy i zduplikowany stan.
6. Zastosuj wymagane bramki weryfikacji i dokładnie raport z `AGENTS.md`. Dla każdej poprawki Angularowej obowiązkowo wykonaj końcowe repozytoryjne wyszukanie zabronionych API w autorskim TS/HTML (także nowe/untracked pliki) i audyt formularzy zgodnie z Typed Reactive Forms gate. Sprawdź każde trafienie; samo wyszukanie nie potwierdza prawidłowej architektury. W `Quality: Reactive Forms gate:` raportuj rzeczywisty wynik; `N/A` wyłącznie dla zadań nieangularowych. Niewykonana kontrola lub pozostawione naruszenie oznacza `BLOCKED`, również gdy build przechodzi i wszystkie punkty komentarza zostały zrealizowane. Zostaw working tree do ponownego, niezależnego review. Nie przyznawaj sobie werdyktu `ACCEPT` i nie commituj.

## Czego nie robić

- Nie zamieniaj krótkiego komentarza Reviewera w nowy task, harmonogram ani raport konkurencyjny wobec `AGENTS.md`.
- Nie rozszerzaj scope na kolejne slice'y, nie otwieraj ponownie zatwierdzonych decyzji.
- Nie traktuj manual smoke użytkownika, samego builda ani własnego completion receipt jako zgody na commit.
- Nie wykonuj SQL/DB zamiast Migratora i nie obchodź brakującego kontraktu sztucznym fallbackiem.
