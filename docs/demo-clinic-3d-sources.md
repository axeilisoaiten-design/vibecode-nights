# VoiceDent · источники клинической 3D-версии

## 3D-модель

“BodyParts3D, © The Database Center for Life Science.” Производная модель создана на основе Dental Scope by Yoseph and contributors. Геометрия упрощена и сжата, пазухи удалены, добавлены идентификаторы зубов FDI и анатомические ориентиры. Для видео изменены ракурс, раскрытие и цвет двух коронок по результату текстового прогона. Модель и её адаптированный 3D-рендер распространяются по CC BY-SA 2.1 JP.

- [BodyParts3D, исходные данные](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html)
- [Dental Scope, авторы](https://dental-scope.com/credits/) · [исходная модель](https://github.com/Yoosseph/dental-scope/blob/0eb603bb44022018a5fe95aa6bf06c15bee8c761/public/models/core.glb)
- [VoiceDent, PR №11 и voicedent-jaws.glb](https://github.com/axeilisoaiten-design/vibecode-nights/pull/11) · [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/)

## Клиническая сцена

Два ракурса одного осмотра, Gustavo Fring. [Общий план №5889021](https://www.pexels.com/video/a-dentist-checking-her-patient-s-teeth-5889021/) · [крупный план №5889024](https://www.pexels.com/video/dentist-doing-a-dental-treatment-to-a-patient-5889024/) · [Pexels License](https://www.pexels.com/license/). Корпус монитора вырезан из исходного кадра ImageGen.

Отметки 36 (кариес) и 46 (к удалению) получены одним текстовым вызовом MCP в VoiceOS 0.1.45. Обе реплики постановочные, ElevenLabs Multilingual v2, Eric и George. [Подробности текстового прогона, PR №4](https://github.com/axeilisoaiten-design/vibecode-nights/pull/4).

## Запись интерактивного демо

Вторая часть — запись окна оригинального локального веб-демо PR №11 на Mac. Видны курсор, запуск кнопкой «Начать приём», смена ракурса, две отметки и отмена последней отметки. Эта часть показывает реакцию веб-интерфейса на клики.

## Версия с диктором

В [версии с Ваней](demo-clinic-3d-vanya.mp4) звучат четыре записанных им фрагмента. Дикторская дорожка сопровождает постановочный осмотр, текстовый прогон VoiceOS и демонстрацию веб-интерфейса с курсором.
