# VocabCoach Android (Kotlin + XML)

UI-прототип VocabCoach на **Kotlin + XML**, в стиле `ui/voccoach-ux-audit/prototype.html`.

## Экраны

| Вкладка | Layout | Содержимое |
|---------|--------|------------|
| Учить | `fragment_learn.xml` | Сегодня, баннер слабых слов, раздел, путь уроков |
| Слова | `fragment_words.xml` | Контексты, поиск, фильтры, список слов |
| Добавить | `fragment_add.xml` | Сегменты + форма «Найти контексты» |
| Прогресс | `fragment_progress.xml` | Метрики, серия, лестница CEFR |
| Профиль | `fragment_profile.xml` | Аватар, профили, цель дня |

Цвета и токены — как в веб-прототипе (`brand`, `xp`, `fire`, `bg`…).

## Как открыть

1. Установи [Android Studio](https://developer.android.com/studio) (Ladybug / более новый).
2. **File → Open** → папка `android/` в этом репозитории.
3. Дождись Gradle Sync (Studio подтянет wrapper при первом открытии).
4. Запусти на эмуляторе или устройстве (**Run ▶**).

Минимум: **API 26**, target **API 35**.

## Структура

```
android/
  app/src/main/
    java/com/vocabcoach/app/   # Activity + Fragments
    res/layout/               # XML-экраны
    res/values/               # colors, themes, strings
    res/drawable/             # иконки и фоны
    res/navigation/           # bottom nav graph
```

Это **UI-прототип** с демо-данными (без API). Дальше можно подключить тот же backend (`http://…:4000/api`).
