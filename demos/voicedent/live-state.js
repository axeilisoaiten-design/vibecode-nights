if (new URLSearchParams(location.search).get('mode') === 'mcp') {
  const status = document.getElementById('command-text');
  let previous;

  async function update() {
    try {
      const response = await fetch('./live-state', { cache: 'no-store' });
      if (!response.ok) throw new Error('VoiceDent state unavailable');
      const snapshot = await response.json();
      const depth = snapshot.history_depth;
      const changes = snapshot.last_changed;
      let message = 'Синхронизировано с VoiceDent';
      if (previous && (snapshot.patient !== previous.patient || (!depth && !changes.length && !Object.keys(snapshot.teeth).length && previous.history_depth === 0))) {
        message = 'Новый осмотр';
      } else if (previous && depth < previous.history_depth && (changes.length || Object.keys(snapshot.teeth).length)) {
        message = 'Последнее изменение отменено';
      } else if (previous && depth < previous.history_depth) {
        message = 'Карта очищена';
      } else if (changes.length) {
        message = `Последние изменения · зубы ${changes.join(', ')}`;
      }

      if (JSON.stringify(previous) !== JSON.stringify(snapshot) || status.dataset.offline) {
        window.voiceDent.receiveSnapshot(snapshot, message);
        previous = snapshot;
        delete status.dataset.offline;
      }
    } catch {
      status.dataset.offline = 'true';
      status.textContent = previous ? 'Связь потеряна · показан последний снимок' : 'Ожидаем локальную карту VoiceDent';
    } finally {
      setTimeout(update, 350);
    }
  }

  update();
}
