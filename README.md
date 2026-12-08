# Hide & Investigate: Victim's Echo

**Играть:** https://mannavard.github.io/Last60Seconds/ (компьютер и телефон; можно добавить на главный экран)

Дедуктивный рогалик: детектив-медиум прячется в доме жертвы, переживает последние минуты её жизни (Memory Dive) и вычисляет процедурного убийцу.

## Запуск

```bash
npm install
npm run dev      # http://localhost:5173 (и по локальной сети — для проверки с телефона)
npm test         # тесты логики
npm run build    # проверка типов + сборка в dist/
```

План разработки по частям: [docs/ROADMAP.md](docs/ROADMAP.md).
Старый одностраничный прототип: [prototype/index.html](prototype/index.html).

Публикация: каждый пуш в `main` собирает игру и выкладывает на GitHub Pages (`.github/workflows/pages.yml`).
