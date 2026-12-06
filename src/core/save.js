// Save & load: one save slot in localStorage. Fails quietly if storage is unavailable.
(function () {
  const KEY = 'lost-planet-save-v1';
  function store() { try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; } }

  LP.SaveSystem = {
    KEY,
    save(data) {
      const s = store(); if (!s) return false;
      try { s.setItem(KEY, JSON.stringify(Object.assign({ version: 1, savedAt: Date.now() }, data))); return true; }
      catch (e) { return false; }
    },
    load() {
      const s = store(); if (!s) return null;
      try { const d = JSON.parse(s.getItem(KEY) || 'null'); return d && d.version === 1 ? d : null; }
      catch (e) { return null; }
    },
    clear() { const s = store(); if (s) try { s.removeItem(KEY); } catch (e) { /* ignore */ } },
  };
})();
